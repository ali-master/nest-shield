import { generateText, streamText, wrapLanguageModel, simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { expect, it } from "vite-plus/test";
import { TokenBudget, shieldAiMiddleware } from "../../src/index.js";
const account = { user: "a", tenant: "t" };
const usage = {
  inputTokens: { total: 3, noCache: 3, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};
const finishReason = { unified: "stop" as const, raw: undefined };
it("enforces the cap and reconciles usage from real AI SDK generation and streams", async () => {
  const budget = new TokenBudget({ limit: 14, windowMs: 60000 });
  const base = new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: "ok" }],
      warnings: [],
      usage,
      finishReason,
    }),
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: "text-start", id: "a" },
          { type: "text-delta", id: "a", delta: "yes" },
          { type: "text-end", id: "a" },
          { type: "finish", usage, finishReason },
        ],
      }),
    }),
  });
  const model = wrapLanguageModel({
    model: base,
    middleware: shieldAiMiddleware(budget, account, { input: 4, output: 6 }),
  });
  const result = await generateText({ model, prompt: "test", maxOutputTokens: 20 });
  expect(result.text).toBe("ok");
  expect(base.doGenerateCalls[0].maxOutputTokens).toBe(6);
  expect(await streamText({ model, prompt: "test", maxOutputTokens: 4 }).text).toBe("yes");
  expect(base.doStreamCalls[0].maxOutputTokens).toBe(4);
  expect(budget.usage(account)).toEqual({ input: 6, output: 2 });
  await expect(generateText({ model, prompt: "test", maxRetries: 0 })).rejects.toThrow("tokens");
  expect(base.doGenerateCalls).toHaveLength(1);
});
it("keeps reservations for provider outcomes with unknown usage", async () => {
  const budget = new TokenBudget({ limit: 10, windowMs: 60000 });
  const middleware = shieldAiMiddleware(budget, account, { input: 2, output: 3 });
  await expect(
    middleware.wrapGenerate({
      params: {},
      doGenerate: async () => {
        throw new Error("offline");
      },
    }),
  ).rejects.toThrow("offline");
  expect(budget.usage(account)).toEqual({ input: 2, output: 3 });
});
