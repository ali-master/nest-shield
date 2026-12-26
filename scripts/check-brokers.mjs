import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { Kafka, logLevel } from "kafkajs";
import amqp from "amqplib";
import { connect, AckPolicy } from "nats";
import { AdaptivePrefetch } from "./prefetch.js";
import { kafkaIntake } from "./kafka-lag.js";
import { jetstreamWork } from "./jetstream.js";
import { ConcurrencyLimit } from "./concurrency.js";
import { publishLimited } from "./producer.js";
import { TokenBucket } from "./bucket.js";
async function ready(open) {
  for (let i = 0; ; i++) {
    try {
      return await open();
    } catch (error) {
      if (i >= 60) throw error;
      await delay(1000);
    }
  }
}
const deadline = setTimeout(() => process.exit(2), 150000);
deadline.unref();
const nc = await ready(() => connect({ servers: "nats://nats:4222" }));
try {
  const admin = await nc.jetstreamManager();
  await admin.streams.add({ name: "LAB", subjects: ["orders"] });
  await admin.consumers.add("LAB", { durable_name: "worker", ack_policy: AckPolicy.Explicit });
  const js = nc.jetstream();
  await js.publish("orders", Buffer.from("one"));
  const c = await js.consumers.get("LAB", "worker");
  const msg = await c.next({ expires: 3000 });
  assert(msg);
  const limit = new ConcurrencyLimit(1);
  await assert.rejects(
    jetstreamWork(limit, msg, 50, async () => {
      throw Error("retry");
    }),
    /retry/,
  );
  const second = await c.next({ expires: 3000 });
  assert(second);
  assert(second.info.redelivered);
  await jetstreamWork(limit, second, 50, async () => delay(150));
  await nc.flush();
  await ready(async () => assert.equal((await c.info()).num_ack_pending, 0));
  process.stdout.write("JetStream redelivery and acknowledgement passed\n");
} finally {
  await nc.close();
}
const rabbit = await ready(() => amqp.connect("amqp://lab:lab@rabbit:5672"));
try {
  const channel = await rabbit.createChannel();
  const p = new AdaptivePrefetch(5);
  assert.equal(await p.update(channel, true, 3), 2);
  assert.equal(await p.update(channel, false, 1), 1);
  await channel.assertQueue("orders");
  channel.sendToQueue("orders", Buffer.from("work"));
  const msg = await channel.get("orders");
  assert(msg);
  channel.ack(msg);
  await channel.close();
  process.stdout.write("RabbitMQ prefetch and acknowledgement passed\n");
} finally {
  await rabbit.close();
}
const kafka = new Kafka({
  clientId: "shield",
  brokers: ["kafka:9092"],
  logLevel: logLevel.NOTHING,
});
const admin = kafka.admin(),
  consumer = kafka.consumer({ groupId: "lab" }),
  producer = kafka.producer();
try {
  await admin.connect();
  await admin.createTopics({
    topics: [{ topic: "items", numPartitions: 1, replicationFactor: 1 }],
    waitForLeaders: true,
  });
  await producer.connect();
  const bucket = new TokenBucket(1, 1, 60000);
  const send = () =>
    publishLimited(bucket, "items", 1, () =>
      producer.send({ topic: "items", messages: [{ value: "event" }] }),
    );
  await send();
  await assert.rejects(send());
  await consumer.connect();
  await consumer.subscribe({ topic: "items", fromBeginning: true });
  const received = Promise.withResolvers();
  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      try {
        const [{ high }] = await admin.fetchTopicOffsets(topic);
        assert.equal(kafkaIntake(consumer, topic, partition, high, message.offset, 0, 10), 0);
        assert.equal(consumer.paused().length, 1);
        assert.equal(kafkaIntake(consumer, topic, partition, high, message.offset, 5, 10), 1);
        assert.equal(consumer.paused().length, 0);
        received.resolve(message.value.toString());
      } catch (error) {
        received.reject(error);
      }
    },
  });
  assert.equal(await received.promise, "event");
  process.stdout.write("Kafka publication and partition intake passed\n");
} finally {
  await Promise.all([admin.disconnect(), producer.disconnect(), consumer.disconnect()]);
}
