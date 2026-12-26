import { UsageJournal } from "./journal.js";
import type { ShieldDatabase, UsageEntry } from "./journal.js";
export function transaction<T>(db: ShieldDatabase, work: () => T) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    if (result instanceof Promise) throw new TypeError("Synchronous transaction required");
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
export class UsageOutbox extends UsageJournal {
  constructor(db: ShieldDatabase) {
    super(db);
    db.exec(
      "CREATE TABLE IF NOT EXISTS shield_outbox(id TEXT PRIMARY KEY,payload TEXT NOT NULL,attempts INTEGER DEFAULT 0,due INTEGER NOT NULL,owner TEXT,state TEXT DEFAULT 'pending');CREATE INDEX IF NOT EXISTS shield_pending ON shield_outbox(state,due)",
    );
  }
  override append(entry: UsageEntry) {
    const { id, tenant, account, units, at } = entry;
    transaction(this.db, () => {
      super.append({ id, tenant, account, units, at });
      this.db
        .prepare("INSERT INTO shield_outbox(id,payload,due) VALUES(?,?,?)")
        .run(id, JSON.stringify({ id, tenant, account, units, at }), at);
    });
  }
}
