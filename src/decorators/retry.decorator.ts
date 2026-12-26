import { retryOperation } from "../services/retry.policy.js";
import type { RetryOptions } from "../services/retry.policy.js";
import { protectMethod } from "./operation.decorator.js";

export function Retry(options: RetryOptions = {}) {
  return protectMethod(() => (run) => retryOperation(run, options));
}
