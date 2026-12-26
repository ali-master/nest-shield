import { randomUUID } from "node:crypto";
import type { ShieldDatabase } from "./journal.js";
import { positive } from "./window.js";
export interface DeliveryOptions {
  maxAttempts?: number;
  timeoutMs?: number;
  backoffMs?: number;
  send?: typeof fetch;
  headers?: (body: string) => Record<string, string>;
}
export class DeliveryWorker {
  private readonly url: string;
  private readonly max: number;
  private readonly timeout: number;
  private readonly delay: number;
  constructor(
    private readonly db: ShieldDatabase,
    url: string,
    private readonly options: DeliveryOptions = {},
  ) {
    const target = new URL(url);
    if (
      target.username ||
      target.password ||
      !(
        target.protocol === "https:" ||
        (target.protocol === "http:" && target.hostname === "127.0.0.1")
      )
    )
      throw new TypeError("Expected HTTPS endpoint");
    this.url = target.href;
    this.max = positive(options.maxAttempts ?? 5, "maxAttempts");
    this.timeout = positive(options.timeoutMs ?? 3000, "timeoutMs");
    this.delay = positive(options.backoffMs ?? 1000, "backoffMs");
    if (this.timeout > 2147483647) throw new RangeError("Invalid timeout");
  }
  async deliverOne() {
    const owner = randomUUID();
    const now = Date.now();
    const row = this.db
      .prepare(
        "UPDATE shield_outbox SET owner=?,due=?,attempts=attempts+1 WHERE id=(SELECT id FROM shield_outbox WHERE state='pending' AND due<=? ORDER BY due,id LIMIT 1) RETURNING id,payload,attempts",
      )
      .get(owner, now + this.timeout + 1000, now);
    if (!row) return "idle";
    const body = String(row.payload);
    const attempts = Number(row.attempts);
    try {
      const response = await (this.options.send ?? fetch)(this.url, {
        method: "POST",
        body,
        headers: {
          ...this.options.headers?.(body),
          "content-type": "application/json",
          "x-event-id": encodeURIComponent(String(row.id)),
        },
        redirect: "error",
        signal: AbortSignal.timeout(this.timeout),
      });
      await response.body?.cancel();
      if (!response.ok) throw new Error("Delivery refused");
    } catch {
      const state = attempts >= this.max ? "dead" : "pending";
      const due = Date.now() + Math.min(3600000, this.delay * 2 ** Math.min(attempts - 1, 24));
      const result = this.db
        .prepare("UPDATE shield_outbox SET state=?,owner=NULL,due=? WHERE id=? AND owner=?")
        .run(state, due, row.id, owner);
      return result.changes ? state : "lost";
    }
    return this.db.prepare("DELETE FROM shield_outbox WHERE id=? AND owner=?").run(row.id, owner)
      .changes
      ? "sent"
      : "lost";
  }
}
