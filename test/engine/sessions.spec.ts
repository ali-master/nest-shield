import { expect, it } from "vite-plus/test";
import { SessionLimit } from "../../src/index.js";
import { port, redisPair } from "./redis-fixture.js";
it.skipIf(!port)("coordinates sessions", async () => {
  const [x, y] = redisPair();
  const a = new SessionLimit(x, 1, 60000),
    b = new SessionLimit(y, 1, 60000);
  expect(await a.change("u", "a", "open")).toBe(true);
  expect(await b.change("u", "b", "open")).toBe(false);
  expect(await b.change("u", "a", "renew")).toBe(true);
  expect(await a.change("u", "a", "close")).toBe(true);
  expect(await b.change("u", "a", "renew")).toBe(false);
  expect(await b.change("u", "b", "open")).toBe(true);
});
