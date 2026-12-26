import { createHmac, timingSafeEqual } from "node:crypto";
import { BudgetExceeded, identity, positive } from "./window.js";

export interface SignedRequest {
  scope: string;
  timestamp: number;
  nonce: string;
  signature: string;
  body: Uint8Array;
}

export class ReplayGuard {
  private readonly seen = new Map<string, number>();
  private readonly key: Buffer;
  constructor(
    secret: Uint8Array,
    private readonly toleranceMs = 300000,
    private readonly capacity = 10000,
  ) {
    if (!(secret instanceof Uint8Array) || secret.length < 32)
      throw new TypeError("Expected at least 32 key bytes");
    this.key = Buffer.from(secret);
    positive(toleranceMs, "toleranceMs");
    positive(capacity, "capacity");
  }
  authenticate({ scope, timestamp, nonce, signature, body }: SignedRequest) {
    const now = Date.now();
    if (!Number.isSafeInteger(timestamp) || Math.abs(timestamp - now) > this.toleranceMs)
      throw new Error("Stale timestamp");
    const key = JSON.stringify([identity(scope), identity(nonce)]);
    const header = JSON.stringify([scope, nonce, timestamp]);
    const tag = createHmac("sha256", this.key).update(`${header}\n`).update(body).digest();
    if (
      typeof signature !== "string" ||
      !/^[a-fA-F0-9]{64}$/.test(signature) ||
      !timingSafeEqual(tag, Buffer.from(signature, "hex"))
    )
      throw new Error("Invalid signature");
    return key;
  }
  verify(request: SignedRequest) {
    const key = this.authenticate(request);
    const { timestamp } = request;
    const now = Date.now();
    for (const [id, expires] of this.seen) if (expires < now) this.seen.delete(id);
    if (this.seen.has(key)) throw new Error("Replayed nonce");
    if (this.seen.size >= this.capacity) throw new BudgetExceeded("nonce capacity");
    this.seen.set(key, timestamp + this.toleranceMs);
  }
}
