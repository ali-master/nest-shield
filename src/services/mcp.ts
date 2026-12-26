import { BulkheadPolicy } from "./bulkhead.policy.js";
import type { BulkheadOptions } from "./bulkhead.policy.js";
import { QuotaLedger } from "../engine/quotas.js";
import type { QuotaSubject } from "../engine/quotas.js";
import { validatePolicy } from "../engine/policies.js";
import type { PolicyDocument } from "../engine/policies.js";
import { BudgetExceeded, identity } from "../engine/window.js";

export class McpToolProtection {
  private readonly tools = new Map<string, { pool: BulkheadPolicy; policy: PolicyDocument }>();
  constructor(
    config: Record<string, BulkheadOptions & PolicyDocument>,
    private readonly ledger = new QuotaLedger(),
  ) {
    for (const [name, settings] of Object.entries(config)) {
      this.tools.set(identity(name), {
        pool: new BulkheadPolicy(settings),
        policy: validatePolicy({ rules: settings.rules }),
      });
    }
  }
  async execute<T>(
    name: string,
    subject: QuotaSubject,
    handler: () => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    const tool = this.tools.get(identity(name));
    if (!tool) throw new BudgetExceeded("unapproved tool");
    const principal = { ...subject, operation: name };
    return tool.pool.execute(async () => {
      signal?.throwIfAborted();
      this.ledger.consume(principal, tool.policy.rules);
      return handler();
    }, signal);
  }
}
