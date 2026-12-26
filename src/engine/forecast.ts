export function forecastCapacity(
  samples: readonly { at: number; used: number }[],
  capacity: number,
) {
  if (samples.length < 2 || !Number.isFinite(capacity) || capacity <= 0)
    throw new RangeError("Invalid forecast");
  const first = samples[0].at;
  let meanTime = 0,
    meanUsed = 0,
    variance = 0,
    covariance = 0;
  for (const [i, { at, used }] of samples.entries()) {
    if (
      !Number.isSafeInteger(at) ||
      (i && at <= samples[i - 1].at) ||
      !Number.isFinite(used) ||
      used < 0
    )
      throw new RangeError("Invalid capacity sample");
    const dt = at - first - meanTime;
    meanTime += dt / (i + 1);
    meanUsed += (used - meanUsed) / (i + 1);
    variance += dt * (at - first - meanTime);
    covariance += dt * (used - meanUsed);
  }
  const slope = covariance / variance;
  const last = samples[samples.length - 1];
  const headroom = capacity - last.used;
  const timeToFullMs = headroom <= 0 ? 0 : slope > 0 ? Math.ceil(headroom / slope) : null;
  if (
    !Number.isFinite(slope) ||
    (timeToFullMs !== null && !Number.isSafeInteger(last.at + timeToFullMs))
  )
    throw new RangeError("Forecast out of range");
  return {
    growthPerSecond: slope * 1000,
    headroom,
    timeToFullMs,
    fullAt: timeToFullMs === null ? null : last.at + timeToFullMs,
  };
}
