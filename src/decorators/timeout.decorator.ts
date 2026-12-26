import { withTimeout } from "../services/timeout.policy.js";
import { protectMethod } from "./operation.decorator.js";

export function Timeout(timeoutMs: number) {
  return protectMethod(() => (run) => withTimeout(timeoutMs, run));
}
