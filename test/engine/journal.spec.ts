import { expect, it } from "vite-plus/test";
import { UsageJournal, QuotaLedger } from "../../src/index.js";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
it("reopens committed charges without retaining api keys", () => {
  const dir = mkdtempSync(join(tmpdir(), "usage-"));
  const file = join(dir, "meter.db");
  let db = new DatabaseSync(file);
  try {
    const journal = new UsageJournal(db);
    const ledger = new QuotaLedger(100, journal);
    ledger.consume(
      { tenant: "acme", user: "a", apiKey: "secret" },
      [{ id: "x", by: ["user"], period: 1000, limit: 10 }],
      3,
    );
    db.close();
    db = new DatabaseSync(file);
    expect(new UsageJournal(db).total("acme", "a")).toBe(3);
    expect(journal).toBeDefined();
    expect(JSON.stringify(db.prepare("SELECT * FROM shield_usage").all())).not.toContain("secret");
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
