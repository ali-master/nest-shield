import { isIP } from "node:net";
import { ExpiringMap } from "./expiry.js";
import { positive } from "./window.js";

function canonical(ip: string) {
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) !== 6 || ip.includes("%")) throw new TypeError("Invalid IP");
  const key = new URL(`http://[${ip}]`).hostname;
  const mapped = /^\[::ffff:([a-f\d]+):([a-f\d]+)\]$/.exec(key);
  if (!mapped) return key;
  return mapped
    .slice(1)
    .flatMap((part) => {
      const n = Number.parseInt(part, 16);
      return [n >> 8, n & 255];
    })
    .join(".");
}

export class IpReputation {
  private readonly rows: ExpiringMap<{ risk: number; at: number }>;
  constructor(
    private readonly halfLifeMs = 600000,
    capacity = 10000,
  ) {
    positive(halfLifeMs, "halfLifeMs");
    this.rows = new ExpiringMap(capacity);
  }
  risk(ip: string) {
    const row = this.rows.get(canonical(ip));
    return row ? row.risk * 2 ** (-Math.max(0, Date.now() - row.at) / this.halfLifeMs) : 0;
  }
  record(ip: string, event: "failure" | "violation" | "success") {
    const previous = this.risk(ip);
    const delta = { failure: 10, violation: 30, success: -5 }[event];
    if (typeof delta !== "number") throw new TypeError("Invalid behavior");
    const risk = Math.min(100, Math.max(0, previous + delta));
    const at = Date.now();
    this.rows.set(canonical(ip), { risk, at }, at + this.halfLifeMs * 10);
    return risk;
  }
}
