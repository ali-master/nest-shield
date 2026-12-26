import { All, Controller, Get, Post, VersioningType } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { Test } from "@nestjs/testing";
import { expect, it, vi } from "vite-plus/test";
import {
  BypassShield,
  getShieldCoverage,
  RateLimit,
  Shield,
  ShieldModule,
} from "../../src/index.js";

const cost = vi.fn<() => number>(() => 1);

@ApiExcludeController()
@Controller({ path: ["books", "items"], version: "2" })
@RateLimit({ cost, customResponseMessage: "private-message" })
class CatalogController {
  @Get(["new", "recent"])
  read() {}

  @Get("open")
  @RateLimit({ enabled: false })
  open() {}

  @All("observe")
  @RateLimit({ mode: "shadow" })
  observe() {}

  @Get("bypass")
  @Shield({ bypass: true })
  bypass() {}

  @Post("mixed")
  @Shield({ rateLimit: { mode: "shadow" }, overload: {} })
  mixed() {}
}

it("reports hidden routes, aliases, method overrides and mixed protections without evaluating costs", async () => {
  const module = await Test.createTestingModule({
    imports: [ShieldModule.forRoot()],
    controllers: [CatalogController],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  try {
    app.setGlobalPrefix("api");
    app.enableVersioning({ type: VersioningType.URI });
    const report = getShieldCoverage(app);
    expect(report.summary).toEqual({
      total: 12,
      protected: 6,
      unprotected: 2,
      bypassed: 2,
      shadow: 2,
      conditional: 0,
      excluded: 0,
      disabled: 0,
    });
    expect(report.routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "/api/v2/books/new",
          handler: "CatalogController.read",
          status: "protected",
        }),
        expect.objectContaining({
          path: "/api/v2/items/recent",
          method: "GET",
          protections: ["rateLimit"],
        }),
        expect.objectContaining({ path: "/api/v2/books/observe", method: "ALL", status: "shadow" }),
        expect.objectContaining({
          path: "/api/v2/books/open",
          status: "unprotected",
          protections: [],
        }),
        expect.objectContaining({ path: "/api/v2/items/bypass", status: "bypassed", bypass: true }),
        expect.objectContaining({
          path: "/api/v2/items/mixed",
          method: "POST",
          status: "protected",
          protections: ["rateLimit", "overload"],
          shadow: true,
        }),
      ]),
    );
    expect(JSON.stringify(report)).not.toContain("private-message");
    expect(cost).not.toHaveBeenCalled();
  } finally {
    await app.close();
  }
});

@Controller()
class PathsController {
  @Get("health")
  health() {}
  @Get("orders/:id")
  order() {}
  @Get("orders")
  list() {}
  @Get("ignored")
  ignored() {}
  @Get("orders/internal")
  internal() {}
}

@BypassShield()
@Controller("public")
class PublicController {
  @Get()
  read() {}
}

it.each([true, false])(
  "accounts for async defaults, path filters and class bypass with enabled=%s",
  async (enabled) => {
    const module = await Test.createTestingModule({
      imports: [
        ShieldModule.forRootAsync({
          useFactory: () => ({
            global: {
              enabled,
              includePaths: [/^\/orders/g, /^\/health$/, /^\/public$/],
              excludePaths: ["/orders/internal"],
            },
            throttle: { enabled: true, ttl: 60, limit: 3 },
          }),
        }),
      ],
      controllers: [PathsController, PublicController],
    }).compile();
    const app = module.createNestApplication({ logger: false });
    try {
      await app.init();
      const report = getShieldCoverage(app);
      expect(getShieldCoverage(app)).toEqual(report);
      expect(report.summary.total).toBe(6);
      expect(Object.fromEntries(report.routes.map((r) => [r.path, r.status]))).toEqual({
        "/public": "bypassed",
        "/health": enabled ? "conditional" : "disabled",
        "/orders/:id": enabled ? "conditional" : "disabled",
        "/orders": enabled ? "protected" : "disabled",
        "/ignored": enabled ? "excluded" : "disabled",
        "/orders/internal": enabled ? "excluded" : "disabled",
      });
      expect(report.routes.every((r) => r.protections.includes("throttle"))).toBe(true);
    } finally {
      await app.close();
    }
  },
);
