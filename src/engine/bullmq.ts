import { positive } from "./window.js";
import type { WindowLimit } from "./window.js";
export function bullWorkerLimits(
  concurrency: number,
  consumption: Pick<WindowLimit, "limit" | "windowMs">,
) {
  return {
    concurrency: positive(concurrency, "concurrency"),
    limiter: {
      max: positive(consumption.limit, "limit"),
      duration: positive(consumption.windowMs, "windowMs"),
    },
  };
}
