import { DistributedConcurrency } from "./shared-pool.js";
import type { RedisState } from "../distributed/state.js";
import { identity } from "./window.js";
export class WorkflowSlots {
  private pools: Record<"agent" | "tool", DistributedConcurrency>;
  constructor(state: RedisState, agents: number, tools: number) {
    this.pools = {
      agent: new DistributedConcurrency(state, agents),
      tool: new DistributedConcurrency(state, tools),
    };
  }
  run<T>(workflow: string, kind: "agent" | "tool", work: (signal: AbortSignal) => Promise<T>) {
    return this.pools[kind].run(JSON.stringify(["workflow", identity(workflow), kind]), work);
  }
}
