import { ExpiringMap } from "./expiry.js";
import { identity, positive } from "./window.js";

export class BotDetector {
  private readonly rows: ExpiringMap<{
    until: number;
    last: string;
    repeat: number;
    count: number;
  }>;
  constructor(
    private readonly threshold = 12,
    private readonly windowMs = 1000,
    capacity = 10000,
  ) {
    positive(threshold, "threshold");
    positive(windowMs, "windowMs");
    this.rows = new ExpiringMap(capacity);
  }
  observe(key: string, route: string, userAgent?: string) {
    const last = identity(route);
    const previous = this.rows.get(identity(key));
    const row = {
      last,
      count: (previous?.count ?? 0) + 1,
      until: previous?.until ?? Date.now() + this.windowMs,
      repeat: previous?.last === last ? previous.repeat + 1 : 1,
    };
    this.rows.set(key, row, row.until);
    const reasons: string[] = [];
    if (!userAgent?.trim() || /bot\b|crawler|spider|headless/i.test(userAgent.slice(0, 512)))
      reasons.push("agent");
    if (row.count >= this.threshold) reasons.push("frequency");
    if (row.repeat >= this.threshold) reasons.push("repetition");
    return { reasons, risk: reasons.length * 30, suspicious: reasons.length >= 2 };
  }
}
