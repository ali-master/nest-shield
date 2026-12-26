import type { PolicyChannel } from "./distribution.js";
import { identity } from "./window.js";
export async function publishReviewed(
  channel: PolicyChannel,
  version: number,
  generation: number,
  publisher: string,
) {
  const { repo } = channel;
  const { author } = await repo.read(version);
  const reviewer = await repo.store.update("review", [repo.key(version)], ([row]) => ({
    result: (row as { reviewer?: string } | undefined)?.reviewer,
  }));
  if (!reviewer || new Set([identity(author), identity(reviewer), identity(publisher)]).size !== 3)
    throw new Error("Independent publisher required");
  return channel.publish(version, generation);
}
