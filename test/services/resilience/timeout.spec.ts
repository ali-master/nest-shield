import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { ServiceUnavailableException } from "@nestjs/common";
import {
  BulkheadPolicy,
  ConfigurationException,
  getShieldSignal,
  Retry,
  ShieldTimeoutException,
  Timeout,
  withTimeout,
} from "../../../src/index.js";
import { createGate } from "./gate.js";

describe("operation deadlines", () => {
  afterEach(() => vi.useRealTimers());

  it("aborts cooperating work and rejects even if a dependency ignores cancellation", async () => {
    vi.useFakeTimers();
    const gate = createGate();
    const seen: AbortSignal[] = [];
    const result = withTimeout(25, async (signal) => {
      seen.push(signal);
      await gate.promise;
    });
    await Promise.all([
      expect(result).rejects.toMatchObject({ status: 504 }),
      vi.advanceTimersByTimeAsync(25),
    ]);
    expect(seen[0].reason).toBeInstanceOf(ShieldTimeoutException);
    gate.resolve();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("propagates the shortest deadline through async calls and isolates parallel operations", async () => {
    vi.useFakeTimers();
    const gate = createGate();
    const signals: AbortSignal[] = [];
    class Client {
      @Timeout(100)
      async read() {
        await Promise.resolve();
        const signal = getShieldSignal()!;
        signals.push(signal);
        await gate.promise;
        return signal.aborted;
      }
    }
    const client = new Client();
    const pending = withTimeout(10, () => client.read());
    const independent = client.read();
    await Promise.all([
      expect(pending).rejects.toBeInstanceOf(ShieldTimeoutException),
      vi.advanceTimersByTimeAsync(10),
    ]);
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false]);
    gate.resolve();
    expect(await independent).toBe(false);
    expect(getShieldSignal()).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cleans up after early returns and failures, including synchronous throws", async () => {
    vi.useFakeTimers();
    expect(await withTimeout(50, async () => 1)).toBe(1);
    const failure = new Error("failed");
    await expect(
      withTimeout(50, () => {
        throw failure;
      }),
    ).rejects.toBe(failure);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("removes a timed-out bulkhead waiter without releasing the active slot", async () => {
    vi.useFakeTimers();
    const pool = new BulkheadPolicy({ maxConcurrent: 1, maxQueue: 1 });
    const gate = createGate();
    const first = pool.execute(() => gate.promise);
    const run = vi.fn<() => Promise<void>>();
    const pending = withTimeout(10, () => pool.execute(run));
    await Promise.all([
      expect(pending).rejects.toBeInstanceOf(ShieldTimeoutException),
      vi.advanceTimersByTimeAsync(10),
    ]);
    const queued = pool.execute(async () => 5);
    gate.resolve();
    await first;
    expect(await queued).toBe(5);
    expect(run).not.toHaveBeenCalled();
  });

  it("stops a retry sequence during backoff", async () => {
    class Client {
      calls = 0;
      @Timeout(20)
      @Retry({ delayMs: 2000, jitter: false })
      async read() {
        this.calls++;
        throw new ServiceUnavailableException();
      }
    }
    const client = new Client();
    await expect(client.read()).rejects.toBeInstanceOf(ShieldTimeoutException);
    expect(client.calls).toBe(1);
  });

  it("honors external cancellation before and during the call", async () => {
    const controller = new AbortController();
    const gate = createGate();
    const run = vi.fn<() => Promise<void>>(() => gate.promise);
    const pending = withTimeout(500, run, controller.signal);
    controller.abort(new Error("disconnected"));
    await expect(pending).rejects.toBe(controller.signal.reason);
    await expect(withTimeout(500, run, controller.signal)).rejects.toBe(controller.signal.reason);
    expect(run).toHaveBeenCalledTimes(1);
    gate.resolve();
  });

  it("rejects invalid timer values", async () => {
    for (const timeout of [0, -1, 0.1, NaN, 2 ** 31]) {
      await expect(withTimeout(timeout, async () => 1)).rejects.toThrow(ConfigurationException);
    }
  });
});
