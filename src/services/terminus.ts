import type { DependencyHealth } from "../engine/health.js";
import type { ConcurrencyLimit } from "../engine/concurrency.js";
export function shieldIndicator(
  health: DependencyHealth,
  options: { pool?: ConcurrencyLimit; requireSamples?: boolean } = {},
) {
  return () => {
    const rows = health.snapshot();
    const down = rows.filter((r) => r.status === "down").length;
    const unknown = rows.filter((r) => r.status === "unknown").length;
    const saturated = !!options.pool && options.pool.running >= options.pool.limit;
    const status: "down" | "up" =
      down || saturated || (unknown && options.requireSamples) ? "down" : "up";
    return { nestshield: { status, down, unknown, saturated } };
  };
}
