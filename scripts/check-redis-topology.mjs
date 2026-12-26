import { Redis } from "ioredis";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { redisTopology } from "../dist/topology.js";
import { RedisState } from "../dist/distributed/state.js";
import { DistributedQuotaLedger } from "../dist/engine/shared-quota.js";
const host = "127.0.0.1";
const monitor = new Redis(26379, host);
const cluster = redisTopology({ mode: "cluster", nodes: [{ host, port: 7000 }] });
const sentinel = redisTopology({
  mode: "sentinel",
  name: "shield",
  sentinels: [{ host, port: 26379 }],
});
async function check(client, promote) {
  await client.connect();
  const ledger = new DistributedQuotaLedger(new RedisState(client, "orders"));
  const charge = () =>
    ledger.consume({ tenant: "acme", user: "a" }, [
      { id: "tenant", by: ["tenant"], limit: 2, period: 120000 },
      { id: "user", by: ["user"], limit: 2, period: 120000 },
    ]);
  assert.equal((await charge())[0].used, 1);
  await delay(400);
  await promote();
  await delay(5000);
  assert.equal((await charge())[1].used, 2);
  await assert.rejects(charge(), /Budget exceeded/);
}
try {
  await check(sentinel, async () => {
    await monitor.sentinel("failover", "shield");
    for (let i = 0; i < 80; i++) {
      if ((await monitor.sentinel("get-master-addr-by-name", "shield"))[1] === "6380") return;
      await delay(200);
    }
    throw Error("Sentinel promotion timed out");
  });
  await check(cluster, async () => {
    const nodes = cluster.nodes("slave");
    assert.equal(nodes.length, 3);
    for (const node of nodes) {
      await node.cluster("FAILOVER");
      await delay(2500);
      assert.equal((await node.role())[0], "master");
    }
  });
} finally {
  for (const client of [cluster, sentinel, monitor]) client.disconnect();
}
