import { it, expect } from "vite-plus/test";
import { trafficHeatmap } from "../../src/index.js";
it("compares routes with shared shading and half-open buckets", () => {
  const html = trafficHeatmap(
    [
      { route: "<img>", at: 0 },
      { route: "a", at: 10 },
      { route: "a", at: 12 },
      { route: "b", at: 20 },
    ],
    20,
    10,
    2,
  );
  expect(html).toContain("&lt;img&gt;");
  expect(html).not.toContain("<img>");
  expect(html).toContain('65%)">2');
  expect(html).toContain('100%)">0');
  expect(html).not.toContain(">b<");
  expect(() => trafficHeatmap([], 0, 0)).toThrow(RangeError);
});
