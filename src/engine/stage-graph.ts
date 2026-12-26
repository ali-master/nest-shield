import { identity } from "./window.js";
export function orderStages<T extends { name: string; after?: readonly string[] }>(
  stages: readonly T[],
) {
  const byName = new Map(stages.map((s) => [identity(s.name), s]));
  if (byName.size !== stages.length) throw new Error("Duplicate stage");
  const done = new Set<string>(),
    visiting = new Set<string>(),
    result: T[] = [];
  function visit(name: string) {
    if (done.has(name)) return;
    const stage = byName.get(name);
    if (!stage) throw new Error("Unknown stage");
    if (visiting.has(name)) throw new Error("Stage cycle");
    visiting.add(name);
    stage.after?.forEach(visit);
    visiting.delete(name);
    done.add(name);
    result.push(stage);
  }
  byName.forEach((_, n) => visit(n));
  return result;
}
