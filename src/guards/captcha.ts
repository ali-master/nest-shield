import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { ForbiddenException, ServiceUnavailableException } from "@nestjs/common";
import type { RiskPolicy } from "../engine/risk.js";
import { withTimeout } from "../engine/timeout.policy.js";

export interface ChallengeOptions {
  policy: RiskPolicy;
  read: (context: ExecutionContext) => {
    signals: readonly { risk: number; weight: number }[];
    token?: string;
  };
  verify: (token: string, context: ExecutionContext, signal: AbortSignal) => Promise<boolean>;
  timeoutMs?: number;
}

export class AdaptiveCaptchaGuard implements CanActivate {
  constructor(private readonly options: ChallengeOptions) {}
  async canActivate(ctx: ExecutionContext) {
    const { signals, token } = this.options.read(ctx);
    const { action } = this.options.policy.assess(signals);
    if (action === "allow") return true;
    if (action === "block") throw new ForbiddenException("Request blocked");
    if (token && typeof token === "string" && token.length <= 8192) {
      try {
        if (
          (await withTimeout(this.options.timeoutMs ?? 3000, (signal) =>
            this.options.verify(token, ctx, signal),
          )) === true
        )
          return true;
      } catch {
        throw new ServiceUnavailableException("Challenge verification unavailable");
      }
    }
    throw new ForbiddenException({ code: "CAPTCHA_REQUIRED", message: "Complete the challenge" });
  }
}
