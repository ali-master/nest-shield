export interface StageCost {
  name: string;
  ms: number;
  cpuMicros: number;
  heapDelta: number;
}
export async function profileStage<T>(name: string, rows: StageCost[], work: () => Promise<T>) {
  const cpu = process.cpuUsage(),
    heap = process.memoryUsage().heapUsed,
    start = performance.now();
  try {
    return await work();
  } finally {
    const used = process.cpuUsage(cpu);
    rows.push({
      name,
      ms: performance.now() - start,
      cpuMicros: used.user + used.system,
      heapDelta: process.memoryUsage().heapUsed - heap,
    });
  }
}
