import type { AIAccount, AIBudget, TokenUsage } from "./ai.js";
import { positive } from "./window.js";

interface ProviderUsage {
  inputTokens: { total: number | undefined };
  outputTokens: { total: number | undefined };
}

/** Structural middleware keeps the SDK and its providers in the host application. */
export function shieldAiMiddleware(budget: AIBudget, account: AIAccount, estimate: TokenUsage) {
  const maximum = positive(estimate.output, "output");
  const input = estimate.input;
  const reserve = (params: { maxOutputTokens?: number }) => {
    const output = params.maxOutputTokens ?? maximum;
    const settle = budget.reserve(account, { input, output });
    return (usage: ProviderUsage) =>
      settle({
        input: usage.inputTokens.total ?? input,
        output: usage.outputTokens.total ?? output,
      });
  };
  return {
    specificationVersion: "v4",
    async transformParams<T extends { maxOutputTokens?: number }>({ params }: { params: T }) {
      return {
        ...params,
        maxOutputTokens: Math.min(
          maximum,
          positive(params.maxOutputTokens ?? maximum, "maxOutputTokens"),
        ),
      };
    },
    async wrapGenerate<T extends { usage: ProviderUsage }>({
      params,
      doGenerate,
    }: {
      params: { maxOutputTokens?: number };
      doGenerate: () => PromiseLike<T>;
    }) {
      const settle = reserve(params);
      const result = await doGenerate();
      settle(result.usage);
      return result;
    },
    async wrapStream<T extends { type: string }>({
      params,
      doStream,
    }: {
      params: { maxOutputTokens?: number };
      doStream: () => PromiseLike<{ stream: ReadableStream<T> }>;
    }) {
      const settle = reserve(params);
      const result = await doStream();
      const stream = result.stream.pipeThrough(
        new TransformStream<T, T>({
          transform(part, controller) {
            if (part.type === "finish" && "usage" in part) settle(part.usage as ProviderUsage);
            controller.enqueue(part);
          },
        }),
      );
      return { ...result, stream };
    },
  };
}
