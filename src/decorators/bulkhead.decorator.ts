import { BulkheadPolicy } from "../services/bulkhead.policy.js";
import type { BulkheadOptions } from "../services/bulkhead.policy.js";
import { protectMethod } from "./operation.decorator.js";

/** Pass a shared pool to isolate a dependency across multiple methods. */
export function Bulkhead(options: BulkheadOptions | BulkheadPolicy) {
  return protectMethod(() => {
    const pool = options instanceof BulkheadPolicy ? options : new BulkheadPolicy(options);
    return (run) => pool.execute(run);
  });
}
