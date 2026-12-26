import type { RedisState } from "../distributed/state.js";
import { positive, identity } from "./window.js";
export class SessionLimit {
  constructor(
    private readonly store: RedisState,
    private readonly max: number,
    private readonly ttlMs: number,
  ) {
    positive(max, "max");
    positive(ttlMs, "ttlMs");
  }
  change(user: string, session: string, action: "open" | "renew" | "close") {
    identity(session);
    return this.store.update<boolean>("sessions", [identity(user)], ([raw], now) => {
      const sessions = ((raw ?? []) as [string, number][]).filter(([, until]) => until > now);
      const other = sessions.filter(([id]) => id !== session);
      if (action !== "open" && other.length === sessions.length) return { result: false };
      if (action === "open" || action === "renew") {
        if (other.length >= this.max) return { result: false };
        other.push([session, positive(now + this.ttlMs, "expiry")]);
      } else if (action !== "close") throw new Error("Invalid action");
      return {
        result: true,
        writes: [
          other.length
            ? { value: other, until: Math.max(...other.map(([, until]) => until)) }
            : null,
        ],
      };
    });
  }
}
