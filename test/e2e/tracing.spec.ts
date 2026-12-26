import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Controller, Get } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
  TracerProvider,
} from "@opentelemetry/sdk-trace";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import type { Tracer } from "@opentelemetry/api";
import { expect, it } from "vite-plus/test";
import { BypassShield, RateLimit, ShieldModule } from "../../src/index.js";

@Controller()
class TraceController {
  @Get("limited/:id")
  @RateLimit({ points: 1, duration: 60, customResponseMessage: "private failure" })
  read() {
    return "ok";
  }

  @Get("shadow")
  @RateLimit({ points: 0, duration: 60, mode: "shadow" })
  observe() {
    return "ok";
  }

  @Get("skip")
  @BypassShield()
  skip() {
    return "ok";
  }
}

async function exercise(tracer: Tracer) {
  const module = await Test.createTestingModule({
    imports: [ShieldModule.forRoot({ global: { enabled: true, tracer } })],
    controllers: [TraceController],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  try {
    await app.listen(0, "127.0.0.1");
    const base = await app.getUrl();
    const statuses: number[] = [];
    for (const url of [
      "/limited/private-value?token=private-value",
      "/limited/private-value",
      "/shadow",
      "/skip",
    ]) {
      const response = await fetch(`${base}${url}`, {
        headers: { authorization: "private-token" },
      });
      statuses.push(response.status);
      await response.text();
    }
    expect(statuses).toEqual([200, 429, 200, 200]);
  } finally {
    await app.close();
  }
}

it("ends one redacted admission span per HTTP decision", async () => {
  const exporter = new InMemorySpanExporter();
  const provider = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter })] });
  try {
    await exercise(provider.getTracer("test"));
    await provider.forceFlush();
    const attributes = exporter.getFinishedSpans().map((span) => span.attributes);
    expect(attributes.map((a) => a["nestshield.outcome"])).toEqual([
      "allowed",
      "rejected",
      "allowed",
      "bypassed",
    ]);
    expect(attributes[1]).toMatchObject({
      "nestshield.handler": "TraceController.read",
      "nestshield.rejection.status": 429,
      "nestshield.reason": "rateLimit",
    });
    expect(attributes[2]["nestshield.reason"]).toBe("shadow");
    expect(JSON.stringify(attributes)).not.toContain("private");
  } finally {
    await provider.shutdown();
  }
});

it("exports real OTLP/HTTP spans to the application's receiver", async () => {
  const bodies: string[] = [];
  const server = createServer((req, res) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      bodies.push(body);
      res.writeHead(200, { "content-type": "application/json" });
      res.end("{}");
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  const exporter = new OTLPTraceExporter({ url: `http://127.0.0.1:${port}/v1/traces` });
  const provider = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter })] });
  try {
    await exercise(provider.getTracer("test"));
    await provider.forceFlush();
    expect(bodies).toHaveLength(4);
    expect(bodies.join("")).toContain("nestshield.guard");
    expect(bodies.join("")).not.toContain("private-value");
  } finally {
    await provider.shutdown();
    server.close();
  }
});

it("keeps decisions unchanged if instrumentation fails", async () => {
  await expect(
    exercise({
      startSpan() {
        throw new Error("offline");
      },
    } as unknown as Tracer),
  ).resolves.toBeUndefined();
});
