import type { ShieldDatabase } from "./journal.js";
import { identity, positive } from "./window.js";
import { redactAttributes } from "./redaction.js";
export class AuditTrail {
  constructor(private readonly db: ShieldDatabase) {
    db.exec(
      "CREATE TABLE IF NOT EXISTS shield_audit(id INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL); CREATE INDEX IF NOT EXISTS shield_actor ON shield_audit(actor,at)",
    );
  }
  append(actor: string, action: string, data: Record<string, unknown>, at = Date.now()) {
    this.db
      .prepare("INSERT INTO shield_audit(actor,action,at,data) VALUES(?,?,?,?)")
      .run(
        identity(actor),
        identity(action),
        positive(at, "time"),
        JSON.stringify(redactAttributes(data)),
      );
  }
  search(actor: string, since = 0, limit = 100) {
    if (!Number.isSafeInteger(since) || positive(limit, "limit") > 1000)
      throw new RangeError("Invalid search");
    return this.db
      .prepare(
        "SELECT * FROM shield_audit WHERE actor=? AND at>=? ORDER BY at DESC,id DESC LIMIT ?",
      )
      .all(identity(actor), since, limit)
      .map((row) => ({ ...row, data: JSON.parse(String(row.data)) as unknown }));
  }
}
