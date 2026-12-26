import { expect, it } from "vite-plus/test";
import { socketMessage, TokenBucket } from "../../src/index.js";
it("cover socket schema behavior", async () => {
  const r = new Map([
    [
      "e",
      {
        maxBytes: 4,
        schema: {
          parse: (v: unknown) => {
            if (typeof v !== "number") throw new Error("schema");
            return v;
          },
        },
        limiter: new TokenBucket(2, 1, 60000),
      },
    ],
  ]);
  expect(await socketMessage("e", "u", "2", r)).toBe(2);
  await expect(socketMessage("e", "u", "{}", r)).rejects.toThrow("schema");
  expect(() => socketMessage("e", "u", "3", r)).toThrow("Budget");
  expect(() => socketMessage("e", "u", "12345", r)).toThrow("size");
});
