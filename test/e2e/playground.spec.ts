import { expect, it } from "vite-plus/test";
import { PolicyRuntime, PolicyBook, PolicyDashboardModule } from "../../src/index.js";
import { Test } from "@nestjs/testing";
it("protects the preview and leaves the runtime untouched", async () => {
  const doc = (limit: number) => ({
    rules: [{ id: "api", limit, period: 1000, by: ["user"] as const }],
  });
  const runtime = new PolicyRuntime(new PolicyBook(doc(2)));
  const module = await Test.createTestingModule({
    imports: [
      PolicyDashboardModule.register({ runtime, authorize: (_, access) => access === "edit" }),
    ],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  try {
    await app.listen(0, "127.0.0.1");
    const run = (edit: string, expectedVersion = 1) =>
      fetch(
        `${
          app.getHttpServer().address()
            ? `http://127.0.0.1:${String(app.getHttpServer().address().port)}`
            : ""
        }/shield/policies/preview`,
        {
          method: "POST",
          headers: { "content-type": "application/json", "x-shield-edit": edit },
          body: JSON.stringify({
            policy: doc(1),
            expectedVersion,
            traffic: [{ subject: { user: "u" } }, { subject: { user: "u" } }],
          }),
        },
      );
    expect((await run("0")).status).toBe(403);
    expect((await run("1", 2)).status).toBe(409);
    expect(await (await run("1")).json()).toMatchObject({ changed: 1, newDenials: 1 });
    expect(runtime.sequenceNumber).toBe(0);
    expect(runtime.book.version).toBe(1);
  } finally {
    await app.close();
  }
});
