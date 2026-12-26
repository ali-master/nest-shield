import { afterEach, describe, expect, it } from "vite-plus/test";
import { Controller, Get, Inject, Post, Req, Res } from "@nestjs/common";
import type { INestApplication } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { ExpressAdapter as NestExpressAdapter } from "@nestjs/platform-express";
import { FastifyAdapter as NestFastifyAdapter } from "@nestjs/platform-fastify";
import { Test } from "@nestjs/testing";
import { AdapterFactory, ExpressAdapter, FastifyAdapter } from "../../src/adapters/index.js";
import { ShieldModule } from "../../src/modules/shield.module.js";
import { RateLimit, RateLimitInfo } from "../../src/decorators/index.js";
import type { IAdapterConfig, IRateLimitInfo } from "../../src/interfaces/index.js";

/** Exercises the adapter contract through native requests and replies, including proxy trust. */
@Controller("adapter")
class AdapterController {
  constructor(@Inject(HttpAdapterHost) private readonly host: HttpAdapterHost) {}

  /** Exposes the metadata used by application integrations without a cookie plugin. */
  @Post("inspect/:id")
  inspect(@Req() request: any): object {
    const adapter = AdapterFactory.create({ type: "auto" }, this.host) as
      | ExpressAdapter
      | FastifyAdapter;
    return {
      body: adapter.getBody(request),
      query: adapter.getQuery(request),
      params: adapter.getParams(request),
      cookies: adapter.getCookies(request),
      ip: adapter.getIp(request),
      path: adapter.getPath(request),
      url: adapter.getUrl(request),
      host: adapter.getHost(request),
      protocol: adapter.getProtocol(request),
    };
  }

  @Post("shadow")
  @RateLimit({
    points: 3,
    duration: 60,
    mode: "shadow",
    cost: ({ request }) => request.body.items.length,
    customHeaders: { "X-Internal-Quota": "hidden" },
  })
  shadow(@RateLimitInfo() info: IRateLimitInfo) {
    return { observed: info.decision?.wouldBlock };
  }

  @Get("weighted")
  @RateLimit({ points: 3, duration: 60, cost: 2, policy: "internal-only" })
  weighted() {
    return { ok: true };
  }

  /** Sending through the adapter preserves protection headers and cannot send twice. */
  @Get("reply")
  @RateLimit({ points: 1, duration: 60 })
  reply(@Res() response: any): void {
    const adapter = AdapterFactory.create({ type: "auto" }, this.host);
    adapter.setHeaders(response, { "x-adapter-test": "ok" });
    adapter.send(response, { ok: true }, 202);
    adapter.send(response, { duplicate: true }, 500);
  }
}

for (const platform of ["express", "fastify"] as const) {
  describe(`adapter contract (${platform})`, () => {
    let app: INestApplication | undefined;
    afterEach(async () => {
      await app?.close();
      app = undefined;
    });

    /** Starts the same application against the host-selected HTTP implementation. */
    async function start(trustProxy = false, adapters?: IAdapterConfig): Promise<string> {
      const module = await Test.createTestingModule({
        imports: [
          ShieldModule.forRoot({
            adapters,
            global: { enabled: true, logging: { enabled: false, level: "error" } },
          }),
        ],
        controllers: [AdapterController],
      }).compile();
      const native =
        platform === "fastify"
          ? new NestFastifyAdapter({ trustProxy: trustProxy ? "127.0.0.1" : false })
          : new NestExpressAdapter();
      if (platform === "express" && trustProxy) native.getInstance().set("trust proxy", "loopback");
      app = module.createNestApplication(native, { logger: false });
      app.setGlobalPrefix("api");
      await app.listen(0, "127.0.0.1");
      return app.getUrl();
    }

    for (const trustProxy of [false, true]) {
      it(`preserves request data and honors proxy trust=${trustProxy}`, async () => {
        const base = await start(trustProxy);
        const path = "/api/adapter/inspect/42?q=hello";
        const response = await fetch(base + path, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": "203.0.113.9",
            "x-forwarded-proto": "https",
            "x-forwarded-host": "public.example:8443",
            cookie:
              "sessionId=hello%20world; padded=abc==; empty=; malformed=%E0%A4%A; dup=first; dup=second; __proto__=safe",
          },
          body: JSON.stringify({ value: 42 }),
        });
        expect(response.status).toBe(201);
        const data = await response.json();
        expect(data.body).toEqual({ value: 42 });
        expect(data.query).toEqual({ q: "hello" });
        expect(data.params).toEqual({ id: "42" });
        expect(data.cookies).toEqual(
          JSON.parse(
            '{"sessionId":"hello world","padded":"abc==","empty":"","malformed":"%E0%A4%A","dup":"first","__proto__":"safe"}',
          ),
        );
        expect(data.path).toBe("/api/adapter/inspect/42");
        expect(data.ip).toBe(trustProxy ? "203.0.113.9" : "127.0.0.1");
        expect(data.protocol).toBe(trustProxy ? "https" : "http");
        expect(data.host).toBe(trustProxy ? "public.example:8443" : new URL(base).host);
        expect(data.url).toBe((trustProxy ? "https://public.example:8443" : base) + path);
      });
    }

    it("evaluates dynamic costs in shadow without emitting quota headers", async () => {
      const base = await start();
      for (const observed of [false, true]) {
        const response = await fetch(`${base}/api/adapter/shadow`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: [1, 2] }),
        });
        expect(response.status).toBe(201);
        expect(await response.json()).toEqual({ observed });
        for (const name of ["x-ratelimit-limit", "x-internal-quota", "retry-after"]) {
          expect(response.headers.has(name)).toBe(false);
        }
      }
    });

    it("charges points and keeps rejection diagnostics server-side", async () => {
      const url = `${await start()}/api/adapter/weighted`;
      const first = await fetch(url);
      expect(first.headers.get("x-ratelimit-remaining")).toBe("1");
      const rejected = await fetch(url);
      expect(rejected.status).toBe(429);
      expect(Number(rejected.headers.get("retry-after"))).toBeGreaterThan(0);
      const body = await rejected.text();
      expect(body).not.toContain("internal-only");
      expect(body).not.toContain("wouldBlock");
    });

    it("writes one JSON reply and exposes the same rejection contract", async () => {
      const base = await start();
      const response = await fetch(`${base}/api/adapter/reply`);
      expect(response.status).toBe(202);
      expect(await response.json()).toEqual({ ok: true });
      expect(response.headers.get("x-adapter-test")).toBe("ok");
      expect(response.headers.get("x-ratelimit-limit")).toBe("1");
      expect(response.headers.get("x-request-id")).toBeTruthy();
      const rejected = await fetch(`${base}/api/adapter/reply`);
      expect(rejected.status).toBe(429);
      expect(Number(rejected.headers.get("retry-after"))).toBeGreaterThan(0);
      expect((await rejected.json()).statusCode).toBe(429);
    });

    it("rejects an explicitly mismatched adapter during startup", async () => {
      await expect(
        start(false, { type: platform === "express" ? "fastify" : "express" }),
      ).rejects.toThrow("does not match");
    });
  });
}

it("uses Nest's declared adapter type without inspecting native server internals", () => {
  for (const [type, Adapter] of [
    ["express", ExpressAdapter],
    ["fastify", FastifyAdapter],
  ] as const) {
    const host = { httpAdapter: { getType: () => type } } as HttpAdapterHost;
    expect(AdapterFactory.create({ type: "auto" }, host)).toBeInstanceOf(Adapter);
  }
});
