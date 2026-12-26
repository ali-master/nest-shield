import { it, expect } from "vite-plus/test";
import { Test } from "@nestjs/testing";
import { HealthCheckService, TerminusModule } from "@nestjs/terminus";
import { ConcurrencyLimit, DependencyHealth, shieldIndicator } from "../../src/index.js";
it("reports readiness without publishing dependency names", async () => {
  const app = await Test.createTestingModule({ imports: [TerminusModule] }).compile();
  try {
    const health = new DependencyHealth({ secret: [] }, 1);
    const pool = new ConcurrencyLimit(1);
    const probe = shieldIndicator(health, { pool, requireSamples: true });
    const check = () => app.get(HealthCheckService).check([probe]);
    expect(shieldIndicator(health)().nestshield.status).toBe("up");
    await expect(check()).rejects.toMatchObject({ status: 503 });
    health.record("secret", true);
    expect((await check()).status).toBe("ok");
    const release = pool.acquire("k");
    await expect(check()).rejects.toMatchObject({ status: 503 });
    release();
    health.record("secret", false);
    expect(probe()).toEqual({
      nestshield: { status: "down", down: 1, unknown: 0, saturated: false },
    });
    await expect(check()).rejects.toMatchObject({ status: 503 });
  } finally {
    await app.close();
  }
});
