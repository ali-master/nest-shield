import { createHash } from "node:crypto";
export function persistedQuery(registry: ReadonlyMap<string, string>, id: string, query?: string) {
  const known = registry.get(id);
  if (
    !known ||
    createHash("sha256").update(known).digest("hex") !== id ||
    (query !== undefined && known !== query)
  )
    throw new Error("Unregistered query");
  return known;
}
