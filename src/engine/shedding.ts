import type { DependencyHealth } from "./health.js";
export function dependencyAdmission(
  health: DependencyHealth,
  required: readonly string[],
  allowUnknown = false,
) {
  const rows = new Map(health.snapshot().map((row) => [row.name, row]));
  const blocked = required.filter((name) => {
    const row = rows.get(name);
    return (
      !row ||
      row.status === "down" ||
      row.affectedBy.length > 0 ||
      (!allowUnknown && row.status === "unknown")
    );
  });
  return { allowed: !blocked.length, blocked };
}
