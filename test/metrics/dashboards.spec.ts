import { readFileSync } from "node:fs";
import { Controller, Get } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { expect, it } from "vite-plus/test";
import { CircuitBreakerService, MetricsService, RateLimit, ShieldModule } from "../../src/index.js";

@Controller()
class Quotas {
  @Get("quota")
  @RateLimit({ points: 3, duration: 60, cost: 3 })
  read() {
    return true;
  }

  @Get("observe")
  @RateLimit({ points: 0, duration: 60, mode: "shadow" })
  observe() {
    return true;
  }
}

it("exports every series referenced by both Grafana dashboards", async () => {
  const module = await Test.createTestingModule({
    imports: [ShieldModule.forRoot({ metrics: { enabled: true, type: "prometheus" } })],
    controllers: [Quotas],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  try {
    await app.listen(0, "127.0.0.1");
    for (const path of ["quota", "quota", "observe"]) {
      const response = await fetch(`${await app.getUrl()}/${path}`);
      await response.text();
    }
    const breaker = app
      .get(CircuitBreakerService)
      .createBreaker("catalog", async () => true, { enabled: true });
    await breaker.fire();
    await expect(
      breaker.fire({}, async () => {
        throw new Error("failed");
      }),
    ).rejects.toThrow("failed");
    breaker.open();
    await expect(breaker.fire()).rejects.toThrow("Breaker is open");
    breaker.close();
    const text = await app.get(MetricsService).exportPrometheus();
    expect(text).toMatch(/nest_shield_rate_limit_points_charged\{[^}]+\} 3\n/);
    expect(text).toMatch(/nest_shield_circuit_breaker_transitions\{[^}]*state="closed"[^}]*\} 1\n/);
    for (const name of ["traffic", "recovery"]) {
      const dashboard = JSON.parse(readFileSync(`dashboards/nestshield-${name}.json`, "utf8"));
      expect(dashboard.uid).toBe(`nestshield-${name}`);
      expect(dashboard.panels).toHaveLength(4);
      for (const panel of dashboard.panels) {
        for (const target of panel.targets) {
          const series: string[] = target.expr.match(/nest_shield_\w+/g) ?? [];
          expect(series.length).toBeGreaterThan(0);
          for (const metric of series) expect(text).toContain(`# TYPE ${metric} counter`);
        }
      }
    }
  } finally {
    await app.close();
  }
});
