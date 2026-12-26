import { it, expect } from "vite-plus/test";
import { schedulePolicy } from "../../src/index.js";
const policy = (limit: number) => ({
  rules: [{ id: "calls", by: ["user"] as const, period: 1000, limit }],
});
it("anchors overnight windows to the start weekday using first-match precedence", () => {
  const night = { days: [0], start: "22:00", end: "02:00", policy: policy(2) };
  const select = schedulePolicy(policy(1), [night, { ...night, policy: policy(9) }]);
  expect(select(new Date("2026-12-27T22:00Z"))).toEqual(policy(2));
  expect(select(new Date("2026-12-28T01:59Z"))).toEqual(policy(2));
  expect(select(new Date("2026-12-28T02:00Z"))).toEqual(policy(1));
  expect(() => schedulePolicy(policy(1), [{ ...night, end: "25:00" }])).toThrow("HH:mm");
});
