import { validatePolicy } from "./policies.js";
export function policyTypes(input: unknown) {
  const { rules } = validatePolicy(input);
  const literal = (names: string[]) =>
    [...new Set(names)].map((n) => JSON.stringify(n)).join(" | ");
  return [
    `export type RuleId = ${literal(rules.map((r) => r.id))};`,
    `export type SubjectKey = ${literal(rules.flatMap((r) => r.by))};`,
  ].join("\n");
}
