import { HttpException } from "@nestjs/common";
import { ShieldException } from "../core/exceptions.js";
import { retryOperation as retry, isTransient } from "../engine/retry.policy.js";
import type { RetryOptions } from "../engine/retry.policy.js";
export type { RetryOptions } from "../engine/retry.policy.js";

function retryable(error: unknown) {
  if (error instanceof ShieldException) return false;
  if (error instanceof HttpException) return [408, 502, 503, 504].includes(error.getStatus());
  return isTransient(error);
}
export function retryOperation<T>(
  run: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
  caller?: AbortSignal,
) {
  return retry(
    run,
    options.shouldRetry === undefined ? { ...options, shouldRetry: retryable } : options,
    caller,
  );
}
