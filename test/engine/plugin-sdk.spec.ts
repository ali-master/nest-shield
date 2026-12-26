import { expect, it } from "vite-plus/test";
import { PluginRegistry } from "../../src/index.js";
it("reject duplicates and dispose registered plugins", async () => {
  const r = new PluginRegistry();
  let closed = false;
  const p = {
    apiVersion: 1 as const,
    name: "local",
    kind: "detector" as const,
    implementation: { score: (n: number) => n / 10 },
    dispose: async () => {
      closed = true;
    },
  };
  r.register(p);
  expect(r.resolve("detector", "local").score(2)).toBe(0.2);
  expect(() => r.register(p)).toThrow("Duplicate");
  expect(() => r.resolve("adapter", "local")).toThrow("Unknown");
  expect(await r.unregister("local")).toBe(true);
  expect(closed).toBe(true);
  expect(await r.unregister("local")).toBe(false);
});
