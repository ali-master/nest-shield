import type { AtomicState } from "./reservation.js";
import { positive, identity } from "./window.js";
export class RolloutAcks {
  constructor(
    private state: AtomicState,
    private service: string,
  ) {
    identity(service);
  }
  private key(generation: number, replica: string) {
    return JSON.stringify([this.service, positive(generation, "generation"), identity(replica)]);
  }
  ack(generation: number, replica: string, ttlMs: number) {
    return this.state.update("acks", [this.key(generation, replica)], (_, now) => ({
      result: now,
      writes: [{ value: now, until: now + positive(ttlMs, "ttl") }],
    }));
  }
  missing(generation: number, replicas: string[]) {
    return this.state.update(
      "acks",
      replicas.map((r) => this.key(generation, r)),
      (rows) => ({ result: replicas.filter((_, i) => rows[i] === undefined) }),
    );
  }
}
