import { expect, it } from "vite-plus/test";
import { envoyRateService } from "../../src/index.js";
it("cover envoy rate behavior", async () => {
  const service = envoyRateService(async (d, _, n) => d === "api" && n <= 1);
  const call = (hitsAddend: number) =>
    new Promise((resolve, reject) =>
      service.shouldRateLimit(
        {
          request: {
            domain: "api",
            descriptors: [{ entries: [{ key: "route", value: "/" }] }],
            hitsAddend,
          },
        },
        (e, r) => (e ? reject(e) : resolve(r)),
      ),
    );
  expect(await call(1)).toEqual({ overallCode: 1 });
  expect(await call(2)).toEqual({ overallCode: 2 });
});
