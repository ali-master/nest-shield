import { expect, vi, it } from "vite-plus/test";
import { IpReputation } from "../../src/index.js";
it("shares mapped IPv4 addresses and decays risk over time", () => {
  const time = vi.spyOn(Date, "now").mockReturnValue(10);
  try {
    const score = new IpReputation(100);
    score.record("127.0.0.1", "failure");
    expect(score.record("::ffff:127.0.0.1", "violation")).toBe(40);
    expect(score.risk("::1")).toBe(0);
    time.mockReturnValue(110);
    expect(score.record("127.0.0.1", "success")).toBe(15);
    expect(() => score.risk("not-an-address")).toThrow("IP");
    time.mockReturnValue(1110);
    expect(score.risk("127.0.0.1")).toBe(0);
  } finally {
    time.mockRestore();
  }
});
