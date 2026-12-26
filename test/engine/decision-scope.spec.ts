import { expect, it } from "vite-plus/test";
import { decisionScope } from "../../src/index.js";
it("cover decision scope behavior", async () => {
  await Promise.all(
    ["a", "b"].map((id) =>
      decisionScope.run({ id, checks: [] }, async () => {
        await Promise.resolve();
        decisionScope.getStore()!.checks.push({ name: id, allowed: true });
        expect(decisionScope.getStore()?.id).toBe(id);
      }),
    ),
  );
  expect(decisionScope.getStore()).toBeUndefined();
});
