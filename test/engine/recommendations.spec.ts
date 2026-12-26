import { expect, it } from "vite-plus/test";
import { recommendLimit } from "../../src/index.js";
it("defer cold starts and clamp suggestions", async () => {
  const b = { mean: 10, deviation: 2, samples: 30 };
  expect(recommendLimit(b, 1, 100)?.limit).toBe(14);
  expect(recommendLimit(b, 1, 12)).toMatchObject({ limit: 12, constrained: true });
  expect(recommendLimit(b, 1, 12, 31)).toBeUndefined();
  expect(() => recommendLimit(b, 5, 4)).toThrow("baseline");
});
