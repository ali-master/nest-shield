interface DecisionMeter {
  createCounter(name: string): { add(value: number, attributes: Record<string, string>): void };
  createHistogram(
    name: string,
    options: { unit: string },
  ): { record(value: number, attributes: Record<string, string>): void };
}
export function decisionMetrics(meter: DecisionMeter) {
  const counter = meter.createCounter("shield.decisions");
  const duration = meter.createHistogram("shield.duration", { unit: "ms" });
  return (allowed: boolean, ms: number) => {
    if (!Number.isFinite(ms) || ms < 0) throw new RangeError("Invalid duration");
    const attrs = { decision: allowed ? "allow" : "deny" };
    counter.add(1, attrs);
    duration.record(ms, attrs);
  };
}
