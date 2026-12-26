import type { PolicyRepository, StoredPolicy } from "./repository.js";
export interface PolicyPointer {
  version: number;
  generation: number;
  previous: number;
}
export class PolicyChannel {
  private applied = 0;
  constructor(readonly repo: PolicyRepository) {}
  current() {
    return this.repo.store.update<PolicyPointer>("active", [this.repo.name], ([raw]) => ({
      result: (raw as PolicyPointer | undefined) ?? { version: 0, generation: 0, previous: 0 },
    }));
  }
  async publish(version: number, expected: number) {
    await this.repo.read(version);
    return this.repo.store.update<PolicyPointer>("active", [this.repo.name], ([raw]) => {
      const current = raw as PolicyPointer | undefined;
      if ((current?.generation ?? 0) !== expected) throw new Error("Stale deployment");
      const result = { version, generation: expected + 1, previous: current?.version ?? 0 };
      return { result, writes: [{ value: result }] };
    });
  }
  async sync(apply: (revision: StoredPolicy) => void) {
    const pointer = await this.current();
    if (pointer.generation <= this.applied) return false;
    const revision = await this.repo.read(pointer.version);
    if (pointer.generation <= this.applied) return false;
    apply(revision);
    this.applied = pointer.generation;
    return true;
  }
}
