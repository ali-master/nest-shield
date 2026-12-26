import { expect, it } from "vite-plus/test";
import {
  admitWithStorage,
  WindowBudget,
  StorageUnavailable,
  BudgetExceeded,
} from "../../src/index.js";
it("fails closed, permits opt-in bypass and caps emergency usage", async () => {
  const offline = async () => {
    throw new StorageUnavailable("offline");
  };
  await expect(admitWithStorage({ mode: "closed" }, "u", offline)).rejects.toThrow("offline");
  expect((await admitWithStorage({ mode: "open" }, "u", offline)).source).toBe("open");
  const budget = new WindowBudget({ limit: 1, windowMs: 60000 }, "reserve");
  const check = () => admitWithStorage({ mode: "emergency", budget }, "u", offline);
  expect((await check()).source).toBe("emergency");
  await expect(check()).rejects.toBeInstanceOf(BudgetExceeded);
  await expect(
    admitWithStorage({ mode: "open" }, "u", async () => {
      throw new BudgetExceeded("quota");
    }),
  ).rejects.toBeInstanceOf(BudgetExceeded);
});
