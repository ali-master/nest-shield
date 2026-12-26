import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { BudgetExceeded, identity, positive, WindowBudget } from "../engine/window.js";
import type { WindowLimit } from "../engine/window.js";

interface Selection {
  kind: string;
  name?: { value: string };
  selectionSet?: { selections: readonly Selection[] };
}

export interface ShieldResolveInfo {
  operation: Selection;
  fragments: Readonly<Record<string, Selection>>;
  fieldName: string;
  parentType: { name: string };
}

export interface GraphQLProtectionOptions {
  maxDepth: number;
  maxComplexity: number;
  resolver: WindowLimit;
  weights?: Readonly<Record<string, number>>;
}

/** Count every selected field, including aliases and every expansion of a fragment. */
export class GraphQLProtection implements CanActivate {
  private readonly budget: WindowBudget;
  private readonly weights = new Map<string, number>();
  private readonly inspected = new WeakMap<object, WeakSet<object>>();
  private readonly depth: number;
  private readonly complexity: number;
  constructor(
    options: GraphQLProtectionOptions,
    private readonly identify: (context: unknown) => string,
  ) {
    this.depth = positive(options.maxDepth, "maxDepth");
    this.complexity = positive(options.maxComplexity, "maxComplexity");
    this.budget = new WindowBudget(options.resolver, "resolver");
    for (const [name, cost] of Object.entries(options.weights ?? {}))
      this.weights.set(name, positive(cost, "weight"));
  }

  check(info: ShieldResolveInfo, context: unknown) {
    const key = identity(this.identify(context));
    if (!this.inspected.get(info.operation)?.has(info.fragments)) {
      this.inspect(info);
      const seen = this.inspected.get(info.operation) ?? new WeakSet<object>();
      seen.add(info.fragments);
      this.inspected.set(info.operation, seen);
    }
    this.budget.consume(JSON.stringify([key, info.parentType.name, info.fieldName]));
    return true;
  }

  canActivate(host: ExecutionContext) {
    if (host.getType<string>() !== "graphql") return true;
    return this.check(host.getArgByIndex<ShieldResolveInfo>(3), host.getArgByIndex(2));
  }

  private inspect(info: ShieldResolveInfo) {
    const pending = [{ node: info.operation, depth: 0 }];
    let cost = 0;
    let visits = 0;
    while (pending.length) {
      const { node, depth } = pending.pop()!;
      for (const child of node.selectionSet?.selections ?? []) {
        // Bound fragment-only expansion as well as field cost, even for unvalidated ASTs.
        if (++visits > this.complexity * 4 + 100) throw new BudgetExceeded("fragment expansion");
        const name = child.name?.value ?? "";
        if (child.kind === "Field") {
          if (depth + 1 > this.depth) throw new BudgetExceeded("depth");
          cost += this.weights.get(name) ?? 1;
          if (cost > this.complexity) throw new BudgetExceeded("complexity");
          if (child.selectionSet) pending.push({ node: child, depth: depth + 1 });
        } else {
          const fragment = child.kind === "FragmentSpread" ? info.fragments[name] : child;
          if (!fragment?.selectionSet) throw new TypeError("Invalid GraphQL fragment");
          pending.push({ node: fragment, depth });
        }
      }
    }
  }
}
