import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const config = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const directory = await mkdtemp(join(tmpdir(), "nest-shield-consumer-"));
const versions = {
  10: {
    nest: "10.4.22",
    events: "3.1.0",
    schedule: "6.1.3",
    swagger: "8.1.1",
    types: "4.17.25",
  },
  11: {
    nest: "11.2.15",
    events: "12.0.4",
    schedule: "12.0.5",
    swagger: "11.4.8",
    types: "5.0.6",
  },
  12: {
    nest: "12.7.6",
    events: "12.0.4",
    schedule: "12.0.5",
    swagger: "12.2.0",
    types: "5.0.6",
  },
};

/** Fails immediately when installation, compilation or the real consumer runtime fails. */
function run(command, args, cwd) {
  execFileSync(command, args, { cwd, stdio: "inherit", timeout: 180_000 });
}

async function checkStandalone(tarball) {
  const consumer = join(directory, "standalone");
  await mkdir(consumer);
  await writeFile(
    join(consumer, "package.json"),
    JSON.stringify({
      private: true,
      type: "module",
      dependencies: { "@usex/nest-shield": `file:${tarball}` },
      devDependencies: {
        typescript: config.devDependencies.typescript,
        "@types/node": config.devDependencies["@types/node"],
      },
    }),
  );
  await writeFile(
    join(consumer, "standalone.ts"),
    `
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {PolicyRuntime, PolicyBook, parsePolicy, TokenBudget, BulkheadPolicy, retryOperation, withTimeout, BudgetExceeded} from "@usex/nest-shield/standalone";
const require=createRequire(import.meta.url);
for(const dependency of ["@nestjs/core","@nestjs/common","ai","@modelcontextprotocol/sdk/server/mcp.js"]){
 assert.throws(()=>require.resolve(dependency));
}
assert.equal(require("@usex/nest-shield/standalone").TokenBudget,TokenBudget);
const policy=parsePolicy("limit calls by user to 1 per daily","dsl");
const runtime=new PolicyRuntime(new PolicyBook(policy));
runtime.admit({user:"a"});
assert.throws(()=>runtime.admit({user:"a"}),BudgetExceeded);
const pool=new BulkheadPolicy({maxConcurrent:1});
assert.equal(await pool.execute(()=>withTimeout(1000,()=>retryOperation(async attempt=>attempt))),1);
const account={user:"a",tenant:"demo"};
const budget=new TokenBudget({limit:5,windowMs:1000});
budget.reserve(account,{input:2,output:2})({input:1,output:1});
assert.equal(budget.usage(account).input,1);
console.log(JSON.stringify({standalone:true,runtime:process.versions.bun?"bun":"node"}));
`,
  );
  run("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund"], consumer);
  run(
    process.execPath,
    [
      join(consumer, "node_modules/typescript/bin/tsc"),
      "--strict",
      "--module",
      "NodeNext",
      "--target",
      "ES2022",
      "--types",
      "node",
      "standalone.ts",
    ],
    consumer,
  );
  run(process.execPath, ["standalone.js"], consumer);
  if (process.env.SHIELD_TEST_BUN === "1") run("bun", ["standalone.js"], consumer);
}

