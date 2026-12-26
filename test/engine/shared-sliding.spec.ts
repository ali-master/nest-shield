import { expect, it } from "vite-plus/test";
import { SharedSliding } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover shared sliding behavior", async () => {
  const [state, peer] = redisPair();
  for (const mode of ["exact", "approximate"] as const) {
    await new SharedSliding(state, mode, 1, 60000, mode).charge("a");
    await expect(new SharedSliding(peer, mode, 1, 60000, mode).charge("a")).rejects.toThrow(
      "Budget",
    );
  }
});
