import { Controller, Get } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { it, expect } from "vite-plus/test";
import { ShieldModule, ShieldAuditService, RateLimit } from "../../src/index.js";
@Controller()
class Sample {
  @Get("orders/:id")
  @RateLimit({ points: 1, duration: 60 })
  read() {
    return true;
  }
}
it("streams sanitized guard decisions and completes on shutdown", async () => {
  const module = await Test.createTestingModule({
    imports: [ShieldModule.forRoot({ global: { enabled: true, audit: {} } })],
    controllers: [Sample],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  const events: unknown[] = [];
  const sub = app.get(ShieldAuditService).liveDecisions.subscribe((event) => events.push(event));
  try {
    await app.listen(0, "127.0.0.1");
    for (const status of [200, 429]) {
      const response = await fetch(`${await app.getUrl()}/orders/private-id?private=query`, {
        headers: { authorization: "private-token" },
      });
      await response.text();
      expect(response.status).toBe(status);
    }
    expect(events).toMatchObject([
      { handler: "Sample.read", outcome: "allowed" },
      { outcome: "rejected", status: 429 },
    ]);
    expect(JSON.stringify(events)).not.toContain("private");
    expect(Object.isFrozen(events[0])).toBe(true);
  } finally {
    await app.close();
  }
  expect(sub.closed).toBe(true);
});
