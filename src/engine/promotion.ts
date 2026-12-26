import type { PolicyChannel } from "./distribution.js";
import { identity, positive } from "./window.js";
export class EnvironmentPipeline {
  private readonly stages: readonly PolicyChannel[];
  constructor(channels: readonly PolicyChannel[]) {
    if (channels.length < 2 || new Set(channels.map((c) => c.repo.name)).size !== channels.length)
      throw new RangeError("Distinct environments required");
    this.stages = [...channels];
  }
  async promote(
    from: string,
    to: string,
    expectedGeneration: number,
    version: number,
    actor: string,
  ) {
    const index = this.stages.findIndex((c) => c.repo.name === identity(from));
    const source = this.stages[index],
      target = this.stages[index + 1];
    if (!source || target?.repo.name !== identity(to)) throw new Error("Invalid promotion path");
    const current = await source.current();
    if (current.generation !== positive(expectedGeneration, "generation"))
      throw new Error("Stale source");
    const original = await source.repo.read(current.version);
    const draft = await target.repo.save(version, original.policy, identity(actor));
    return {
      from,
      to,
      sourceVersion: original.version,
      sourceGeneration: current.generation,
      draft,
    };
  }
}
