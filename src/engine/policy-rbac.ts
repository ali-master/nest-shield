import type { PolicyChannel } from "./distribution.js";
import { ReviewedDeployment } from "./approvals.js";
import { identity } from "./window.js";
export type PolicyGrant = "read" | "edit" | "approve" | "publish";
export class PolicyAccess {
  constructor(
    private readonly channel: PolicyChannel,
    private readonly grants: ReadonlyMap<string, readonly PolicyGrant[]>,
  ) {}
  as(actor: string, roles: readonly string[]) {
    identity(actor);
    const check = (action: PolicyGrant) => {
      if (!roles.some((role) => this.grants.get(role)?.includes(action)))
        throw new Error("Permission denied");
    };
    const review = new ReviewedDeployment(this.channel);
    return {
      read: (v: number) => {
        check("read");
        return this.channel.repo.read(v);
      },
      save: (v: number, input: unknown) => {
        check("edit");
        return this.channel.repo.save(v, input, actor);
      },
      approve: (v: number) => {
        check("approve");
        return review.approve(v, actor);
      },
      publish: (v: number, generation: number) => {
        check("publish");
        return review.publish(v, generation);
      },
    };
  }
}
