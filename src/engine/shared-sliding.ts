import { SharedRate } from "./shared-bucket.js";
import { SlidingWindowLog } from "./sliding-log.js";
import { SlidingWindowCounter } from "./sliding-counter.js";
import type { AtomicState } from "./reservation.js";
export class SharedSliding extends SharedRate {
  constructor(
    state: AtomicState,
    id: string,
    limit: number,
    ms: number,
    mode: "exact" | "approximate" = "exact",
  ) {
    super(
      state,
      id,
      mode === "exact" ? new SlidingWindowLog(limit, ms) : new SlidingWindowCounter(limit, ms),
    );
  }
}
