import { expect, it } from "vite-plus/test";
import { RecoveryRamp } from "../../src/index.js";
it("hold capacity until work settles", async () => {
  let clock = 0;
  const r = new RecoveryRamp(5, 100, () => clock);
  expect(r.capacity).toBe(5);
  r.recover();
  await r.run(() => expect(r.run(async () => 1)).rejects.toThrow("capacity"));
  clock = 50;
  expect(r.capacity).toBe(3);
  clock = 100;
  expect(r.capacity).toBe(5);
  r.recover();
  expect(await r.run(async () => 1)).toBe(1);
});
