import { expect, it } from "vite-plus/test";
import { migrateThrottle } from "../../src/index.js";
it("cover codemod behavior", async () => {
  const input =
    'import {Throttle} from "@nestjs/throttler"; @Throttle({default:{ttl:1000,limit:2}}) class A {}';
  const out = migrateThrottle(input);
  expect(out.code).toContain("@ShieldRateLimit({ points: 2");
  expect(migrateThrottle(out.code).code).toBe(out.code);
  expect(migrateThrottle(input.replace("1000", "1500")).code).toBe(input.replace("1000", "1500"));
});
