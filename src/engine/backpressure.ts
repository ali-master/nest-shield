import { positive } from "./window.js";
export async function consumeWithBackpressure<T>(
  source: AsyncIterable<T>,
  capacity: number,
  consume: (item: T) => Promise<void>,
  signal?: AbortSignal,
) {
  positive(capacity, "capacity");
  signal?.throwIfAborted();
  const active = new Set<Promise<void>>();
  let failure: { error: unknown } | undefined;
  function check() {
    if (failure) throw failure.error;
    signal?.throwIfAborted();
  }
  try {
    for await (const item of source) {
      check();
      const task = Promise.resolve()
        .then(() => consume(item))
        .catch((error: unknown) => {
          failure ??= { error };
        })
        .finally(() => active.delete(task));
      active.add(task);
      if (active.size >= capacity) await Promise.race(active);
      check();
    }
  } finally {
    await Promise.all(active);
  }
  check();
}
