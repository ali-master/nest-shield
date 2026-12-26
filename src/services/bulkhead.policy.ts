import { OverloadException } from "../core/exceptions.js";
import { BulkheadPolicy as Pool } from "../engine/bulkhead.policy.js";
export type { BulkheadOptions } from "../engine/bulkhead.policy.js";

export class BulkheadPolicy extends Pool {
  protected override full() {
    return new OverloadException("Bulkhead is full");
  }
}
