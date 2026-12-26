import { expect, it } from "vite-plus/test";
import { migratePartition } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover online migration behavior", async () => {
  const [state, peer] = redisPair();
  const keys = ["x"];
  await state.update("old", keys, () => ({ result: 0, writes: [{ value: 3 }] }));
  const { SnapshotState } = await import("../../src/index.js");
  let data = "[]",
    done = false;
  const target = new SnapshotState(
    {
      async read() {
        return { data, now: Date.now(), version: "v" };
      },
      async replace(_, __, v) {
        data = v;
        return true;
      },
    },
    "new",
  );
  await migratePartition(
    peer,
    target,
    "old",
    keys,
    () => undefined,
    async () => {
      done = true;
    },
  );
  expect(done).toBe(true);
  await state.update("old", keys, () => ({ result: 0, writes: [{ value: 4 }] }));
  await expect(
    migratePartition(
      state,
      target,
      "old",
      keys,
      () => undefined,
      async () => {},
    ),
  ).rejects.toThrow("conflict");
});
