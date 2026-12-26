import { it, expect } from "vite-plus/test";
import { Controller, Sse } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { concat, of, NEVER, firstValueFrom } from "rxjs";
import { ConcurrencyLimit, boundedEvents } from "../../src/index.js";
it("releases idle and cancelled subscriptions and refuses extra streams before opening", async () => {
  const pool = new ConcurrencyLimit(1);
  const stream = boundedEvents(pool, "reader", 1000, () => NEVER);
  const active = stream.subscribe();
  await expect(firstValueFrom(stream)).rejects.toThrow("concurrency");
  active.unsubscribe();
  expect(pool.running).toBe(0);
  @Controller()
  class Sample {
    @Sse("feed") feed() {
      return boundedEvents(pool, "reader", 60, () => concat(of({ data: "ready" }), NEVER));
    }
  }
  const app = (
    await Test.createTestingModule({ controllers: [Sample] }).compile()
  ).createNestApplication({ logger: false });
  try {
    await app.listen(0, "127.0.0.1");
    const response = await fetch(`${await app.getUrl()}/feed`, {
      signal: AbortSignal.timeout(3000),
    });
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(await response.text()).toContain("ready");
    expect(pool.running).toBe(0);
  } finally {
    await app.close();
  }
});
