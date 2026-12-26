import { expect, it } from "vite-plus/test";
import { approvedTool } from "../../src/index.js";
it("cover human approval behavior", async () => {
  const r = { actor: "a", tool: "write", callId: "x", input: 2 };
  const review = async () => ({ reviewer: "a", approved: true, expires: Date.now() + 10000 });
  await expect(approvedTool(r, review, async () => 1)).rejects.toThrow("Approval");
  expect(
    await approvedTool(
      r,
      async () => ({ ...(await review()), reviewer: "b" }),
      async (x) => x,
    ),
  ).toBe(2);
});
