import type { RedisState } from "../distributed/state.js";
import { positive, identity } from "./window.js";
import { validatePolicy } from "./policies.js";
import type { PolicyRevision } from "./policies.js";
export interface StoredPolicy extends PolicyRevision {
  author: string;
}
export class PolicyRepository {
  constructor(
    readonly store: RedisState,
    readonly name: string,
  ) {
    identity(name);
  }
  key(version: number) {
    return JSON.stringify([this.name, positive(version, "version")]);
  }
  async save(version: number, input: unknown, author: string) {
    const policy = validatePolicy(input);
    identity(author);
    return this.store.update<StoredPolicy>("revision", [this.key(version)], ([raw], at) => {
      if (raw) throw new Error("Revision exists");
      const result = { version, policy, at, author };
      return { result, writes: [{ value: result }] };
    });
  }
  async read(version: number) {
    return this.store.update<StoredPolicy>("revision", [this.key(version)], ([raw]) => {
      if (!raw) throw new Error("Revision missing");
      const item = raw as StoredPolicy;
      return { result: { ...item, policy: validatePolicy(item.policy) } };
    });
  }
}
