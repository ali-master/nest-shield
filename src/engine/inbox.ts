import { transaction } from "./outbox.js";
import type { ShieldDatabase } from "./journal.js";
import { identity } from "./window.js";
export class EventInbox {
  constructor(private readonly db: ShieldDatabase) {
    db.exec("CREATE TABLE IF NOT EXISTS shield_inbox(source TEXT,id TEXT,PRIMARY KEY(source,id))");
  }
  accept(source: string, id: string, apply: (db: ShieldDatabase) => void) {
    return transaction(this.db, () => {
      if (
        !this.db
          .prepare("INSERT INTO shield_inbox VALUES(?,?) ON CONFLICT DO NOTHING")
          .run(identity(source), identity(id)).changes
      )
        return false;
      const result: unknown = apply(this.db);
      if (result instanceof Promise) throw new TypeError("Expected synchronous handler");
      return true;
    });
  }
}
