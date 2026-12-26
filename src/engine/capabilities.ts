import type { AtomicState } from "./reservation.js";
import { positive } from "./window.js";
export async function negotiateState(state: AtomicState, requiredKeys = 2) {
  if (positive(requiredKeys, "keys") > 512) throw new RangeError("Key limit");
  const ids = Array.from({ length: requiredKeys }, () => crypto.randomUUID());
  const observed = await state.update("capabilities", ids, (_, now) => ({
    result: now,
    writes: ids.map(() => ({ value: 1, until: now + 10000 })),
  }));
  return state.update("capabilities", ids, (rows, now) => {
    if (!rows.every((x) => x === 1) || !Number.isSafeInteger(observed) || now < observed)
      throw new Error("Unsupported backend");
    return {
      result: {
        atomicContract: true,
        keys: ids.length,
        operations: ["read", "write", "expire", "delete"],
      },
      writes: ids.map(() => null),
    };
  });
}
