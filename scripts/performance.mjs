import { benchmarkProtection } from "../dist/engine/benchmark.js";
const timings = Array.from(
  { length: 7 },
  () => benchmarkProtection(20000).find((r) => r.name === "quota").nsPerOp,
).sort((a, b) => a - b);
const latencyNs = timings[3];
process.stdout.write(
  JSON.stringify({ latencyNs, throughput: 1e9 / latencyNs, rss: process.memoryUsage().rss }),
);
