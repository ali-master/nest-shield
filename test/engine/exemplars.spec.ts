import { expect, it } from "vite-plus/test";
import { observeExemplar } from "../../src/index.js";
it("omit unsampled traces and reject invalid ids", async () => {
  const rows: unknown[] = [];
  const h = { observe: (row: unknown) => rows.push(row) };
  const s = { traceFlags: 1, traceId: "a".repeat(32), spanId: "b".repeat(16) };
  observeExemplar(h, 2, s);
  observeExemplar(h, 4, { ...s, traceFlags: 0 });
  expect(rows).toEqual([
    { value: 2, exemplarLabels: { trace_id: s.traceId, span_id: s.spanId } },
    { value: 4 },
  ]);
  expect(() => observeExemplar(h, 1, { ...s, spanId: "bad" })).toThrow("trace");
});
