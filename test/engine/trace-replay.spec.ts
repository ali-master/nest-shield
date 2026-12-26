import { it, expect } from "vite-plus/test";
import { replayTraffic } from "../../src/index.js";
const policy = (limit: number) => ({
  rules: [{ id: "api", by: ["user"] as const, period: 100, limit }],
});
const row = { at: 0, subject: { user: 42 } };
const run = (input: unknown) => replayTraffic(policy(1), policy(2), input);
it("preserves timing without exposing subject tokens", () => {
  expect(run([row, row, { ...row, at: 100 }])).toEqual([
    { at: 0, current: true, candidate: true, changed: false },
    { at: 0, current: false, candidate: true, changed: true },
    { at: 100, current: true, candidate: true, changed: false },
  ]);
});
it("fails closed on extra fields, raw identifiers and reversed time", () => {
  for (const input of [
    [{ ...row, headers: {} }],
    [{ ...row, subject: { user: "name" } }],
    [{ ...row, at: 1 }, row],
  ])
    expect(() => run(input)).toThrow(Error);
});
