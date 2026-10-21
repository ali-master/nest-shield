import { describe, it, expect, afterEach } from "vite-plus/test";
import { createServer } from "node:http";
import type { RequestListener } from "node:http";
import { createServer as createSmtpServer } from "node:net";
import { once } from "node:events";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { AlertingService } from "../../src/anomaly-detection/services/alerting.service.js";
import {
  NotificationChannel as Channel,
  NotificationStatus,
  AlertPriority,
} from "../../src/anomaly-detection/interfaces/alert.interface.js";
import type {
  IAlertRule,
  IEscalationPolicy,
} from "../../src/anomaly-detection/interfaces/alert.interface.js";
import {
  AnomalySeverity,
  AnomalyType,
} from "../../src/anomaly-detection/interfaces/anomaly.interface.js";
import type { IAnomaly } from "../../src/anomaly-detection/interfaces/anomaly.interface.js";

const anomaly: IAnomaly = {
  id: "sample",
  type: AnomalyType.SPIKE,
  severity: AnomalySeverity.CRITICAL,
  score: 1,
  confidence: 1,
  actualValue: 1000,
  expectedValue: 0,
  deviation: 1000,
  timestamp: Date.now(),
  description: "Latency spike",
  data: { metricName: "latency", value: 1000, timestamp: Date.now() },
  context: { metric: "latency" } as IAnomaly["context"],
};
const rule: IAlertRule = {
  id: "critical",
  name: "critical",
  description: "page on spikes",
  enabled: true,
  conditions: [],
  severity: "critical",
  priority: AlertPriority.P1,
  notificationChannels: [],
  suppressionRules: [],
  autoResolve: false,
  autoResolveTimeout: 0,
  metadata: {},
};
const cleanup: Array<() => Promise<unknown> | void> = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});

