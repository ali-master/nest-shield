import { Controller, Get } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { expect, it, vi } from "vite-plus/test";
import {
  BypassShield,
  ConfigurationException,
  DI_TOKENS,
  OptionalMonitoringModule,
  RateLimit,
  ShieldAuditService,
  ShieldModule,
} from "../../src/index.js";
import { ConfigurationService } from "../../src/services/configuration.service.js";

@Controller("audit")
class AuditController {
  @Get("secret/:id")
  @RateLimit({ points: 1, duration: 60, customResponseMessage: "sensitive-error" })
  quota() {
    return true;
  }
  @Get("skip")
  @BypassShield()
  skip() {
    return true;
  }
}

it("records decisions and persisted configuration changes with allowlisted fields", async () => {
  const module = await Test.createTestingModule({
    imports: [
      ShieldModule.forRootAsync({
        useFactory: () => ({ global: { enabled: true, audit: { maxEntries: 10 } } }),
      }),
      OptionalMonitoringModule.forRoot({ enableScheduler: false, enableWebSocket: false }),
    ],
    controllers: [AuditController],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  try {
    await app.listen(0, "127.0.0.1");
    const audit = app.get(ShieldAuditService);
    expect(audit).toBe(app.get(DI_TOKENS.SHIELD_AUDIT_SERVICE));
    for (const path of ["secret/sensitive-path", "secret/sensitive-path", "skip"]) {
      const response = await fetch(`${await app.getUrl()}/audit/${path}?sensitive-query`, {
        headers: { authorization: "sensitive-token" },
      });
      await response.text();
    }
    const policies = app.get(ConfigurationService);
    const policy = await policies.createRateLimitConfig({
      name: "sensitive-name",
      path: "/sensitive-path",
      method: "GET",
      windowMs: 1000,
      maxRequests: 10,
      enabled: true,
    });
    await policies.updateRateLimitConfig(policy.id, { message: "sensitive-config" });
    await policies.deleteRateLimitConfig(policy.id);
    await expect(policies.updateRateLimitConfig(policy.id, { enabled: true })).rejects.toThrow(
      "not found",
    );
    const events = audit.snapshot();
    expect(events.map((e) => (e.kind === "decision" ? e.outcome : e.action))).toEqual([
      "allowed",
      "rejected",
      "bypassed",
      "create",
      "update",
      "delete",
    ]);
    expect(events[1]).toMatchObject({
      status: 429,
      reason: "rateLimit",
      handler: "AuditController.quota",
    });
    expect(events[4]).toMatchObject({ policy: "rateLimit", id: policy.id });
    expect(JSON.stringify(events)).not.toContain("sensitive");
  } finally {
    await app.close();
  }
});

it("limits entries by age and count and disposes its sole timer", () => {
  vi.useFakeTimers();
  const audit = new ShieldAuditService({
    global: { enabled: true, audit: { maxEntries: 2, retentionMs: 100 } },
  });
  try {
    for (const handler of ["A", "B", "C"]) {
      audit.recordDecision({ handler, outcome: "allowed", reason: "guard" });
      vi.advanceTimersByTime(10);
    }
    const copy = audit.snapshot();
    expect(copy).toHaveLength(2);
    expect(copy[0]).toMatchObject({ handler: "B" });
    copy[0].timestamp = 0;
    expect(audit.snapshot()[0].timestamp).not.toBe(0);
    vi.advanceTimersByTime(80);
    expect(audit.snapshot()).toHaveLength(1);
    vi.advanceTimersByTime(10);
    expect(audit.snapshot()).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    audit.onModuleDestroy();
    vi.useRealTimers();
  }
});

it("defaults off and validates retention when enabled", () => {
  const audit = new ShieldAuditService({});
  audit.recordDecision({ handler: "A", reason: "guard", outcome: "allowed" });
  expect(audit.snapshot()).toEqual([]);
  for (const settings of [{ maxEntries: 0 }, { retentionMs: -1 }, { maxEntries: 1.5 }]) {
    expect(() => new ShieldAuditService({ global: { enabled: true, audit: settings } })).toThrow(
      ConfigurationException,
    );
  }
});
