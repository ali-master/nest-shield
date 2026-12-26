import { AsyncLocalStorage } from "node:async_hooks";
export interface DecisionScope {
  id: string;
  checks: { name: string; allowed: boolean; reason?: string }[];
}
export const decisionScope = new AsyncLocalStorage<DecisionScope>();
