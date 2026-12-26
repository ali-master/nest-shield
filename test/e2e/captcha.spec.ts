import { Controller, Get, UseGuards } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { it, expect } from "vite-plus/test";
import { AdaptiveCaptchaGuard, RiskPolicy } from "../../src/index.js";
it("requires a proof only at intermediate risk and fails closed on provider errors", async () => {
  let risk = 0;
  let verified = 0;
  const guard = new AdaptiveCaptchaGuard({
    policy: new RiskPolicy(),
    read: (ctx) => ({
      signals: [{ risk, weight: 1 }],
      token: ctx.switchToHttp().getRequest().headers.proof,
    }),
    verify: async (token) => {
      verified++;
      if (token === "down") throw new Error("offline");
      return token === "valid";
    },
  });
  @Controller()
  @UseGuards(guard)
  class Api {
    @Get() read() {
      return "ok";
    }
  }
  const module = await Test.createTestingModule({ controllers: [Api] }).compile();
  const app = module.createNestApplication({ logger: false });
  try {
    await app.listen(0, "127.0.0.1");
    const call = async (proof = "") =>
      (await fetch(await app.getUrl(), { headers: { proof } })).status;
    expect(await call()).toBe(200);
    risk = 50;
    expect(await call()).toBe(403);
    expect(await call("bad")).toBe(403);
    expect(await call("valid")).toBe(200);
    expect(await call("down")).toBe(503);
    risk = 100;
    expect(await call("valid")).toBe(403);
    expect(verified).toBe(3);
  } finally {
    await app.close();
  }
});
