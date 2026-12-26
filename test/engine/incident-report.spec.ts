import { expect, it } from "vite-plus/test";
import { incidentReport } from "../../src/index.js";
it("cover incident report behavior", async () => {
  expect(incidentReport([]).requests).toBe(0);
  expect(
    incidentReport([
      {
        at: 1,
        type: "decision",
        record: { at: 1, id: "x", service: "s", policy: "v", allowed: false },
      },
    ]),
  ).toMatchObject({ denied: 1, affectedServices: ["s"] });
});
