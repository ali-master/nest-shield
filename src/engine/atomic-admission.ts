import { SettledReservations } from "./settlement.js";
import type { ReserveLimit } from "./reservation.js";
export class AtomicAdmission extends SettledReservations {
  reserveAll(limits: readonly ReserveLimit[], units: number, ttl: number) {
    return this.hold(
      limits.map((l) => ({ ...l })),
      units,
      ttl,
    );
  }
}
