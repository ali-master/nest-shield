import { expect, it } from "vite-plus/test";
import { PolicySwitch } from "../../src/index.js";
import { redisPair, port } from "./redis-fixture.js";
it.skipIf(!port)("cover kill switch behavior", async () => {
  const [state, peer] = redisPair();
  const a = new PolicySwitch(state),
    b = new PolicySwitch(peer);
  await a.suspend("x", "incident", 10000);
  expect((await b.status("x"))?.reason).toBe("incident");
  await b.resume("x");
  expect(await a.status("x")).toBeUndefined();
});
