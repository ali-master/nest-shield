import { describe, expect, it, vi } from "vite-plus/test";
import { BadGatewayException } from "@nestjs/common";
import { ConfigurationException, Retry, RetryBudget, retryOperation } from "../../../src/index.js";

describe("retry budget", () => {
  it("counts only extra attempts across concurrent failures after backoff", async () => {
    const budget = new RetryBudget({ maxRetries: 3, windowMs: 60_000 });
    const failure = new BadGatewayException();
    const run = vi.fn<() => Promise<void>>().mockRejectedValue(failure);
    const calls = Array.from({ length: 10 }, () =>
      retryOperation(run, {
        attempts: 5,
        delayMs: 1,
        jitter: false,
        budget,
      }),
    );
    const outcomes = await Promise.allSettled(calls);
    expect(run).toHaveBeenCalledTimes(13);
    expect(outcomes.every((r) => r.status === "rejected" && r.reason === failure)).toBe(true);
    expect(budget.remaining).toBe(0);
    expect(await retryOperation(async () => "first", { budget })).toBe("first");
  });

  it("restores slots individually at the exact rolling boundary", () => {
    vi.useFakeTimers({ toFake: ["performance"] });
    try {
      const budget = new RetryBudget({ maxRetries: 2, windowMs: 100 });
      expect(budget.tryAcquire()).toBe(true);
      vi.advanceTimersByTime(40);
      expect(budget.tryAcquire()).toBe(true);
      expect(budget.tryAcquire()).toBe(false);
      vi.advanceTimersByTime(59);
      expect(budget.remaining).toBe(0);
      vi.advanceTimersByTime(1);
      expect(budget.remaining).toBe(1);
      vi.advanceTimersByTime(40);
      expect(budget.remaining).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shares one budget between decorated and direct calls without affecting other dependencies", async () => {
    const budget = new RetryBudget({ maxRetries: 1, windowMs: 1000 });
    class Client {
      calls = 0;
      @Retry({ budget, delayMs: 0 })
      async read() {
        this.calls++;
        if (this.calls === 1) throw new BadGatewayException();
        return this.calls;
      }
    }
    expect(await new Client().read()).toBe(2);
    const failure = new BadGatewayException();
    const run = vi.fn<() => Promise<void>>().mockRejectedValue(failure);
    await expect(retryOperation(run, { budget, delayMs: 0 })).rejects.toBe(failure);
    expect(run).toHaveBeenCalledTimes(1);
    expect(new RetryBudget({ maxRetries: 1, windowMs: 1000 }).remaining).toBe(1);
  });

  it("does not charge a cancelled backoff", async () => {
    const budget = new RetryBudget({ maxRetries: 1, windowMs: 1000 });
    const controller = new AbortController();
    const result = retryOperation(
      async () => {
        throw new BadGatewayException();
      },
      { budget, jitter: false },
      controller.signal,
    );
    await Promise.resolve();
    controller.abort();
    await expect(result).rejects.toBe(controller.signal.reason);
    expect(budget.remaining).toBe(1);
  });

  it("allows zero retries and rejects invalid settings", () => {
    expect(new RetryBudget({ maxRetries: 0, windowMs: 1 }).tryAcquire()).toBe(false);
    for (const opts of [
      { maxRetries: -1, windowMs: 1 },
      { maxRetries: 1, windowMs: 0 },
      { maxRetries: 0.1, windowMs: 2 },
    ]) {
      expect(() => new RetryBudget(opts)).toThrow(ConfigurationException);
    }
  });
});
