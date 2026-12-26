import { it, expect } from "vite-plus/test";
import {
  KafkaContext,
  RmqContext,
  NatsContext,
  TcpContext,
  RpcException,
} from "@nestjs/microservices";
import { ExecutionContextHost } from "@nestjs/core/helpers/execution-context-host.js";
import { NEVER, of, firstValueFrom } from "rxjs";
import { MessageProtection, ConcurrencyLimit } from "../../src/index.js";
it("holds slots until cancellation and enforces a quota for each destination", async () => {
  const pool = new ConcurrencyLimit(1);
  const guard = new MessageProtection(pool, { limit: 1, windowMs: 60000 }, RpcException);
  for (const rpc of [
    new KafkaContext([{} as never, 0, "topic", {} as never, async () => {}, {} as never]),
    new RmqContext([{}, {}, "queue"]),
    new NatsContext(["subject", {}]),
    new TcpContext([{} as never, "tcp"]),
  ]) {
    const ctx = new ExecutionContextHost([{}, rpc]);
    ctx.setType("rpc");
    const sub = guard.intercept(ctx, { handle: () => NEVER }).subscribe();
    expect(pool.running).toBe(1);
    sub.unsubscribe();
    await expect(
      firstValueFrom(guard.intercept(ctx, { handle: () => of(1) })),
    ).rejects.toBeInstanceOf(RpcException);
    expect(pool.running).toBe(0);
  }
});
