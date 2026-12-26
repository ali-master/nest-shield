import type { AtomicState } from "./reservation.js";
import { identity } from "./window.js";
import { StorageUnavailable } from "../distributed/state.js";
export interface StateSnapshot {
  version: string;
  data: string;
  now: number;
}
export interface SnapshotDriver {
  read(key: string): Promise<StateSnapshot>;
  replace(key: string, version: string, data: string): Promise<boolean>;
}
type Cell = { value: unknown; until?: number };
export class SnapshotState implements AtomicState {
  constructor(
    private driver: SnapshotDriver,
    private namespace: string,
  ) {
    identity(namespace);
  }
  async update<T>(
    kind: string,
    ids: string[],
    compute: (values: unknown[], now: number) => { result: T; writes?: (Cell | null)[] },
  ): Promise<T> {
    if (!ids.length || ids.length > 512 || new Set(ids).size !== ids.length)
      throw new RangeError("Invalid transaction keys");
    const key = JSON.stringify([this.namespace, identity(kind)]);
    for (let i = 0; i < 32; i++) {
      const { version, data, now } = await this.driver.read(key);
      const map = new Map<string, Cell>(JSON.parse(data));
      for (const [id, cell] of map)
        if (cell.until !== undefined && cell.until <= now) map.delete(id);
      const { result, writes } = compute(
        ids.map((id) => structuredClone(map.get(id)?.value)),
        now,
      );
      if (!writes) return result;
      if (writes.length !== ids.length) throw new Error("Write count mismatch");
      writes.forEach((cell, j) => {
        if (!cell) map.delete(ids[j]);
        else {
          if (
            cell.value === undefined ||
            (cell.until !== undefined && (!Number.isSafeInteger(cell.until) || cell.until <= now))
          )
            throw new Error("Invalid cell");
          map.set(ids[j], cell);
        }
      });
      if (await this.driver.replace(key, version, JSON.stringify([...map]))) return result;
    }
    throw new StorageUnavailable("Snapshot contention");
  }
}
export interface PgQuery {
  query(text: string, values?: any[]): Promise<{ rows: any[]; rowCount: number | null }>;
}
export async function postgresState(pg: PgQuery, namespace: string) {
  await pg.query(
    "CREATE TABLE IF NOT EXISTS shield_state (id text PRIMARY KEY, rev bigint NOT NULL, payload text NOT NULL)",
  );
  return new SnapshotState(
    {
      async read(key) {
        const {
          rows: [row],
        } = await pg.query(
          "SELECT floor(extract(epoch from clock_timestamp())*1000)::bigint AS ms, rev, payload FROM (SELECT 1) s LEFT JOIN shield_state ON id=$1",
          [key],
        );
        return { now: Number(row.ms), version: String(row.rev ?? 0), data: row.payload ?? "[]" };
      },
      async replace(key, version, data) {
        const result =
          version === "0"
            ? await pg.query("INSERT INTO shield_state VALUES($1,1,$2) ON CONFLICT DO NOTHING", [
                key,
                data,
              ])
            : await pg.query(
                "UPDATE shield_state SET rev=rev+1,payload=$2 WHERE id=$1 AND rev=$3",
                [key, data, version],
              );
        return result.rowCount === 1;
      },
    },
    namespace,
  );
}
