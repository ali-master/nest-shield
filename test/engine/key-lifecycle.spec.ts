import { expect, it } from "vite-plus/test";
import { authorizeKey } from "../../src/index.js";
it("deny revoked expired and retired credentials", async () => {
  const status = { subject: "user", expiresAt: 100 };
  const seen: string[] = [];
  expect(
    await authorizeKey(
      "key",
      async () => ({ ...status, replacedAt: 60 }),
      async (id) => {
        seen.push(id);
      },
      () => 50,
    ),
  ).toBe("user");
  expect(seen).toEqual(["user"]);
  for (const item of [
    null,
    { ...status, revoked: true },
    { ...status, replacedAt: 50 },
    { ...status, expiresAt: 50 },
  ])
    await expect(
      authorizeKey(
        "key",
        async () => item,
        undefined,
        () => 50,
      ),
    ).rejects.toThrow("Inactive");
});
