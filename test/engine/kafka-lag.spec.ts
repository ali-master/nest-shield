import { expect, it } from "vite-plus/test";
import { kafkaIntake } from "../../src/index.js";
it("pause saturation and resume with bounded batches", async () => {
  const calls: string[] = [];
  const c = {
    pause() {
      calls.push("pause");
    },
    resume() {
      calls.push("resume");
    },
  };
  const run = (free: number) =>
    kafkaIntake(c, "q", 0, "9007199254740995", "9007199254740993", free, 10);
  expect(run(0)).toBe(0);
  expect(run(8)).toBe(2);
  expect(run(1)).toBe(1);
  expect(calls).toEqual(["pause", "resume", "resume"]);
});
