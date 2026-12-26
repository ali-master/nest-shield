import { identity } from "./window.js";
export function agentProjection(
  grants: ReadonlyMap<string, ReadonlyMap<string, readonly string[]>>,
  agent: string,
  resource: string,
  row: Record<string, unknown>,
) {
  const fields = grants.get(identity(agent))?.get(identity(resource));
  if (!fields) throw new Error("Resource denied");
  return Object.fromEntries(
    fields.filter((k) => Object.hasOwn(row, k)).map((k) => [k, structuredClone(row[k])]),
  );
}
