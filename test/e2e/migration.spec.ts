import { it, expect } from "vite-plus/test";
import { planMigration } from "../../src/tooling/migration.js";
it("converts literal millisecond rules and follows aliases without executing source", () => {
  const plan = planMigration(`import {Throttle as T} from "@nestjs/throttler";
@T({default:{ttl:60_000,limit:10}}) class A { @T({default:{ttl:1000,limit:2}}) run(){} }
throw Error("do not run")`);
  expect(plan.map((item) => item.replacement)).toEqual([
    "@RateLimit({ points: 10, duration: 60 })",
    "@RateLimit({ points: 2, duration: 1 })",
  ]);
  expect(plan[0].line).toBe(2);
});
it("flags unsafe conversions and ignores unrelated decorators", () => {
  const plan =
    planMigration(`import {SkipThrottle,Throttle,ThrottlerModule} from "@nestjs/throttler";
@SkipThrottle() class A {
@Throttle({default:{ttl:1500,limit:10}}) one(){}
@Throttle({custom:{ttl:1000,limit:10}}) two(){}
@Throttle({default:{ttl:1000,limit:fn()}}) three(){}
@Other() four(){}
}`);
  expect(plan).toHaveLength(5);
  expect(plan.every((row) => !row.replacement)).toBe(true);
});
