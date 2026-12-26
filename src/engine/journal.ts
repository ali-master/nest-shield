import type { DatabaseSync } from "node:sqlite";
import type { QuotaSubject } from "./quotas.js";
import { randomUUID } from "node:crypto";
import { identity, positive } from "./window.js";
export type ShieldDatabase = Pick<DatabaseSync, "prepare" | "exec">;
export interface UsageEntry {
  id: string;
  tenant: string;
  account: string;
  units: number;
  at: number;
}
export class UsageJournal {
  constructor(protected readonly db: ShieldDatabase) {
    db.exec(
      "CREATE TABLE IF NOT EXISTS shield_usage(id TEXT PRIMARY KEY, tenant TEXT NOT NULL, account TEXT NOT NULL, units INTEGER NOT NULL, at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS shield_usage_account ON shield_usage(tenant,account,at)",
    );
  }
  append(entry: UsageEntry) {
    const { id, tenant, account, units, at } = entry;
    if (!Number.isSafeInteger(at) || at < 0) throw new RangeError("Invalid timestamp");
    this.db
      .prepare("INSERT INTO shield_usage VALUES(?,?,?,?,?)")
      .run(identity(id), identity(tenant), identity(account), positive(units, "units"), at);
  }
  record(at: number, subject: QuotaSubject, units: number) {
    this.append({
      id: randomUUID(),
      tenant: subject.tenant ?? subject.organization ?? "",
      account: subject.user ?? "",
      at,
      units,
    });
  }
  total(tenant: string, account?: string) {
    const row = this.db
      .prepare(
        "SELECT COALESCE(SUM(units),0) AS value FROM shield_usage WHERE tenant=? AND (? IS NULL OR account=?)",
      )
      .get(identity(tenant), account === undefined ? null : identity(account), account ?? null);
    return Number(row!.value);
  }
}
