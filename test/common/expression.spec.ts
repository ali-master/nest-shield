import { describe, expect, it } from "vite-plus/test";
import { evaluateExpression } from "../../src/common/utils/expression.util.js";

describe("safe monitoring expressions", () => {
  it("evaluates existing scalar conditions and derived arithmetic with precedence", () => {
    expect(
      evaluateExpression('severity === "critical" && score >= 0.8', {
        severity: "critical",
        score: 0.9,
      }),
    ).toBe(true);
    expect(evaluateExpression("time.hour >= 2 && time.hour <= 4", { time: { hour: 3 } })).toBe(
      true,
    );
    expect(evaluateExpression("(value - 10) * 2 + 5", { value: 20 })).toBe(25);
    expect(evaluateExpression("!disabled || value < 0", { disabled: false, value: 5 })).toBe(true);
    expect(evaluateExpression("value === 'value'", { value: "value" })).toBe(true);
  });
  it("rejects executable syntax, prototype access, getters, and excessive nesting", () => {
    for (const expression of [
      "process.exit()",
      "globalThis.process",
      "value.constructor",
      "value = 1",
      "(()=>1)()",
      "value['x']",
      `${"(".repeat(40)}true${")".repeat(40)}`,
    ]) {
      expect(() => evaluateExpression(expression, { value: 1 })).toThrow();
    }
    let accessed = false;
    expect(() =>
      evaluateExpression("value", {
        get value() {
          accessed = true;
          return 1;
        },
      }),
    ).toThrow();
    expect(accessed).toBe(false);
  });
});
