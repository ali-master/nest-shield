import { expect, it } from "vite-plus/test";
import { traceStages, protectWork } from "../../src/index.js";
it("cover waterfall behavior", async () => {
  const spans: import("../../src/index.js").StageSpan[] = [];
  await expect(
    protectWork(
      {},
      traceStages(
        [
          { name: "a", run: (_, next) => next() },
          {
            name: "b",
            run: async () => {
              throw new Error("deny");
            },
          },
        ],
        spans,
      ),
      async () => 1,
    ),
  ).rejects.toThrow("deny");
  expect(spans.map((s) => s.outcome)).toEqual(["passed", "failed"]);
});
