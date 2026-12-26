import { expect, it } from "vite-plus/test";
import { promptPrivacy } from "../../src/index.js";
it("remove configured secrets and common identifiers", async () => {
  const clean = promptPrivacy(["pass", "password"]);
  expect(clean("a@b.io Bearer ab.12 password 1234 5678 9012 3456")).toBe(
    "[email] [credential] [secret] [number]",
  );
  expect(() => promptPrivacy([""])).toThrow("Empty");
});
