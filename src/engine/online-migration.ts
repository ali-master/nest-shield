import type { AtomicState } from "./reservation.js";
import { isDeepStrictEqual } from "node:util";
export async function migratePartition(
  source: AtomicState,
  target: AtomicState,
  kind: string,
  keys: string[],
  expiry: (row: unknown) => number | undefined,
  cutover: () => Promise<void>,
) {
  const read = (state: AtomicState) => state.update(kind, keys, (rows) => ({ result: rows }));
  const snapshot = await read(source);
  await target.update(kind, keys, (current) => {
    if (current.some((v, i) => v !== undefined && !isDeepStrictEqual(v, snapshot[i])))
      throw new Error("Destination conflict");
    return {
      result: true,
      writes: snapshot.map((value) =>
        value === undefined ? null : { value, until: expiry(value) },
      ),
    };
  });
  if (
    !isDeepStrictEqual(snapshot, await read(target)) ||
    !isDeepStrictEqual(snapshot, await read(source))
  )
    throw new Error("Migration drift");
  await cutover();
}