/** Creates an isolated receiver so tests prove network delivery without contacting a real recipient. */
async function receiver(handler: RequestListener) {
  const server = createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  cleanup.push(
    () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  );
  return `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}
/** Gives every case independent alert counters and lifecycle ownership. */
function service(
  channels: Array<{ type: Channel; config: Record<string, any>; enabled?: boolean }>,
  policy?: IEscalationPolicy,
) {
  const alerts = new AlertingService(new EventEmitter2());
  alerts.configure({
    channels,
    escalationPolicy: policy || {
      id: "test",
      name: "test",
      description: "test",
      enabled: false,
      repeat: false,
      repeatInterval: 0,
      levels: [
        {
          level: 1,
          delay: 0,
          recipients: [],
          channels: channels.map((c) => c.type),
          stopEscalation: false,
        },
      ],
    },
  });
  alerts.addAlertRule({ ...rule });
  cleanup.push(() => alerts.onModuleDestroy());
  return alerts;
}

describe("Real anomaly notification delivery", () => {
  it("posts webhook JSON and retries transient failure with a stable id", async () => {
    const requests: Array<{ key: unknown; body: any }> = [];
    const url = await receiver(async (req, res) => {
      let body = "";
      for await (const chunk of req) body += chunk;
      requests.push({ key: req.headers["idempotency-key"], body: JSON.parse(body) });
      res.writeHead(requests.length === 1 ? 503 : 204);
      res.end();
    });
    const result = await service([
      { type: Channel.WEBHOOK, enabled: true, config: { url, maxRetries: 1, retryDelayMs: 1 } },
    ]).processAnomaly(anomaly);
    expect(requests).toHaveLength(2);
    expect(requests[0].key).toBe(requests[1].key);
    expect(requests[1].body.anomaly.actualValue).toBe(1000);
    expect(requests[1].body.alertRule).toBeUndefined();
    expect(result?.notifications[0]).toMatchObject({
      status: NotificationStatus.SENT,
      retryCount: 1,
    });
  });
  it("sends Slack text and requires the ok acknowledgement", async () => {
    let payload: any;
    const webhook = await receiver(async (req, res) => {
      let body = "";
      for await (const chunk of req) body += chunk;
      payload = JSON.parse(body);
      res.end("ok");
    });
    const result = await service([
      { type: Channel.SLACK, enabled: true, config: { webhook } },
    ]).processAnomaly(anomaly);
    expect(payload.text).toContain("Expected: 0");
    expect(result?.notifications[0].status).toBe("sent");
    const bad = await receiver((_, res) => res.end("invalid_payload"));
    expect(
      (
        await service([
          { type: Channel.SLACK, enabled: true, config: { webhook: bad } },
        ]).processAnomaly(anomaly)
      )?.notifications[0].status,
    ).toBe("failed");
  });
  it("records timeout, missing config, unsupported channel and HTTP 400 as failed", async () => {
    let hits = 0;
    const url = await receiver((_, res) => {
      hits++;
      res.writeHead(400);
      res.end("secret-response");
    });
    const result = await service([
      { type: Channel.WEBHOOK, enabled: true, config: { url, maxRetries: 2 } },
    ]).processAnomaly(anomaly);
    expect(hits).toBe(1);
    expect(result?.notifications[0].metadata.error).toBe("Notification HTTP 400");
    for (const [type, config] of [
      [Channel.EMAIL, {}],
      [Channel.TEAMS, {}],
      [Channel.WEBHOOK, { url: await receiver(() => {}), timeoutMs: 20 }],
    ] as const) {
      const alert = await service([{ type, enabled: true, config }]).processAnomaly(anomaly);
      expect(alert?.notifications[0].status).toBe("failed");
      expect(alert?.notifications[0].sentAt).toBe(0);
    }
  });
  it("rejects redirects without forwarding configured credentials", async () => {
    let hits = 0;
    const destination = await receiver((_, res) => {
      hits++;
      res.end();
    });
    const url = await receiver((_, res) => {
      res.writeHead(302, { Location: destination });
      res.end();
    });
    const result = await service([
      {
        type: Channel.WEBHOOK,
        enabled: true,
        config: { url, headers: { Authorization: "secret" } },
      },
    ]).processAnomaly(anomaly);
    expect(hits).toBe(0);
    expect(result?.notifications[0].status).toBe("failed");
    expect(JSON.stringify(result?.notifications)).not.toContain("secret");
  });
  it("submits Twilio-form SMS separately per recipient and records acceptance", async () => {
    const messages: any[] = [];
    const baseUrl = await receiver(async (req, res) => {
      let body = "";
      for await (const chunk of req) body += chunk;
      messages.push({
        path: req.url,
        body: new URLSearchParams(body),
        auth: req.headers.authorization,
      });
      res.writeHead(201, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ sid: `SM${messages.length}`, status: "queued" }));
    });
    const result = await service([
      {
        type: Channel.SMS,
        enabled: true,
        config: {
          baseUrl,
          accountSid: `AC${"a".repeat(32)}`,
          authToken: "test-token",
          from: "+10000000000",
          phoneNumbers: ["+10000000001", "+10000000002"],
        },
      },
    ]).processAnomaly(anomaly);
    expect(messages).toHaveLength(2);
    expect(messages[0].body.get("To")).toBe("+10000000001");
    expect(messages[1].body.get("To")).toBe("+10000000002");
    expect(messages[0].auth).toMatch(/^Basic /);
    expect(result?.notifications.map((n) => n.status)).toEqual(["sent", "sent"]);
    expect(result?.notifications[0].metadata.providerStatus).toBe("queued");
  });
  it("delivers email through SMTP and preserves a rejected recipient as failure", async () => {
    const mail: string[] = [];
    const server = createSmtpServer((socket) => {
      socket.setEncoding("utf8");
      socket.write("220 localhost ESMTP\r\n");
      let buffer = "",
        data = false,
        message = "";
      socket.on("data", (chunk) => {
        buffer += chunk;
        while (buffer.includes("\r\n")) {
          const index = buffer.indexOf("\r\n");
          const line = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          if (data) {
            if (line === ".") {
              mail.push(message);
              data = false;
              socket.write("250 accepted\r\n");
            } else message += `${line}\n`;
          } else if (/^EHLO|^HELO/.test(line)) socket.write("250 localhost\r\n");
          else if (line.startsWith("RCPT") && line.includes("reject@"))
            socket.write("550 rejected\r\n");
          else if (line === "DATA") {
            data = true;
            socket.write("354 send data\r\n");
          } else if (line === "QUIT") {
            socket.end("221 bye\r\n");
          } else socket.write("250 ok\r\n");
        }
      });
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    cleanup.push(() => new Promise<void>((resolve) => server.close(() => resolve())));
    const result = await service([
      {
        type: Channel.EMAIL,
        enabled: true,
        config: {
          smtp: {
            host: "127.0.0.1",
            port: (server.address() as { port: number }).port,
            secure: false,
            ignoreTLS: true,
          },
          from: "alerts@example.test",
          recipients: ["ok@example.test", "reject@example.test"],
        },
      },
    ]).processAnomaly(anomaly);
    expect(mail).toHaveLength(1);
    expect(mail[0]).toContain("Anomaly Alert");
    expect(mail[0]).toContain("ok@example.test");
    expect(result?.notifications.map((n) => n.status)).toEqual(["sent", "failed"]);
  });
  it("cancels escalation after acknowledgement and stops sending after shutdown", async () => {
    let hits = 0;
    const url = await receiver((_, res) => {
      hits++;
      res.end();
    });
    const alerts = service([{ type: Channel.WEBHOOK, enabled: true, config: { url } }], {
      id: "test",
      name: "test",
      description: "test",
      enabled: true,
      repeat: false,
      repeatInterval: 0,
      levels: [
        { level: 1, delay: 0, recipients: [], channels: [Channel.WEBHOOK], stopEscalation: false },
        {
          level: 2,
          delay: 0.0005,
          recipients: [],
          channels: [Channel.WEBHOOK],
          stopEscalation: true,
        },
      ],
    });
    const result = await alerts.processAnomaly(anomaly);
    await alerts.acknowledgeAlert(result!.id, "operator");
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(hits).toBe(1);
    alerts.onModuleDestroy();
    expect(await alerts.processAnomaly(anomaly)).toBeNull();
  });
  it("aborts in-flight delivery when the module closes", async () => {
    let arrived!: () => void;
    const received = new Promise<void>((resolve) => {
      arrived = resolve;
    });
    const url = await receiver(() => arrived());
    const alerts = service([
      { type: Channel.WEBHOOK, enabled: true, config: { url, timeoutMs: 5000, maxRetries: 2 } },
    ]);
    const pending = alerts.processAnomaly(anomaly);
    await received;
    alerts.onModuleDestroy();
    const result = await pending;
    expect(result?.notifications[0]).toMatchObject({ status: "failed", retryCount: 0, sentAt: 0 });
  });

  it("does not spend rate budget on unmatched anomalies or send disabled channels", async () => {
    let hits = 0;
    const url = await receiver((_, res) => {
      hits++;
      res.end();
    });
    const alerts = service([{ type: Channel.WEBHOOK, enabled: false, config: { url } }]);
    alerts.configure({ rateLimiting: { maxAlertsPerMinute: 1, maxAlertsPerHour: 1 } });
    alerts.addAlertRule({ ...rule, metadata: { metricPatterns: ["^other$"] } });
    expect(await alerts.processAnomaly(anomaly)).toBeNull();
    alerts.addAlertRule({ ...rule });
    const result = await alerts.processAnomaly(anomaly);
    expect(result).not.toBeNull();
    expect(result?.notifications).toHaveLength(0);
    expect(hits).toBe(0);
  });
});
