import { validatePolicy } from "./policies.js";
export function diffPolicy(before: unknown, after: unknown) {
  const index = (doc: unknown) => new Map(validatePolicy(doc).rules.map((rule) => [rule.id, rule]));
  const a = index(before),
    b = index(after);
  const ids = [...new Set([...a.keys(), ...b.keys()])].sort();
  return ids
    .filter((id) => JSON.stringify(a.get(id)) !== JSON.stringify(b.get(id)))
    .map((id) => ({
      id,
      before: a.get(id),
      after: b.get(id),
      kind: !a.has(id) ? "added" : !b.has(id) ? "removed" : "changed",
    }));
}
