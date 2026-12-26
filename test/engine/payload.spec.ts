import { it, expect } from "vite-plus/test";
import { PayloadLimit } from "../../src/index.js";
it("limits actual bytes before parsing, closes oversized streams and counts container levels", async () => {
  const limit = new PayloadLimit(12, 2);
  expect(limit.parse('{"a":[1]}')).toEqual({ a: [1] });
  expect(() => limit.parse("[[{}]]")).toThrow("depth");
  expect(() => limit.parse('"😀😀😀"')).toThrow("bytes");
  expect(() => limit.parse(Uint8Array.of(255))).toThrow(TypeError);
  let closed = false;
  async function* chunks() {
    try {
      yield "123456";
      yield "1234567";
    } finally {
      closed = true;
    }
  }
  await expect(limit.read(chunks())).rejects.toThrow("bytes");
  expect(closed).toBe(true);
});
