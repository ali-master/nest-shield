import type { AtomicState } from "./reservation.js";
import { identity, positive } from "./window.js";
export class PolicySwitch {
  constructor(private state: AtomicState) {}
  suspend(policy: string, reason: string, ttlMs: number) {
    return this.state.update("suspended", [identity(policy)], (_, at) => {
      const until = at + positive(ttlMs, "ttl");
      const result = { reason: identity(reason), at, until };
      return { result, writes: [{ value: result, until }] };
    });
  }
  status(policy: string) {
    return this.state.update("suspended", [identity(policy)], ([raw]) => ({
      result: raw as { reason: string; at: number; until: number } | undefined,
    }));
  }
  resume(policy: string) {
    return this.state.update("suspended", [identity(policy)], () => ({
      result: true,
      writes: [null],
    }));
  }
}
