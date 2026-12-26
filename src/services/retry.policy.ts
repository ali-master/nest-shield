import { getShieldSignal } from "./timeout.policy.js";
import { setTimeout as sleep } from "node:timers/promises";
import { HttpException } from "@nestjs/common";
import { ConfigurationException, ShieldException } from "../core/exceptions.js";

import type { RetryBudget } from "./retry-budget.js";

export interface RetryOptions {
  budget?: RetryBudget;
  /** Total calls, including the first one. */
  attempts?: number;
  delayMs?: number;
  maxDelayMs?: number;
  backoff?: "exponential" | "fixed";
  jitter?: boolean;
  shouldRetry?: (error: unknown, failedAttempt: number) => boolean;
}

function isTransient(error: unknown): boolean {
  if (error instanceof ShieldException) return false;
  if (error instanceof HttpException) return [408, 502, 503, 504].includes(error.getStatus());
  const code = (error as NodeJS.ErrnoException | null)?.code;
  return code === "ETIMEDOUT" || code === "ECONNRESET" || code === "EAI_AGAIN";
}

/** Retry an explicitly selected, repeatable operation. Each attempt starts after the last settles. */
export async function retryOperation<T>(
  run: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
  caller?: AbortSignal,
): Promise<T> {
  const {
    budget,
    attempts = 3,
    delayMs = 100,
    maxDelayMs = 30_000,
    backoff = "exponential",
    jitter = true,
    shouldRetry = isTransient,
  } = options;
  if (
    !Number.isSafeInteger(attempts) ||
    attempts < 1 ||
    !Number.isSafeInteger(delayMs) ||
    delayMs < 0 ||
    !Number.isSafeInteger(maxDelayMs) ||
    maxDelayMs < 0 ||
    maxDelayMs > 2_147_483_647 ||
    (backoff !== "fixed" && backoff !== "exponential") ||
    typeof jitter !== "boolean" ||
    typeof shouldRetry !== "function"
  ) {
    throw new ConfigurationException("Invalid retry attempts, delay or policy");
  }

  const signal = getShieldSignal(caller);
  let delay = Math.min(delayMs, maxDelayMs);
  for (let attempt = 1; ; attempt++) {
    signal?.throwIfAborted();
    try {
      return await run(attempt);
    } catch (error) {
      signal?.throwIfAborted();
      if (
        attempt >= attempts ||
        budget?.remaining === 0 ||
        (error instanceof Error && error.name === "AbortError") ||
        shouldRetry(error, attempt) !== true
      )
        throw error;

      const wait = jitter ? Math.floor(Math.random() * (delay + 1)) : delay;
      if (wait > 0) {
        try {
          await sleep(wait, undefined, { signal });
        } catch (cause) {
          signal?.throwIfAborted();
          throw cause;
        }
      }
      signal?.throwIfAborted();
      // A concurrent retry may have spent the last available slot during backoff.
      if (budget && !budget.tryAcquire()) throw error;
      if (backoff === "exponential") delay = Math.min(maxDelayMs, delay * 2);
    }
  }
}
