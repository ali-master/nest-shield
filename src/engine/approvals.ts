import { identity } from "./window.js";
import type { PolicyChannel } from "./distribution.js";
export class ReviewedDeployment {
  constructor(private readonly channel: PolicyChannel) {}
  async approve(version: number, reviewer: string) {
    const { repo } = this.channel;
    const { author } = await repo.read(version);
    if (author === identity(reviewer)) throw new Error("Independent approval required");
    await repo.store.update("review", [repo.key(version)], ([raw], at) => {
      if (raw) throw new Error("Already approved");
      return { result: true, writes: [{ value: { reviewer, at } }] };
    });
  }
  async publish(version: number, expected: number) {
    const { repo } = this.channel;
    const approved = await repo.store.update("review", [repo.key(version)], ([raw]) => ({
      result: Boolean(raw),
    }));
    if (!approved) throw new Error("Missing approval");
    return this.channel.publish(version, expected);
  }
}
