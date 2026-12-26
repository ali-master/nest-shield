import { Controller, Get, Post, VersioningType } from "@nestjs/common";
import {
  ApiExcludeEndpoint,
  ApiOkResponse,
  ApiResponse,
  DocumentBuilder,
  SwaggerModule,
} from "@nestjs/swagger";
import { Test } from "@nestjs/testing";
import { expect, it } from "vite-plus/test";
import {
  applyShieldSwagger,
  BypassShield,
  Overload,
  RateLimit,
  ShieldModule,
  Throttle,
} from "../../src/index.js";

@Controller({ path: "books", version: "2" })
class BooksController {
  @Get(":id")
  @RateLimit({ points: 1, duration: 60, customResponseMessage: "private-message" })
  @ApiOkResponse({ headers: { "x-ratelimit-limit": { description: "My limit" } } })
  @ApiResponse({ status: 429, description: "My quota" })
  read() {
    return "ok";
  }

  @Post(":id")
  @Throttle()
  update() {}

  @Get("busy")
  @Overload()
  busy() {}

  @Get("observe")
  @RateLimit({ mode: "shadow" })
  observe() {}

  @Get("skip")
  @BypassShield()
  @RateLimit()
  skip() {}

  @Get("ignored")
  @RateLimit()
  ignored() {}

  @Get("hidden")
  @ApiExcludeEndpoint()
  @RateLimit()
  hidden() {}
}

async function setup(enabled = true) {
  const module = await Test.createTestingModule({
    imports: [
      ShieldModule.forRoot({ global: { enabled, excludePaths: ["/api/v2/books/ignored"] } }),
    ],
    controllers: [BooksController],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  app.setGlobalPrefix("api");
  app.enableVersioning({ type: VersioningType.URI });
  const document = SwaggerModule.createDocument(app, new DocumentBuilder().build());
  return { app, document };
}

it("matches versioned operations, preserves API overrides and describes actual HTTP headers", async () => {
  const { app, document } = await setup();
  try {
    const item = document.paths["/api/v2/books/{id}"];
    const post = item.post!.responses;
    post["503"] = { $ref: "#/components/responses/Unavailable" };
    post["429"] = { $ref: "#/components/responses/TooMany" };
    expect(applyShieldSwagger(app, document)).toBe(document);
    const once = JSON.stringify(document);
    expect(JSON.stringify(applyShieldSwagger(app, document))).toBe(once);
    expect(once).not.toContain("private-message");
    expect(post["503"]).toEqual({ $ref: "#/components/responses/Unavailable" });
    expect(post["429"]).toEqual({ $ref: "#/components/responses/TooMany" });
    expect(post["201"]).toMatchObject({ headers: { "X-RateLimit-Limit": {}, "Retry-After": {} } });
    const get = item.get!.responses;
    expect(get["200"]).toMatchObject({
      headers: { "x-ratelimit-limit": { description: "My limit" } },
    });
    expect(get["200"]).not.toHaveProperty("headers.X-RateLimit-Limit");
    expect(get["429"]).toMatchObject({ description: "My quota" });
    expect(get["503"]).toBeDefined();
    await app.listen(0, "127.0.0.1");
    for (const status of [200, 429]) {
      const response = await fetch(`${await app.getUrl()}/api/v2/books/42`);
      await response.text();
      expect(response.status).toBe(status);
      const headers =
        status === 200
          ? ["x-ratelimit-limit", "X-RateLimit-Reset", "X-RateLimit-Remaining"]
          : ["Retry-After"];
      for (const name of headers) {
        expect(get[status]).toHaveProperty(`headers.${name}`);
        expect(response.headers.get(name)).toMatch(/^\d+$/);
      }
    }
  } finally {
    await app.close();
  }
});

it("respects bypasses, exclusions, shadow mode and non-quota protections", async () => {
  const { app, document } = await setup();
  try {
    const { paths } = applyShieldSwagger(app, document);
    expect(paths["/api/v2/books/hidden"]).toBeUndefined();
    for (const name of ["busy", "observe", "skip", "ignored"]) {
      const responses = paths[`/api/v2/books/${name}`].get!.responses;
      expect(responses["429"]).toBeUndefined();
      expect(responses["200"]).not.toHaveProperty("headers");
      expect(!!responses["503"]).toBe(["busy", "observe"].includes(name));
    }
  } finally {
    await app.close();
  }
});

it("leaves disabled applications unchanged", async () => {
  const { app, document } = await setup(false);
  try {
    const original = JSON.stringify(document);
    expect(JSON.stringify(applyShieldSwagger(app, document))).toBe(original);
  } finally {
    await app.close();
  }
});
