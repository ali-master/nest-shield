import { expect, it } from "vite-plus/test";
import { meterUsage, subscriptionChange } from "../../src/index.js";
it("cover stripe meter behavior", async () => {
  expect(
    await meterUsage(
      { billing: { meterEvents: { create: async (p) => p } } },
      "tokens",
      "cus",
      "evt",
      4,
    ),
  ).toMatchObject({ identifier: "evt", payload: { value: "4", stripe_customer_id: "cus" } });
  expect(
    subscriptionChange({
      type: "customer.subscription.deleted",
      id: "e",
      data: { object: { status: "active", id: "s", customer: "c" } },
    })?.active,
  ).toBe(false);
});
