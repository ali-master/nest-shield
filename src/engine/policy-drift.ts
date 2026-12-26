import { diffPolicy } from "./policy-diff.js";
import { validatePolicy } from "./policies.js";
import { positive } from "./window.js";
export function policyDrift(
  target: { version: number; policy: unknown },
  workers: Readonly<Record<string, { version: number; policy: unknown } | null>>,
) {
  positive(target.version, "version");
  const expected = validatePolicy(target.policy);
  return Object.entries(workers).flatMap(([worker, actual]) => {
    if (!actual) return [{ worker, reason: "missing" }];
    if (actual.version !== target.version) return [{ worker, reason: "version" }];
    try {
      return diffPolicy(expected, actual.policy).length ? [{ worker, reason: "content" }] : [];
    } catch {
      return [{ worker, reason: "invalid" }];
    }
  });
}
