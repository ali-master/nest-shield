import { validatePolicy } from "./policies.js";
export function policyTests(input: unknown) {
  const { rules } = validatePolicy(input);
  const code = [
    'import {test} from "node:test"',
    'import assert from "node:assert/strict"',
    'import {QuotaLedger,BudgetExceeded} from "@usex/nest-shield"',
  ];
  for (const group of [...rules.map((r) => [r]), ...(rules.length > 1 ? [rules] : [])]) {
    const subject = Object.fromEntries(group.flatMap((r) => r.by.map((k) => [k, "fixture"])));
    const ceiling = Math.min(
      ...group.map((r) => r.limit + (r.overage?.mode === "allow" ? r.overage.maxUnits : 0)),
    );
    code.push(
      `test(${JSON.stringify(group.map((r) => r.id).join("+"))},()=>{const ledger=new QuotaLedger(256,undefined,()=>1000);const rules=${JSON.stringify(group)};const subject=${JSON.stringify(subject)};ledger.consume(subject,rules,${ceiling});assert.throws(()=>ledger.consume(subject,rules,1),BudgetExceeded)})`,
    );
  }
  return code.join("\n");
}
