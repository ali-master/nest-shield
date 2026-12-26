import { it, expect } from "vite-plus/test";
import { Queue, Worker, QueueEvents } from "bullmq";
import { randomUUID } from "node:crypto";
import { bullWorkerLimits } from "../../src/index.js";
it("validates capacity before starting a worker", () => {
  expect(() => bullWorkerLimits(0, { limit: 2, windowMs: 20 })).toThrow(RangeError);
  expect(bullWorkerLimits(2, { limit: 3, windowMs: 600 })).toEqual({
    concurrency: 2,
    limiter: { max: 3, duration: 600 },
  });
});
const port = process.env.SHIELD_TEST_REDIS_PORT;
it.skipIf(!port)(
  "paces consumption in a real queue",
  async () => {
    const connection = { host: "127.0.0.1", port: Number(port) };
    const name = randomUUID();
    const queue = new Queue(name, { connection });
    const events = new QueueEvents(name, { connection });
    const started: number[] = [];
    const worker = new Worker(
      name,
      async () => {
        started.push(Date.now());
        return true;
      },
      { connection, ...bullWorkerLimits(2, { limit: 1, windowMs: 300 }) },
    );
    try {
      await events.waitUntilReady();
      const jobs = await queue.addBulk([
        { name: "a", data: {} },
        { name: "b", data: {} },
      ]);
      await Promise.all(jobs.map((job) => job.waitUntilFinished(events, 5000)));
      expect(started[1] - started[0]).toBeGreaterThanOrEqual(250);
    } finally {
      await worker.close();
      await events.close();
      try {
        await queue.obliterate({ force: true });
      } finally {
        await queue.close();
      }
    }
  },
  10000,
);
