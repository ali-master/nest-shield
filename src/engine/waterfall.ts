import type { ProtectionStage } from "./protection-pipeline.js";
export interface StageSpan {
  name: string;
  start: number;
  ms: number;
  outcome: "passed" | "blocked" | "failed";
}
export function traceStages<C>(
  stages: readonly { name: string; run: ProtectionStage<C> }[],
  spans: StageSpan[],
): ProtectionStage<C>[] {
  const start = performance.now();
  return stages.map(({ name, run }) => async (ctx, next) => {
    const at = performance.now(),
      span: StageSpan = { name, start: at - start, ms: 0, outcome: "blocked" };
    spans.push(span);
    try {
      return await run(ctx, () => {
        span.outcome = "passed";
        return next();
      });
    } catch (error) {
      if (span.outcome !== "passed") span.outcome = "failed";
      throw error;
    } finally {
      span.ms = performance.now() - at;
    }
  });
}
