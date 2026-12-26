import { ReplayGuard } from "./replay.js";
import type { SignedRequest } from "./replay.js";
import { PayloadLimit } from "./payload.js";
import { identity, WindowBudget } from "./window.js";

export class WebhookProtection<T> {
  private readonly events: WindowBudget;
  constructor(
    private readonly scope: string,
    private readonly replay: ReplayGuard,
    private readonly decode: (input: unknown) => T & { id: string },
    retentionMs = 86400000,
    maxEvents = 10000,
    private readonly bounds = new PayloadLimit(1048576, 32),
  ) {
    identity(scope);
    this.events = new WindowBudget(
      { limit: 1, windowMs: retentionMs, maxKeys: maxEvents },
      "duplicate webhook event",
    );
  }
  accept(request: Omit<SignedRequest, "scope">): T & { id: string } {
    if (request.body.byteLength > this.bounds.bytes) throw new RangeError("Webhook too large");
    const body = Buffer.from(request.body);
    this.replay.verify({ ...request, scope: this.scope, body });
    const event = this.decode(this.bounds.parse(body));
    this.events.consume(identity(event.id));
    return event;
  }
}
