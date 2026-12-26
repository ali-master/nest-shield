export function observeExemplar(
  histogram: { observe(entry: { value: number; exemplarLabels?: Record<string, string> }): void },
  value: number,
  span?: { traceFlags: number; traceId: string; spanId: string },
) {
  if (!Number.isFinite(value) || value < 0) throw new RangeError("Invalid observation");
  if (!span || !(span.traceFlags & 1)) return histogram.observe({ value });
  const { traceId, spanId } = span;
  if (
    !/^[a-f0-9]{32}$/.test(traceId) ||
    !/^[a-f0-9]{16}$/.test(spanId) ||
    /^0+$/.test(traceId) ||
    /^0+$/.test(spanId)
  )
    throw new Error("Invalid trace");
  histogram.observe({ value, exemplarLabels: { trace_id: traceId, span_id: spanId } });
}
