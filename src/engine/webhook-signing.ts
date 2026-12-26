import { createHmac, timingSafeEqual } from "node:crypto";
import { positive } from "./window.js";
export class WebhookKeys {
  private readonly keys = new Map<string, Buffer>();
  constructor(
    private readonly current: string,
    keys: Record<string, Uint8Array>,
  ) {
    for (const [id, key] of Object.entries(keys)) {
      if (!/^[a-zA-Z0-9._-]{1,64}$/.test(id) || !(key instanceof Uint8Array) || key.length < 32)
        throw new TypeError("Invalid signing key");
      this.keys.set(id, Buffer.from(key));
    }
    if (!this.keys.has(current)) throw new Error("Missing active key");
  }
  private sign(id: string, time: string, body: string) {
    return createHmac("sha256", this.keys.get(id)!).update(`${id}.${time}.${body}`).digest();
  }
  headers = (body: string) => {
    const time = String(Date.now());
    return {
      "x-shield-key": this.current,
      "x-shield-time": time,
      "x-shield-signature": this.sign(this.current, time, body).toString("hex"),
    };
  };
  verify(body: string, headers: Record<string, string>, skewMs = 300000) {
    const id = headers["x-shield-key"],
      time = headers["x-shield-time"],
      signature = headers["x-shield-signature"];
    if (
      !this.keys.has(id) ||
      !/^\d+$/.test(time) ||
      Math.abs(Date.now() - Number(time)) > positive(skewMs, "skewMs") ||
      !/^[a-f0-9]{64}$/.test(signature)
    )
      return false;
    return timingSafeEqual(this.sign(id, time, body), Buffer.from(signature, "hex"));
  }
}
