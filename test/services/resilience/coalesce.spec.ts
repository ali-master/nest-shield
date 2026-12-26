import { describe, expect, it, vi } from "vite-plus/test";
import {
  Coalesce,
  ConfigurationException,
  getShieldSignal,
  RequestCoalescer,
  withTimeout,
} from "../../../src/index.js";
import { createGate } from "./gate.js";

const id = { scope: "tenant:1/user:2", key: "stock:42" };

describe("coalesced reads", () => {
  it("shares only identical authorized in-flight reads and never caches the response", async () => {
    const reads = new RequestCoalescer<number>();
    let calls = 0;
    const load = async () => ++calls;
    const values = await Promise.all([
      reads.read(id, load),
      reads.read({ ...id }, load),
      reads.read({ ...id, scope: "other" }, load),
      reads.read({ ...id, key: "other" }, load),
      reads.read({ scope: "a:b", key: "c" }, load),
      reads.read({ scope: "a", key: "b:c" }, load),
    ]);
    expect(values).toEqual([1, 1, 2, 3, 4, 5]);
    expect(await reads.read(id, load)).toBe(6);
  });

  it("propagates the same failure to followers and permits a fresh load", async () => {
    const reads = new RequestCoalescer<string>();
    const error = new Error("offline");
    const load = vi.fn<() => Promise<string>>().mockRejectedValue(error);
    const results = await Promise.allSettled([reads.read(id, load), reads.read(id, load)]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(results.every((r) => r.status === "rejected" && r.reason === error)).toBe(true);
    expect(await reads.read(id, async () => "fresh")).toBe("fresh");
  });

  it("rejects incomplete identities before running the loader", async () => {
    const reads = new RequestCoalescer<string>();
    const load = vi.fn<() => Promise<string>>();
    for (const identity of [
      { ...id, scope: " " },
      { ...id, key: "" },
    ]) {
      await expect(reads.read(identity, load)).rejects.toThrow(ConfigurationException);
    }
    expect(load).not.toHaveBeenCalled();
  });

  it("isolates provider instances and lets a follower outlive the initiating deadline", async () => {
    const gate = createGate();
    class Client {
      calls = 0;
      @Coalesce((scope: string, key: string) => ({ scope, key }))
      async read(_scope: string, _key: string) {
        this.calls++;
        await gate.promise;
        return getShieldSignal()?.aborted;
      }
    }
    const first = new Client();
    const other = new Client();
    const start = () => first.read("a", "x");
    const leader = withTimeout(15, start);
    const follower = start();
    const independent = other.read("a", "x");
    await expect(leader).rejects.toMatchObject({ status: 504 });
    gate.resolve();
    expect(await Promise.all([follower, independent])).toEqual([false, false]);
    expect(first.calls).toBe(1);
    expect(other.calls).toBe(1);
  });

  it("aborts shared work only after everyone leaves and ignores a late completion", async () => {
    const reads = new RequestCoalescer<string>();
    const gate = createGate();
    const next = createGate();
    const original = new AbortController();
    const follower = new AbortController();
    const signals: AbortSignal[] = [];
    const load = async (signal: AbortSignal) => {
      signals.push(signal);
      await gate.promise;
      return "stale";
    };
    const a = reads.read(id, load, original.signal);
    const b = reads.read(id, load, follower.signal);
    original.abort();
    await expect(a).rejects.toBe(original.signal.reason);
    expect(signals[0].aborted).toBe(false);
    follower.abort();
    await expect(b).rejects.toBe(follower.signal.reason);
    expect(signals[0].aborted).toBe(true);
    const replacement = reads.read(id, async () => {
      await next.promise;
      return "fresh";
    });
    gate.resolve();
    await new Promise<void>((resolve) => setImmediate(resolve));
    const joined = reads.read(id, async () => "incorrect");
    next.resolve();
    expect(await Promise.all([replacement, joined])).toEqual(["fresh", "fresh"]);
    await expect(reads.read(id, load, original.signal)).rejects.toBe(original.signal.reason);
    expect(signals).toHaveLength(1);
  });
});
