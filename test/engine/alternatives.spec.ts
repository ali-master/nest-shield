import { expect, it } from "vite-plus/test";
import { fallbackChain } from "../../src/index.js";
it("stop on fatal errors and cancellation", async () => {
  const fail = async () => {
    throw Error("fatal");
  };
  const steps = [fail, async () => 42];
  expect(await fallbackChain(steps, () => true)).toBe(42);
  await expect(fallbackChain(steps, () => false)).rejects.toThrow("fatal");
  await expect(fallbackChain([fail], () => true)).rejects.toBeInstanceOf(AggregateError);
  await expect(fallbackChain(steps, () => true, AbortSignal.abort())).rejects.toMatchObject({
    name: "AbortError",
  });
});
