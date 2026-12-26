import assert from "node:assert/strict";
import pg from "pg";
import { Sequelize } from "sequelize";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import mongoose from "mongoose";
import { MongoClient } from "mongodb";
const [entry, p, m] = process.argv.slice(2);
const { ConcurrencyLimit, withPgClient, mongoOperation, SequelizeProtection, drizzleQuery } =
  await import(entry);
const limit = new ConcurrencyLimit(2);
const connectionString = `postgres://postgres:temporary@127.0.0.1:${  p  }/postgres`;
const pool = new pg.Pool({ connectionString });
const db = new Sequelize(connectionString, { logging: false });
const uri = `mongodb://127.0.0.1:${  m  }/lab`;
const client = new MongoClient(uri);
try {
  assert.equal((await withPgClient(limit, pool, (c) => c.query("select 1 as n"))).rows[0].n, 1);
  assert.deepEqual(
    await drizzleQuery(
      limit,
      "q",
      1,
      () => true,
      () =>
        drizzle(pool)
          .select({ n: sql.raw("3") })
          .from(sql.raw("(select 1) t")),
    ),
    [{ n: 3 }],
  );
  const guard = new SequelizeProtection(limit);
  await guard.query(() => db.query("create table lab (n int)"));
  await assert.rejects(
    guard.transaction(db, async (transaction) => {
      await db.query("insert into lab values(1)", { transaction });
      throw Error("cancel");
    }),
    /cancel/,
  );
  assert.deepEqual((await db.query("select * from lab"))[0], []);
  await client.connect();
  const col = client.db().collection("orders");
  await col.insertOne({ value: 4 });
  assert.equal((await mongoOperation(limit, 5000, (opts) => col.findOne({}, opts))).value, 4);
  await mongoose.connect(uri);
  const Order = mongoose.model("Order", new mongoose.Schema({ value: Number }));
  assert.equal(
    (await mongoOperation(limit, 5000, (opts) => Order.findOne({}).setOptions(opts).exec())).value,
    4,
  );
  assert.equal(limit.running, 0);
} finally {
  await Promise.all([db.close(), pool.end(), client.close(), mongoose.disconnect()]);
}
