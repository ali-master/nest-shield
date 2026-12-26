import { RateLimiterRes } from "rate-limiter-flexible";
import type { RateLimiterAbstract } from "rate-limiter-flexible";
import { positive } from "./window.js";

/** Only a counter rejection is a quota result. Infrastructure errors propagate. */
export async function consumePoints(
  limiter: Pick<RateLimiterAbstract, "consume">,
  key: string,
  cost = 1,
  mode: "enforce" | "shadow" = "enforce",
) {
  positive(cost, "cost");
  let result: RateLimiterRes;
  let wouldBlock = false;
  try {
    result = await limiter.consume(key, cost);
  } catch (error) {
    if (!(error instanceof RateLimiterRes)) throw error;
    result = error;
    wouldBlock = true;
  }
  return {
    allowed: !wouldBlock || mode === "shadow",
    wouldBlock,
    reason: wouldBlock ? ("RATE_LIMIT_EXCEEDED" as const) : ("WITHIN_LIMIT" as const),
    cost,
    consumed: result.consumedPoints,
    remaining: Math.max(0, result.remainingPoints),
    reset: Date.now() + result.msBeforeNext,
    ...(wouldBlock && { retryAfter: Math.ceil(result.msBeforeNext / 1000) }),
  };
}