/** Verifies exported types and HTTP behavior without borrowing workspace dependencies. */
async function checkConsumer(major, platform, tarball) {
  const version = versions[major];
  assert.ok(version, `Unsupported Nest test version: ${major}`);
  const consumer = join(directory, `nest-${major}-${platform}`);
  await mkdir(consumer);
  const other = platform === "express" ? "fastify" : "express";
  const peers = { ...config.peerDependencies };
  for (const name of Object.keys(peers)) {
    if (name.startsWith("@nestjs/")) peers[name] = version.nest;
  }
  Object.assign(peers, {
    "@nestjs/event-emitter": version.events,
    "@nestjs/schedule": version.schedule,
    "@nestjs/swagger": version.swagger,
    [`@nestjs/platform-${platform}`]: version.nest,
  });
  await writeFile(
    join(consumer, "package.json"),
    JSON.stringify({
      name: "shield-isolated-consumer",
      private: true,
      type: "module",
      dependencies: { "@usex/nest-shield": `file:${tarball}`, ...peers },
      devDependencies: {
        "@types/node": config.devDependencies["@types/node"],
        typescript: config.devDependencies.typescript,
        ...(platform === "express" ? { "@types/express": version.types } : {}),
      },
    }),
  );
  await writeFile(
    join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        module: "NodeNext",
        moduleResolution: "NodeNext",
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
        strict: true,
        skipLibCheck: true,
        types: ["node"],
        outDir: "dist",
      },
      include: ["smoke.ts"],
    }),
  );
  await writeFile(
    join(consumer, "smoke.ts"),
    `
import "reflect-metadata";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { Controller, Get, Inject, Injectable, Module, Req, Res, ServiceUnavailableException } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
${platform === "fastify" ? 'import { FastifyAdapter } from "@nestjs/platform-fastify";' : ""}
${
  platform === "express"
    ? 'import type { Request as NativeRequest, Response as NativeResponse } from "express";'
    : 'import type { FastifyRequest as NativeRequest, FastifyReply as NativeResponse } from "fastify";'
}
import { AnomalyDetectionService as AdvancedAnomalyDetectionService } from "@usex/nest-shield/anomaly-detection";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import {PolicyBook,PolicyRuntime,PolicyDashboardModule} from "@usex/nest-shield";
import { applyShieldSwagger, getShieldCoverage, ShieldAuditService } from "@usex/nest-shield";
import { Bulkhead, Retry, RetryBudget, Timeout, Coalesce, getShieldSignal } from "@usex/nest-shield";
import { ShieldModule, MonitoringModule, AnomalyDetectionModule, RateLimit, RateLimitService, DI_TOKENS } from "@usex/nest-shield";
import { ${platform === "express" ? "ExpressAdapter" : "FastifyAdapter"} as ShieldAdapter } from "@usex/nest-shield/adapters";
const require = createRequire(import.meta.url);
assert.throws(() => require.resolve("@nestjs/platform-${other}"));
assert.throws(() => require.resolve("@types/bun/package.json"));
const pkg = JSON.parse(await readFile(new URL("../node_modules/@usex/nest-shield/package.json", import.meta.url), "utf8"));
for (const path of Object.keys(pkg.exports)) {
  const name = "@usex/nest-shield" + (path === "." ? "" : path.slice(1));
  if (path === "./package.json") assert.equal(require(name).name, pkg.name);
  else await import(name);
  assert.ok(require(name));
}
const budget = new RetryBudget({ maxRetries: 1, windowMs: 60_000 });
@Injectable()
class Catalog {
  calls = 0;
  @Timeout(2000)
  @Coalesce((scope: string, key: string) => ({ scope, key }))
  @Retry({ attempts: 2, delayMs: 0, budget })
  @Bulkhead({ maxConcurrent: 1 })
  async read(scope: string, key: string) {
    assert.ok(getShieldSignal());
    if (++this.calls === 1) throw new ServiceUnavailableException();
    return [scope, key];
  }
}

const observations: (boolean | null)[] = [];
@Controller()
class ProtectedController {
  constructor(@Inject(RateLimitService) readonly limiter: RateLimitService) {}
  @Get("limited")
  @RateLimit({ points: 4, duration: 60, cost: () => 2 })
  get() { return { ok: true }; }
  @Get("shadow")
  @RateLimit({ points: 1, duration: 60, cost: 2, mode: "shadow",
    onDecision: (decision) => { observations.push(decision.wouldBlock); },
  })
  shadow() { return { ok: true }; }
  @Get("native")
  native(@Req() request: NativeRequest, @Res() response: NativeResponse): void {
    const adapter = new ShieldAdapter();
    adapter.setHeaders(response, { "x-native-adapter": "${platform}" });
    adapter.send(response, { ip: adapter.getIp(request), cookies: adapter.getCookies(request) }, 202);
  }
}
const studio=PolicyDashboardModule.register({runtime:new PolicyRuntime(new PolicyBook({rules:[{id:"calls",by:["user"],period:"daily",limit:1}]})),authorize:()=>true});
@Module({ imports: [studio, ShieldModule.forRoot({global: { enabled: true, audit: { maxEntries: 2 } }}), MonitoringModule.forRoot(), AnomalyDetectionModule], controllers: [ProtectedController], providers: [Catalog] })
class AppModule {}
const app = await NestFactory.create(AppModule, ${platform === "fastify" ? "new FastifyAdapter(), " : ""}{ logger: false });
try {
  await app.listen(0, "127.0.0.1");
  const base = await app.getUrl();
  const document = applyShieldSwagger(app, SwaggerModule.createDocument(app, new DocumentBuilder().build(), { include: [AppModule] }));
  assert.ok(document.paths["/limited"].get?.responses["429"]);
  assert.ok(document.paths["/limited"].get?.responses["503"]);
  assert.equal(document.paths["/shadow"].get?.responses["429"], undefined);
  const report = getShieldCoverage(app);
  for (const [path, status] of [["/limited", "protected"], ["/shadow", "shadow"], ["/native", "unprotected"]]) {
    assert.equal(report.routes.find(route => route.path === path && route.method === "GET")?.status, status);
  }
  assert.match(await (await fetch(base+"/shield/policies")).text(),/Policy studio/);
  const catalog = app.get(Catalog);
  const read = () => catalog.read("tenant-1", "item");
  assert.deepEqual(await Promise.all([read(), read()]), [["tenant-1", "item"], ["tenant-1", "item"]]);
  assert.equal(catalog.calls, 2);
  assert.equal(budget.remaining, 0);
  assert.equal(getShieldSignal(), undefined);
  const statuses = [];
  for (let i = 0; i < 3; i++) statuses.push((await fetch(base + "/limited")).status);
  assert.deepEqual(statuses, [200, 200, 429]);
  assert.equal((await fetch(base + "/shadow")).status, 200);
  assert.deepEqual(observations, [true]);
  const history = app.get(ShieldAuditService).snapshot();
  assert.deepEqual(history.filter(e => e.kind === "decision").map(e => [e.outcome, e.reason]),
    [["rejected", "rateLimit"], ["allowed", "shadow"]]);
  assert.equal(app.get(ProtectedController).limiter, app.get(DI_TOKENS.RATE_LIMIT_SERVICE));
  const native = await fetch(base + "/native", { headers: { cookie: "session=abc%3D" } });
  assert.equal(native.status, 202);
  assert.equal(native.headers.get("x-native-adapter"), "${platform}");
  assert.deepEqual(await native.json(), { ip: "127.0.0.1", cookies: { session: "abc=" } });
  assert.equal((await fetch(base + "/api/shield/monitoring/metrics/system")).status, 200);
  assert.equal((await fetch(base + "/api/anomaly-detection/management/stats")).status, 200);
  assert.equal((await fetch(base + "/anomaly-detection/detectors/stats")).status, 200);
  const anomaly = app.select(AnomalyDetectionModule).get(DI_TOKENS.ANOMALY_DETECTION_SERVICE, { strict: true });
  assert.equal((await anomaly.getSystemStatus()).initialized, true);
  assert.equal(app.get(AdvancedAnomalyDetectionService), anomaly);
  console.log(JSON.stringify({ nest: "${version.nest}", platform: "${platform}", otherPlatformAbsent: true,
    runtime: process.versions.bun ? "bun " + process.versions.bun : "node " + process.version,
    exports: Object.keys(pkg.exports).length, statuses }));
} finally { await app.close(); }
`,
  );
  run("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund"], consumer);
  run(
    process.execPath,
    [join(consumer, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.json"],
    consumer,
  );
  run(process.execPath, ["dist/smoke.js"], consumer);
  if (process.env.SHIELD_TEST_BUN === "1") run("bun", ["dist/smoke.js"], consumer);
}

try {
  run("npm", ["pack", "--ignore-scripts", "--pack-destination", directory, "--quiet"], root);
  const tarball = join(directory, `usex-nest-shield-${config.version}.tgz`);
  await checkStandalone(tarball);
  for (const major of (process.env.SHIELD_TEST_NEST ?? "10,11,12").split(",")) {
    for (const platform of ["express", "fastify"]) await checkConsumer(major, platform, tarball);
  }
} finally {
  await rm(directory, { recursive: true, force: true });
}
