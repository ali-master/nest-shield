import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Test } from "@nestjs/testing";
import { Redis } from "ioredis";
import { chromium } from "playwright";
import {
  ShieldControlModule,
  RedisState,
  PolicyChannel,
  PolicyRepository,
} from "@usex/nest-shield";
const port = Number(process.env.SHIELD_TEST_REDIS_PORT);
assert(
  Number.isInteger(port) && port > 0 && port <= 65535,
  "Provide a disposable local SHIELD_TEST_REDIS_PORT",
);
const client = new Redis(port, "127.0.0.1");
const state = new RedisState(client, randomUUID());
const grants = new Map([
  ["writer", ["read", "edit"]],
  ["lead", ["read", "approve", "publish"]],
]);
const tokens = [randomUUID(), randomUUID()];
const targets = ["test", "prod"].map((environment) => ({
  environment,
  service: "orders",
  channel: new PolicyChannel(new PolicyRepository(state, environment)),
  grants,
}));
const mod = ShieldControlModule.register({
  targets,
  authenticate: async (req) => {
    const role = ["writer", "lead"][tokens.indexOf(req.headers["x-test-session"])];
    return role ? { id: role, roles: [role] } : null;
  },
});
let app, browser;
try {
  const fixture = await Test.createTestingModule({ imports: [mod] }).compile();
  app = fixture.createNestApplication({ logger: false });
  await app.listen(0, "127.0.0.1");
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const errors = [];
  for (const [i, token] of tokens.entries()) {
    const page = await browser.newPage({
      viewport: { width: i ? 390 : 1100, height: 840 },
      extraHTTPHeaders: { "x-test-session": token },
    });
    page.setDefaultTimeout(7500);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${await app.getUrl()  }/shield/control`);
    await page.getByRole("button", { name: /orders \/ test/ }).click();
    const click = (label) => page.getByRole("button", { name: label, exact: true }).click();
    const wait = (state) =>
      page.getByText(`${state  } revision 1 for orders / test`, { exact: true }).waitFor();
    if (i === 0) {
      await click("Save draft");
      await wait("Saved");
      await click("Approve");
      await page.getByText("Forbidden", { exact: true }).waitFor();
    } else {
      await click("Load revision");
      await wait("Loaded");
      await click("Approve");
      await wait("Approved");
      await click("Publish");
      await wait("Published");
      await page.getByText("Active revision 1").waitFor();
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.close();
  }
  assert.deepEqual(errors, []);
  assert.equal((await targets[0].channel.current()).version, 1);
  assert.equal((await targets[1].channel.current()).version, 0);
} finally {
  await browser?.close();
  await app?.close();
  client.disconnect();
}
