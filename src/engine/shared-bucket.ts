import type { AtomicState } from "./reservation.js";
import type { RateAlgorithm } from "./algorithm.js";
import { TokenBucket } from "./bucket.js";
import { identity } from "./window.js";
export class SharedRate {
  constructor(
    readonly state: AtomicState,
    readonly id: string,
    readonly algorithm: RateAlgorithm,
  ) {
    identity(id);
  }
  charge(key: string, units = 1) {
    return this.state.update("rates", [JSON.stringify([this.id, identity(key)])], ([old], now) => {
      const plan = this.algorithm.preview(old, units, now);
      return { result: plan.remaining, writes: [plan] };
    });
  }
}
export class SharedBucket extends SharedRate {
  constructor(
    state: AtomicState,
    id: string,
    capacity: number,
    refill: number,
    intervalMs: number,
  ) {
    super(state, id, new TokenBucket(capacity, refill, intervalMs));
  }
}
