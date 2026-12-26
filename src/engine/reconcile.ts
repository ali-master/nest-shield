import type { ShieldDatabase } from "./journal.js";
import { transaction } from "./outbox.js";
import { identity } from "./window.js";
export class UsageReconciliation {
  constructor(private readonly db: ShieldDatabase) {
    db.exec(
      "CREATE TABLE IF NOT EXISTS shield_adjustments(reference TEXT PRIMARY KEY,id TEXT NOT NULL,units INTEGER NOT NULL,delta INTEGER NOT NULL)",
    );
  }
  difference(id: string, settled: number) {
    if (!Number.isSafeInteger(settled) || settled < 0) throw new RangeError("Invalid settlement");
    const row = this.db
      .prepare(
        "SELECT units+COALESCE((SELECT SUM(delta) FROM shield_adjustments WHERE id=shield_usage.id),0) AS actual FROM shield_usage WHERE id=?",
      )
      .get(identity(id));
    if (!row) throw new Error("Unknown usage event");
    return settled - Number(row.actual);
  }
  correct(reference: string, id: string, settled: number) {
    return transaction(this.db, () => {
      const row = this.db
        .prepare("SELECT * FROM shield_adjustments WHERE reference=?")
        .get(identity(reference));
      if (row) {
        if (row.id !== id || row.units !== settled) throw new Error("Settlement conflict");
        return 0;
      }
      const delta = this.difference(id, settled);
      this.db
        .prepare("INSERT INTO shield_adjustments VALUES(?,?,?,?)")
        .run(reference, id, settled, delta);
      return delta;
    });
  }
}
