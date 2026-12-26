export async function progressiveRollout(
  steps: number[],
  apply: (percent: number) => Promise<void>,
  healthy: (percent: number) => Promise<boolean>,
) {
  if (
    steps.at(-1) !== 100 ||
    steps.some((n, i) => !Number.isInteger(n) || n <= (steps[i - 1] ?? 0))
  )
    throw new RangeError("Invalid rollout");
  let good = 0;
  for (const percent of [...steps]) {
    try {
      await apply(percent);
      if (!(await healthy(percent))) throw new Error("Unhealthy rollout");
      good = percent;
    } catch (error) {
      await apply(good);
      throw error;
    }
  }
  return good;
}
