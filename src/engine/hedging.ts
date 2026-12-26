import { positive } from "./window.js";

export async function hedgeRead<T>(
  options: { safe: true; delayMs: number; signal?: AbortSignal },
  read: (signal: AbortSignal, attempt: 1 | 2) => Promise<T>,
): Promise<T> {
  const { delayMs, signal } = options;
  if (options.safe !== true || positive(delayMs, "delayMs") > 2147483647)
    throw new TypeError("Invalid hedge options");
  signal?.throwIfAborted();
  const attempts = [new AbortController(), new AbortController()];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let winner = 0;
  let abort: () => void = () => {};
  try {
    return await new Promise<T>((resolve, reject) => {
      let pending = 0;
      abort = () => reject(signal?.reason);
      signal?.addEventListener("abort", abort, { once: true });
      const launch = (attempt: 1 | 2) => {
        pending++;
        const local = attempts[attempt - 1].signal;
        const combined = signal ? AbortSignal.any([signal, local]) : local;
        Promise.resolve()
          .then(() => {
            combined.throwIfAborted();
            return read(combined, attempt);
          })
          .then(
            (value) => {
              if (!winner) {
                winner = attempt;
                resolve(value);
              }
            },
            (error: unknown) => {
              if (--pending === 0) reject(error);
            },
          );
      };
      launch(1);
      timer = setTimeout(() => launch(2), delayMs);
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
    for (const [index, controller] of attempts.entries())
      if (index + 1 !== winner) controller.abort();
  }
}
