import type { ConcurrencyLimit } from "./concurrency.js";
interface Runner {
  connect(): Promise<unknown>;
  release(): Promise<void>;
}
export function withQueryRunner<R extends Runner, T>(
  pool: ConcurrencyLimit,
  dataSource: { createQueryRunner(): R },
  work: (runner: R) => Promise<T>,
) {
  return pool.run("typeorm", async () => {
    const runner = dataSource.createQueryRunner();
    try {
      await runner.connect();
      return await work(runner);
    } finally {
      await runner.release();
    }
  });
}
