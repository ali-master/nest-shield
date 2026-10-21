import { describe, expect, it } from "vite-plus/test";
import { Test } from "@nestjs/testing";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import { ShieldModule } from "../../src/modules/shield.module.js";
import { OptionalMonitoringModule } from "../../src/modules/optional-monitoring.module.js";
import { MonitoringModule } from "../../src/modules/monitoring.module.js";
import { MonitoringService } from "../../src/services/monitoring.service.js";
import { ConfigurationService } from "../../src/services/configuration.service.js";
import { DI_TOKENS, STORAGE_ADAPTER } from "../../src/core/di-tokens.js";

for (const platform of ["express", "fastify"] as const) {
  for (const enabled of [true, false]) {
    describe(`monitoring registration (${platform}, scheduler and websocket ${enabled})`, () => {
      it("registers usable controllers immediately and reuses protection storage", async () => {
        const module = await Test.createTestingModule({
          imports: [
            ShieldModule.forRoot({
              metrics: { enabled: true, type: "prometheus" },
              global: { enabled: true, logging: { enabled: false, level: "error" } },
            }),
            enabled
              ? MonitoringModule.forRoot()
              : OptionalMonitoringModule.forRoot({
                  enableWebSocket: false,
                  enableScheduler: false,
                }),
          ],
        }).compile();
        const app =
          platform === "fastify"
            ? module.createNestApplication(new FastifyAdapter(), { logger: false })
            : module.createNestApplication({ logger: false });
        try {
          await app.listen(0, "127.0.0.1");
          expect(module.get(STORAGE_ADAPTER)).toBe(module.get(DI_TOKENS.SHIELD_STORAGE));
          const metrics = module.get(DI_TOKENS.METRICS_SERVICE);
          metrics.increment("shield_requests_allowed", 3, { path: "/tracked" });
          metrics.increment("shield_requests_rejected", 1, { path: "/tracked" });
          metrics.histogram("shield_priority_processing_time", 10, { path: "/tracked" });
          metrics.histogram("shield_priority_processing_time", 30, { path: "/tracked" });
          const snapshot = await module.get(MonitoringService).collectSystemMetrics();
          expect(snapshot.shield).toEqual({
            requestsTotal: 4,
            requestsBlocked: 1,
            averageResponseTime: 20,
            errorRate: 0.25,
            activeConnections: 0,
          });
          await module.get(MonitoringService).performHealthChecks();
          expect(snapshot.network).toEqual({
            available: false,
            bytesIn: null,
            bytesOut: null,
            connectionsActive: null,
          });
          expect(Number.isFinite(snapshot.cpu.usage)).toBe(true);
          expect(snapshot.cpu.usage).toBeGreaterThanOrEqual(0);
          expect(snapshot.process.pid).toBe(process.pid);
          const response = await fetch(
            `${await app.getUrl()}/api/shield/monitoring/metrics/system`,
          );
          expect(response.status).toBe(200);
          expect((await response.json()).process.pid).toBe(process.pid);
          expect(module.get(ConfigurationService)).toBeDefined();
        } finally {
          await app.close();
        }
      });
    });
  }
}
