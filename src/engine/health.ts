import { positive, identity } from "./window.js";

export class DependencyHealth {
  private readonly reverse = new Map<string, Set<string>>();
  private readonly samples = new Map<string, boolean[]>();
  constructor(
    graph: Record<string, readonly string[]>,
    private readonly windowSize = 20,
    private readonly failureThreshold = 0.5,
  ) {
    positive(windowSize, "windowSize");
    if (!(failureThreshold > 0 && failureThreshold <= 1))
      throw new RangeError("Invalid failure threshold");
    for (const [name, deps] of Object.entries(graph)) {
      this.samples.set(identity(name), []);
      for (const dependency of deps) {
        const parents = this.reverse.get(identity(dependency)) ?? new Set<string>();
        parents.add(name);
        this.reverse.set(dependency, parents);
        this.samples.set(dependency, []);
      }
    }
  }
  record(name: string, ok: boolean) {
    const values = this.samples.get(name);
    if (!values || typeof ok !== "boolean") throw new TypeError("Invalid dependency sample");
    values.push(ok);
    if (values.length > this.windowSize) values.shift();
  }
  snapshot() {
    const rows = Array.from(this.samples, ([name, values]) => {
      const failures = values.filter((ok) => !ok).length;
      const status = !values.length
        ? "unknown"
        : failures / values.length >= this.failureThreshold
          ? "down"
          : "up";
      return { name, status, failures, samples: values.length, affectedBy: [] as string[] };
    });
    const index = new Map(rows.map((row) => [row.name, row]));
    for (const row of rows) {
      if (row.status !== "down") continue;
      const reached = new Set([row.name]);
      for (const key of reached)
        for (const parent of this.reverse.get(key) ?? []) {
          if (reached.has(parent)) continue;
          reached.add(parent);
          index.get(parent)!.affectedBy.push(row.name);
        }
    }
    return rows;
  }
}
