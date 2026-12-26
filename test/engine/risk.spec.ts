import { expect, it } from "vite-plus/test";
import { RiskPolicy } from "../../src/index.js";
it("validates all inputs and never admits an unanswered challenge", () => {
  const rules = new RiskPolicy();
  const assess = (risk: number) => rules.assess([{ risk, weight: 1 }]).action;
  expect(assess(39)).toBe("allow");
  expect(assess(40)).toBe("challenge");
  expect(assess(80)).toBe("block");
  expect(() =>
    rules.enforce([
      { risk: 0, weight: 1 },
      { risk: 100, weight: 3 },
    ]),
  ).toThrow("challenge");
  expect(() => rules.assess([])).toThrow("Risk");
  expect(() => assess(NaN)).toThrow("Risk");
  expect(() => new RiskPolicy(80, 40)).toThrow("thresholds");
});
