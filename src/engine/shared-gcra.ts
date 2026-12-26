import { SharedRate } from "./shared-bucket.js";
import { Gcra } from "./gcra.js";
import type { AtomicState } from "./reservation.js";
export class SharedGcra extends SharedRate {
  constructor(state: AtomicState, id: string, spacingMs: number, burst = 1) {
    super(state, id, new Gcra(spacingMs, burst));
  }
}
