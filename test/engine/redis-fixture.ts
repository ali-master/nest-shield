import { Redis } from "ioredis";
import { onTestFinished } from "vite-plus/test";
import { RedisState } from "../../src/index.js";
export const port = Number(process.env.SHIELD_TEST_REDIS_PORT);
export function redisPair() {
  const namespace = crypto.randomUUID();
  const clients = [new Redis(port, "127.0.0.1"), new Redis(port, "127.0.0.1")];
  onTestFinished(() => {
    for (const client of clients) client.disconnect();
  });
  return clients.map((client) => new RedisState(client, namespace));
}
