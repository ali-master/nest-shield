import { expect, it } from "vite-plus/test";
import { dynamoState, Reservations } from "../../src/index.js";
import { DynamoDB } from "@aws-sdk/client-dynamodb";
it.skipIf(!process.env.SHIELD_TEST_DDB_URL)("race conditional writes", async () => {
  const db = new DynamoDB({
      endpoint: process.env.SHIELD_TEST_DDB_URL,
      region: "us-east-1",
      credentials: { accessKeyId: "local", secretAccessKey: "local" },
    }),
    TableName = `shield${crypto.randomUUID()}`;
  try {
    await db.createTable({
      TableName,
      BillingMode: "PAY_PER_REQUEST",
      AttributeDefinitions: [{ AttributeName: "id", AttributeType: "S" }],
      KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
    });
    const s = dynamoState(
      { get: (p) => db.getItem(p), put: (p) => db.putItem(p) },
      TableName,
      "test",
    );
    const calls = await Promise.allSettled(
      [1, 2].map(() =>
        new Reservations(s).reserve({ key: "k", limit: 1, windowMs: 60000 }, 1, 10000),
      ),
    );
    expect(calls.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  } finally {
    await db.deleteTable({ TableName });
    db.destroy();
  }
});
