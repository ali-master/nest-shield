import { setTimeout as sleep } from "node:timers/promises";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
import {
  ConfigurationException,
  OverloadException,
  Retry,
  retryOperation,
} from "../../../src/index.js";

vi.mock("node:timers/promises", { spy: true });

describe("retry policy", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(sleep).mockReset();
  });

  it("uses bounded exponential delays with a one-based attempt number", async () => {
    vi.mocked(sleep).mockResolvedValue(undefined);
    const result = retryOperation(
      async (attempt) => {
        if (attempt < 5) throw new ServiceUnavailableException();
        return attempt;
      },
      { attempts: 5, delayMs: 20, maxDelayMs: 50, jitter: false },
    );
    expect(await result).toBe(5);
    expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([20, 40, 50, 50]);
  });

  it("applies full jitter to fixed delays and stops on success", async () => {
    vi.mocked(sleep).mockResolvedValue(undefined);
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const result = retryOperation(
      async (attempt) => {
        if (attempt < 3) throw Object.assign(new Error(), { code: "ECONNRESET" });
        return attempt;
      },
      { backoff: "fixed", delayMs: 40 },
    );
    expect(await result).toBe(3);
    expect(vi.mocked(sleep).mock.calls.map(([ms]) => ms)).toEqual([20, 20]);
  });

  it("propagates the last failure and preserves the receiver and arguments", async () => {
    const failure = new Error("dependency");
    class Client {
      calls: string[] = [];
      @Retry({ attempts: 3, delayMs: 0, shouldRetry: (error) => error === failure })
      async read(key: string) {
        this.calls.push(key);
        throw failure;
      }
    }
    const client = new Client();
    await expect(client.read("x")).rejects.toBe(failure);
    expect(client.calls).toEqual(["x", "x", "x"]);
  });

  it("does not repeat permanent errors, local overload or aborted work", async () => {
    for (const error of [
      new BadRequestException(),
      new OverloadException(),
      new TypeError(),
      new DOMException("cancel", "AbortError"),
    ]) {
      const run = vi.fn<() => Promise<void>>().mockRejectedValue(error);
      await expect(retryOperation(run, { delayMs: 0 })).rejects.toBe(error);
      expect(run).toHaveBeenCalledTimes(1);
    }
  });

  it("cancels a pending delay with the caller's reason", async () => {
    const controller = new AbortController();
    const run = vi.fn<() => Promise<void>>().mockRejectedValue(new ServiceUnavailableException());
    const result = retryOperation(run, { delayMs: 5000, jitter: false }, controller.signal);
    await Promise.resolve();
    controller.abort(new Error("stop"));
    await expect(result).rejects.toBe(controller.signal.reason);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("validates attempts and timer bounds before running", async () => {
    const run = vi.fn<() => Promise<void>>();
    for (const opts of [
      { attempts: 0 },
      { attempts: 1.5 },
      { delayMs: -1 },
      { maxDelayMs: 2 ** 31 },
    ]) {
      await expect(retryOperation(run, opts)).rejects.toThrow(ConfigurationException);
    }
    expect(run).not.toHaveBeenCalled();
  });
});
