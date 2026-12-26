import { positive, identity } from "./window.js";
export function kafkaIntake(
  consumer: {
    pause(topics: { topic: string; partitions: number[] }[]): void;
    resume(topics: { topic: string; partitions: number[] }[]): void;
  },
  topic: string,
  partition: number,
  highWatermark: string,
  nextOffset: string,
  free: number,
  maxBatch: number,
) {
  positive(maxBatch, "maxBatch");
  if (
    !Number.isSafeInteger(partition) ||
    partition < 0 ||
    !Number.isSafeInteger(free) ||
    free < 0 ||
    ![highWatermark, nextOffset].every((s) => /^\d{1,20}$/.test(s))
  )
    throw new RangeError("Invalid lag sample");
  const lag = BigInt(highWatermark) - BigInt(nextOffset);
  const topics = [{ topic: identity(topic), partitions: [partition] }];
  if (free === 0 || lag < 0n) {
    consumer.pause(topics);
    return 0;
  }
  consumer.resume(topics);
  return Math.min(free, maxBatch, Math.max(1, Number(lag)));
}
