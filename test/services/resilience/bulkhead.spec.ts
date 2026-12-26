import { createGate } from "./gate.js";
import { describe, expect, it } from "vite-plus/test";
import {
  Bulkhead,
  BulkheadPolicy,
  ConfigurationException,
  OverloadException,
  withTimeout,
  ShieldTimeoutException,
} from "../../../src/index.js";
import { SetMetadata } from "@nestjs/common";

describe("bulkhead isolation", () => {
  it("bounds the queue and transfers slots in FIFO order after errors", async () => {
    const pool = new BulkheadPolicy({ maxConcurrent: 1, maxQueue: 2 });
    const gate = createGate();
    const order: number[] = [];
    const first = pool.execute(() => gate.promise);
    const second = pool.execute(async () => {
      order.push(2);
      throw new Error("failed");
    });
    const third = pool.execute(async () => order.push(3));
    await expect(pool.execute(async () => 4)).rejects.toBeInstanceOf(OverloadException);
    expect(order).toEqual([]);
    gate.resolve();
    await first;
    await expect(second).rejects.toThrow("failed");
    await third;
    expect(order).toEqual([2, 3]);
    expect(await pool.execute(async () => 5)).toBe(5);
  });

  it("removes aborted waiters and never runs their work", async () => {
    const pool = new BulkheadPolicy({ maxConcurrent: 1, maxQueue: 1 });
    const gate = createGate();
    const first = pool.execute(() => gate.promise);
    const controller = new AbortController();
    const queued = pool.execute(async () => "unexpected", controller.signal);
    controller.abort(new Error("cancelled"));
    await expect(queued).rejects.toThrow("cancelled");
    const replacement = pool.execute(async () => 42);
    gate.resolve();
    await first;
    expect(await replacement).toBe(42);
  });

  it("shares explicit pools across methods and preserves metadata, receiver and instance isolation", async () => {
    const gate = createGate();
    const shared = new BulkheadPolicy({ maxConcurrent: 1 });
    class Client {
      constructor(readonly name: string) {}
      @Bulkhead(shared)
      async hold() {
        await gate.promise;
      }
      @Bulkhead(shared)
      async other() {
        return this.name;
      }
      @Bulkhead({ maxConcurrent: 1 })
      @SetMetadata("client", true)
      async read(wait = false) {
        if (wait) await gate.promise;
        return this.name;
      }
    }
    const a = new Client("a");
    const b = new Client("b");
    const pending = [a.hold(), a.read(true)];
    await expect(b.other()).rejects.toMatchObject({ status: 503 });
    await expect(a.read()).rejects.toBeInstanceOf(OverloadException);
    expect(await b.read()).toBe("b");
    const method = Object.getOwnPropertyDescriptor(Client.prototype, "read")!.value;
    expect(Reflect.getMetadata("client", method)).toBe(true);
    expect(a.read.name).toBe("read");
    gate.resolve();
    await Promise.all(pending);
    expect(await a.other()).toBe("a");
  });

  it("keeps a slot until non-cooperative work actually settles after a deadline", async () => {
    const pool = new BulkheadPolicy({ maxConcurrent: 1 });
    const gate = createGate();
    const pending = withTimeout(15, () => pool.execute(() => gate.promise));
    await expect(pending).rejects.toBeInstanceOf(ShieldTimeoutException);
    await expect(pool.execute(async () => 1)).rejects.toBeInstanceOf(OverloadException);
    gate.resolve();
    await gate.promise;
    expect(await pool.execute(async () => 2)).toBe(2);
  });

  it("rejects unsafe capacity settings", () => {
    for (const maxConcurrent of [0, -1, 0.5, Infinity]) {
      expect(() => new BulkheadPolicy({ maxConcurrent })).toThrow(ConfigurationException);
    }
    expect(() => new BulkheadPolicy({ maxConcurrent: 2, maxQueue: -1 })).toThrow(
      ConfigurationException,
    );
  });
});
