import type { PolicyChannel } from "./distribution.js";
import { ReviewedDeployment } from "./approvals.js";
import { positive } from "./window.js";
export class DeploymentSchedule {
  constructor(private readonly channel: PolicyChannel) {}
  async schedule(version: number, at: number) {
    positive(at, "at");
    await this.channel.repo.read(version);
    const { generation } = await this.channel.current();
    const { repo } = this.channel;
    return repo.store.update("schedule", [repo.name], () => ({
      result: generation,
      writes: [{ value: { generation, version, at } }],
    }));
  }
  async tick() {
    const { repo } = this.channel;
    const due = await repo.store.update("schedule", [repo.name], ([raw], now) => {
      const entry = raw as { at: number; version: number; generation: number } | undefined;
      return { result: entry && entry.at <= now ? entry : undefined };
    });
    if (!due || (await this.channel.current()).generation !== due.generation) return false;
    await new ReviewedDeployment(this.channel).publish(due.version, due.generation);
    return true;
  }
}
