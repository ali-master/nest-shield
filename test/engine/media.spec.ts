import { expect, it } from "vite-plus/test";
import { enforceMediaType, jsonPayload } from "../../src/index.js";
it("reject ambiguous types and incompatible bytes", async () => {
  const types = { "application/json": jsonPayload };
  const data = Buffer.from("{}");
  expect(enforceMediaType("Application/JSON; charset=utf-8", data, types)).toBe("application/json");
  for (const h of [undefined, "text/plain", "application/json; x=a,text/plain"])
    expect(() => enforceMediaType(h, data, types)).toThrow("Unsupported payload");
  expect(() => enforceMediaType("application/json", Buffer.from("<html>"), types)).toThrow(
    "Unsupported payload",
  );
});
