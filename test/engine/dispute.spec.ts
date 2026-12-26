import { expect, it } from "vite-plus/test";
import { replayCharge } from "../../src/index.js";
it("cover dispute behavior", async () => {
  expect(
    replayCharge(
      { revision: "v1", mode: "tiered", bands: [{ through: 10, price: 5 }], included: 1 },
      3,
      12,
    ),
  ).toEqual({ revision: "v1", billable: 2, expected: 10, difference: 2 });
  expect(() =>
    replayCharge({ revision: "v1", mode: "volume", bands: [], included: 0 }, 1, 2),
  ).toThrow("Unpriced");
});
