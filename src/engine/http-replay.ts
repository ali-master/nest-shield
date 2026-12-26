import type { DistributedIdempotency } from "./shared-idempotency.js";
export interface ReplayResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}
export function replayHttp(
  cache: DistributedIdempotency<ReplayResponse>,
  scope: string,
  key: string,
  fingerprint: string,
  work: () => Promise<ReplayResponse>,
  allowed = ["content-type", "location", "etag"],
) {
  return cache.execute(scope, key, fingerprint, async () => {
    const { status, headers, body } = await work();
    if (!Number.isInteger(status) || status < 200 || status > 599)
      throw new RangeError("Invalid status");
    const kept = Object.entries(headers).filter(([k]) => allowed.includes(k.toLowerCase()));
    if (kept.some(([k, v]) => /[\r\n]/.test(k + v))) throw new Error("Invalid header");
    return { status, headers: Object.fromEntries(kept), body };
  });
}
