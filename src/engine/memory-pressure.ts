import { pressureLimit } from "./loop-pressure.js";
import { positive } from "./window.js";
export function memoryCapacity(
  max: number,
  heapLimit: number,
  rssLimit: number,
  usage: Pick<NodeJS.MemoryUsage, "rss" | "heapUsed"> = process.memoryUsage(),
  pressure = 0,
) {
  const ratios = [
    usage.heapUsed / positive(heapLimit, "heap"),
    usage.rss / positive(rssLimit, "rss"),
    pressure,
  ];
  if (ratios.some((v) => v < 0)) throw new RangeError("Invalid usage");
  return pressureLimit(max, Math.max(...ratios));
}
