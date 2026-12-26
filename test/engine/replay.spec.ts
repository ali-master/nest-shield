import { createHmac, randomBytes } from "node:crypto";
import { it, expect, vi } from "vite-plus/test";
import { ReplayGuard } from "../../src/index.js";
it("validates the full envelope before recording each nonce, including future skew", () => {
  const key = randomBytes(32);
  const guard = new ReplayGuard(key, 100, 1);
  const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
  const signed = (nonce: string, timestamp = 1100) => {
    const body = Buffer.from("data");
    const scope = "POST /items";
    return {
      body,
      scope,
      timestamp,
      nonce,
      signature: createHmac("sha256", key)
        .update(`${JSON.stringify([scope, nonce, timestamp])}\n`)
        .update(body)
        .digest("hex"),
    };
  };
  try {
    const a = signed("a");
    expect(() => guard.verify({ ...a, body: Buffer.from("other") })).toThrow("signature");
    expect(() => guard.verify({ ...a, scope: "else" })).toThrow("signature");
    expect(() => guard.verify(signed("a", 1101))).toThrow("timestamp");
    guard.verify(a);
    clock.mockReturnValue(1200);
    expect(() => guard.verify(a)).toThrow("Replayed");
    expect(() => guard.verify(signed("b"))).toThrow("capacity");
    clock.mockReturnValue(1201);
    expect(() => guard.verify(a)).toThrow("timestamp");
    guard.verify(signed("b", 1201));
  } finally {
    clock.mockRestore();
  }
});
