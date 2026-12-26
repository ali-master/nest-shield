import { expect, it } from "vite-plus/test";
import { logDecision } from "../../src/index.js";
import { ROOT_CONTEXT, trace } from "@opentelemetry/api";
it("uses the supplied context", () => {
  const ctx = trace.setSpanContext(ROOT_CONTEXT, {
    traceId: "a".repeat(32),
    spanId: "b".repeat(16),
    traceFlags: 1,
  });
  const rows: unknown[] = [];
  logDecision({ emit: (r) => rows.push(r) }, ctx, false, "pay");
  expect(rows).toEqual([
    {
      context: ctx,
      body: "shield.decision",
      severityText: "WARN",
      attributes: { decision: "deny", policy: "pay" },
    },
  ]);
});
