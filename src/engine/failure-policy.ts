import { StorageUnavailable } from "../distributed/state.js";
import type { WindowBudget } from "./window.js";
export type StorageFailureMode =
  | { mode: "closed" }
  | { mode: "open" }
  | { mode: "emergency"; budget: WindowBudget };
export async function admitWithStorage<T>(
  policy: StorageFailureMode,
  key: string,
  admit: () => Promise<T>,
  units = 1,
) {
  try {
    return { source: "primary" as const, value: await admit() };
  } catch (error) {
    if (!(error instanceof StorageUnavailable)) throw error;
    if (policy.mode === "open") return { source: "open" as const };
    if (policy.mode === "emergency") {
      policy.budget.consume(key, units);
      return { source: "emergency" as const };
    }
    throw error;
  }
}
