import type { ConcurrencyLimit } from "./concurrency.js";
export function withPgClient<C extends { release(): void }, T>(
  limit: ConcurrencyLimit,
  pool: { connect(): Promise<C> },
  work: (client: C) => Promise<T>,
) {
  return limit.run("pg", async () => {
    const client = await pool.connect();
    try {
      return await work(client);
    } finally {
      client.release();
    }
  });
}
