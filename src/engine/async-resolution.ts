import { validatePolicy } from "./policies.js";
import type { QuotaSubject } from "./quotas.js";
export class AsyncPolicies {
  constructor(private readonly load: (subject: Readonly<QuotaSubject>) => Promise<unknown>) {}
  async resolve(subject: QuotaSubject) {
    return { source: "current" as const, policy: validatePolicy(await this.load({ ...subject })) };
  }
}
