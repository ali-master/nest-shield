import type { ConcurrencyLimit } from "./concurrency.js";
export class SequelizeProtection {
  constructor(private readonly limit: ConcurrencyLimit) {}
  query<T>(run: () => Promise<T>) {
    return this.limit.run("sequelize", run);
  }
  transaction<C, T>(
    db: { transaction(callback: (tx: C) => Promise<T>): Promise<T> },
    work: (tx: C) => Promise<T>,
  ) {
    return this.query(() => db.transaction(work));
  }
}
