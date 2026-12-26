import { validatePolicy } from "./policies.js";
export function compileProtection(input: unknown) {
  const policy = validatePolicy(input);
  for (const rule of policy.rules) {
    Object.freeze(rule.by);
    if (rule.overage) Object.freeze(rule.overage);
    Object.freeze(rule);
  }
  Object.freeze(policy.rules);
  Object.freeze(policy);
  const active = Object.freeze({ policy, source: "current" as const });
  return { resolve: () => active };
}
