import { expect, it } from "vite-plus/test";
import { allocateEscrow } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover regional escrow behavior", async () => {
  const [state, peer] = redisPair();
  const west = await allocateEscrow(state, "q", "west", 10, 7, 60000);
  await expect(allocateEscrow(peer, "q", "east", 10, 4, 60000)).rejects.toThrow("escrow");
  const east = await allocateEscrow(peer, "q", "east", 10, 3, 60000);
  expect(east(3) + west(7)).toBe(0);
  expect(() => west()).toThrow("balance");
});
