import { createServer } from "node:http";
import { once } from "node:events";
import { AlertingService } from "../../src/anomaly-detection/services/alerting.service.js";
import {
  NotificationChannel,
  AlertPriority,
} from "../../src/anomaly-detection/interfaces/alert.interface.js";
import { describe, it, expect } from "vite-plus/test";
import { Test } from "@nestjs/testing";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import { AnomalyDetectionModule } from "../../src/anomaly-detection/anomaly-detection.module.js";
import { DI_TOKENS } from "../../src/core/di-tokens.js";
import type { AnomalyDetectionService } from "../../src/anomaly-detection/services/anomaly-detection.service.js";
import type { ZScoreDetector } from "../../src/anomaly-detection/detectors/zscore.detector.js";
import { EventEmitter2 } from "@nestjs/event-emitter";

/** Proves emitted decorator metadata supports both HTTP adapters and real detector providers. */
describe("Anomaly module lifecycle", () => {
  for (const platform of ["express", "fastify"] as const) {
    it(`boots, serves management and detects a spike on ${platform}`, async () => {
      const module = await Test.createTestingModule({
        imports: [AnomalyDetectionModule],
      }).compile();
      const app =
        platform === "fastify"
          ? module.createNestApplication(new FastifyAdapter())
          : module.createNestApplication();
      app.useLogger(false);
      const received: unknown[] = [];
      const receiver = createServer(async (req, res) => {
        let body = "";
        for await (const chunk of req) body += chunk;
        received.push(JSON.parse(body));
        res.writeHead(204).end();
      });
      receiver.listen(0, "127.0.0.1");
      await once(receiver, "listening");
      try {
        await app.listen(0, "127.0.0.1");
        const service = app.get<AnomalyDetectionService>(DI_TOKENS.ANOMALY_DETECTION_SERVICE);
        expect((await service.getSystemStatus()).initialized).toBe(true);
        for (const path of [
          "/api/anomaly-detection/management/stats",
          "/anomaly-detection/detectors/stats",
        ]) {
          const response = await fetch(`${await app.getUrl()}${path}`);
          expect(response.status).toBe(200);
          expect(await response.json()).toBeTruthy();
        }
        const alerts = app.get(AlertingService);
        expect(alerts).toBe(app.get(DI_TOKENS.ALERTING_SERVICE));
        alerts.configure({
          channels: [
            {
              type: NotificationChannel.WEBHOOK,
              enabled: true,
              config: { url: `http://127.0.0.1:${(receiver.address() as { port: number }).port}` },
            },
          ],
        });
        alerts.addAlertRule({
          id: "spike",
          name: "spike",
          description: "latency alert",
          enabled: true,
          conditions: [],
          severity: "high",
          priority: AlertPriority.P2,
          notificationChannels: ["webhook"],
          suppressionRules: [],
          autoResolve: false,
          autoResolveTimeout: 0,
          metadata: {},
        });
        await service.switchDetector("Z-Score Detector");
        const detector = app
          .get<Map<string, ZScoreDetector>>(DI_TOKENS.DETECTOR_REGISTRY)
          .get("zscore")!;
        await detector.train(
          Array.from({ length: 100 }, (_, i) => ({
            metricName: "latency",
            source: "api",
            value: 100 + (i % 5),
            timestamp: Date.now() - 1000 * (100 - i),
          })),
        );
        expect(
          (
            await service.detectAnomalies([
              { metricName: "latency", source: "api", value: 1000, timestamp: Date.now() },
            ])
          ).length,
        ).toBeGreaterThan(0);
        expect(received).toHaveLength(1);
      } finally {
        await app.close();
        receiver.closeAllConnections();
        await new Promise<void>((resolve) => receiver.close(() => resolve()));
      }
      expect(app.get(EventEmitter2).listenerCount("anomaly.alert.created")).toBe(0);
    });
  }
});
