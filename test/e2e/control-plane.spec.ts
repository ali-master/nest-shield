import { expect, it } from "vite-plus/test";
import { ShieldControlModule, PolicyRepository, PolicyChannel } from "../../src/index.js";
import { Test } from "@nestjs/testing";
import { redisPair, port } from "../engine/redis-fixture.js";
it.skipIf(!port)("publishes to one managed service", async () => {
  const [state] = redisPair();
  const mod = ShieldControlModule.register({
    authenticate: async (req) =>
      req.headers.user ? { id: req.headers.user, roles: [req.headers.user] } : null,
    targets: ["prod", "test"].map((environment) => ({
      environment,
      service: "orders",
      channel: new PolicyChannel(new PolicyRepository(state, environment)),
      grants: new Map([
        ["writer", ["read", "edit", "approve"]],
        ["lead", ["read", "approve", "publish"]],
      ]),
    })),
  });
  const m = await Test.createTestingModule({ imports: [mod] }).compile();
  const app = m.createNestApplication({ logger: false });
  try {
    await app.listen(0, "127.0.0.1");
    const url = `${await app.getUrl()}/shield/control`;
    expect((await fetch(url)).status).toBe(403);
    expect(await (await fetch(url, { headers: { user: "writer" } })).text()).toContain(
      "Control plane",
    );
    const run = (user: string, action: string) =>
      fetch(`${url}/command`, {
        method: "POST",
        headers: { user, "x-shield-edit": "1", "content-type": "application/json" },
        body: JSON.stringify({
          service: "orders",
          environment: "test",
          generation: 0,
          version: 1,
          action,
          policy: { rules: [{ id: "a", by: ["user"], period: 10, limit: 2 }] },
        }),
      });
    expect((await run("lead", "save")).status).toBe(403);
    expect((await run("writer", "save")).status).toBe(201);
    expect((await run("writer", "approve")).status).toBe(409);
    expect((await run("lead", "approve")).status).toBe(201);
    expect((await run("lead", "publish")).status).toBe(201);
    expect((await run("lead", "publish")).status).toBe(409);
    expect(
      await (await fetch(`${url}/targets`, { headers: { user: "lead" } })).json(),
    ).toMatchObject([{ version: 0 }, { version: 1 }]);
  } finally {
    await app.close();
  }
});
