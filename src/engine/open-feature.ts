import type { ProtectionStage } from "./protection-pipeline.js";
import { identity } from "./window.js";
export function flaggedStage<C>(
  client: {
    getBooleanValue(
      key: string,
      fallback: boolean,
      context: { targetingKey: string },
    ): Promise<boolean>;
  },
  key: string,
  subject: (c: C) => string,
  stage: ProtectionStage<C>,
): ProtectionStage<C> {
  return async (ctx, next) => {
    const enabled = await client
      .getBooleanValue(identity(key), true, { targetingKey: identity(subject(ctx)) })
      .catch(() => true);
    return enabled === false ? next() : stage(ctx, next);
  };
}
