import type { AIAccount, TokenUsage, ModelPolicies } from "./ai.js";
import { identity } from "./window.js";
export type ModelProvider = (
  prompt: string,
  maxOutput: number,
) => Promise<{ text: string; usage: TokenUsage }>;
export class AIGateway {
  constructor(
    private readonly providers: ReadonlyMap<string, ModelProvider>,
    private readonly policies: ModelPolicies,
    private readonly filter: (prompt: string) => string = (s) => s,
  ) {}
  async generate(account: AIAccount, model: string, prompt: string, estimate: TokenUsage) {
    const call = this.providers.get(identity(model));
    if (!call) throw new Error("Unknown model");
    const input = this.filter(prompt);
    const settle = this.policies.forModel(model).reserve(account, estimate);
    const response = await call(input, estimate.output);
    settle(response.usage);
    return response.text;
  }
}
