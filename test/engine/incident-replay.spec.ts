import { expect, it } from "vite-plus/test";
import { replayIncident } from "../../src/index.js";
it("cover incident replay behavior", async () => {
  const record = { id: "x", service: "s", policy: "a", allowed: false, at: 3 };
  expect(
    replayIncident([
      { at: 3, type: "decision", record },
      { at: 1, type: "health", name: "db", up: false },
      { at: 2, type: "policy", revision: "v" },
    ]),
  ).toEqual([{ revision: "v", down: ["db"], decision: record }]);
});
