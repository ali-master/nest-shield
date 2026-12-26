import { Test } from "@nestjs/testing";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import { expect, it } from "vite-plus/test";
import { PolicyBook, PolicyRuntime, PolicyDashboardModule } from "../../src/index.js";

const policy = { rules: [{ id: "calls", limit: 1, period: 60000, by: ["user"] as const }] };
it("keeps a bounded trace without identities and records whole decisions", () => {
  const runtime = new PolicyRuntime(new PolicyBook(policy));
  for (let n = 0; n < 26; n++) runtime.admit({ user: `secret-${n}` });
  expect(() => runtime.admit({ user: "secret-25" })).toThrow("calls");
  expect(() => runtime.admit({})).toThrow("identity");
  const snap = runtime.snapshot();
  expect(snap.counts).toEqual({ allowed: 26, rejected: 1, error: 1 });
  expect(snap.recent).toHaveLength(25);
  expect(snap.recent[1].checks).toEqual([
    { rule: "calls", before: 1, proposed: 2, ceiling: 1, allowed: false },
  ]);
  expect(JSON.stringify(snap)).not.toContain("secret");
  snap.recent[1].checks.length = 0;
  expect(runtime.snapshot().recent[1].checks).toHaveLength(1);
});

it.each(["express", "fastify"])(
  "streams authorized updates and rejects conflicting edits on %s",
  async (platform) => {
    const runtime = new PolicyRuntime(new PolicyBook(policy));
    const module = await Test.createTestingModule({
      imports: [
        PolicyDashboardModule.register({
          runtime,
          authorize: (req, access) => req.headers.role === access,
        }),
      ],
    }).compile();
    const app =
      platform === "express"
        ? module.createNestApplication({ logger: false })
        : module.createNestApplication(new FastifyAdapter(), { logger: false });
    app.setGlobalPrefix("api");
    const controller = new AbortController();
    try {
      await app.listen(0, "127.0.0.1");
      const url = `${await app.getUrl()}/api/shield/policies`;
      expect((await fetch(url)).status).toBe(403);
      expect((await fetch(`${url}/events`)).status).toBe(403);
      const page = await fetch(url, { headers: { role: "view" } });
      expect(await page.text()).toContain("Policy studio");
      const post = async (role: string, expectedVersion: number, document: unknown, edit = "1") =>
        (
          await fetch(`${url}/publish`, {
            method: "POST",
            headers: { role, "content-type": "application/json", "x-shield-edit": edit },
            body: JSON.stringify({ expectedVersion, policy: document }),
          })
        ).status;
      expect(await post("view", 1, policy)).toBe(403);
      expect(await post("edit", 1, policy, "")).toBe(403);
      expect(await post("edit", 1, { rules: [] })).toBe(400);
      const stream = await fetch(`${url}/events`, {
        headers: { role: "view" },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(4000)]),
      });
      const reader = stream.body!.pipeThrough(new TextDecoderStream()).getReader();
      let output = "";
      async function waitFor(target: string) {
        while (!output.includes(target)) {
          const { done, value } = await reader.read();
          if (done) throw new Error("Unexpected end of stream");
          output += value;
        }
      }
      await waitFor('"version":1');
      expect(await post("edit", 1, policy)).toBe(201);
      expect(await post("edit", 1, policy)).toBe(409);
      runtime.admit({ user: "alice" });
      await waitFor('"sequence":1');
      expect(output).toContain('"version":2');
      expect(output).not.toContain("alice");
    } finally {
      controller.abort();
      await app.close();
    }
  },
  10000,
);
