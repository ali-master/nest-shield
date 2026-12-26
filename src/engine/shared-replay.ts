import type { RedisState } from "../distributed/state.js";
import { ReplayGuard } from "./replay.js";
import type { SignedRequest } from "./replay.js";
export class DistributedReplayGuard {
  private readonly verifier: ReplayGuard;
  constructor(
    private readonly state: RedisState,
    secret: Uint8Array,
    private readonly toleranceMs = 300000,
  ) {
    this.verifier = new ReplayGuard(secret, toleranceMs);
  }
  async verify(request: SignedRequest) {
    const { timestamp } = request;
    const id = this.verifier.authenticate(request);
    return this.state.update("nonce", [id], ([seen], now) => {
      if (Math.abs(timestamp - now) > this.toleranceMs) throw new Error("Stale timestamp");
      if (seen) throw new Error("Replayed nonce");
      return {
        result: undefined,
        writes: [{ value: true, until: timestamp + this.toleranceMs + 1 }],
      };
    });
  }
}
