export async function fallbackChain<T>(
  steps: readonly (() => Promise<T>)[],
  eligible: (error: unknown) => boolean,
  signal?: AbortSignal,
): Promise<T> {
  if (!steps.length) throw new RangeError("Empty chain");
  const errors: unknown[] = [];
  for (const step of steps) {
    signal?.throwIfAborted();
    try {
      const result = await step();
      signal?.throwIfAborted();
      return result;
    } catch (error) {
      signal?.throwIfAborted();
      if (!eligible(error)) throw error;
      errors.push(error);
    }
  }
  throw new AggregateError(errors, "Fallbacks exhausted");
}
