import type { SharedRate } from "./shared-bucket.js";
import { identity } from "./window.js";
export function chargeTogether(rules: readonly SharedRate[], key: string, units = 1) {
  const state = rules[0]?.state;
  if (!state || rules.some((r) => r.state !== state))
    throw new Error("Expected one shared backend");
  return state.update(
    "rates",
    rules.map((r) => JSON.stringify([r.id, identity(key)])),
    (old, now) => {
      const writes = rules.map((r, i) => r.algorithm.preview(old[i], units, now));
      return { writes, result: writes.map((p) => p.remaining) };
    },
  );
}
