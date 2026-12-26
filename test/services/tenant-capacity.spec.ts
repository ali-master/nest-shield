import { expect, it } from "vite-plus/test";
import { TenantCapacity } from "../../src/index.js";

it("reserves slots and counter capacity even when another tenant is full", async () => {
  const slot = { maxConcurrent: 1, maxKeys: 1 };
  const tenants = new TenantCapacity({ a: slot, b: slot });
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  const charge = (tenant: string, user: string, hold = false) =>
    tenants.execute(tenant, async (ledger) => {
      const [row] = ledger.consume({ tenant, user }, [
        { id: "calls", by: ["user"], period: 10000, limit: 1 },
      ]);
      if (hold) await wait;
      return row.used;
    });
  const active = charge("a", "x", true);
  try {
    await expect(charge("a", "y")).rejects.toThrow("full");
    await expect(charge("b", "x")).resolves.toBe(1);
    await expect(charge("constructor", "z")).rejects.toThrow("unknown tenant");
  } finally {
    release();
    await active;
  }
  await expect(charge("a", "y")).rejects.toThrow("capacity");
});
