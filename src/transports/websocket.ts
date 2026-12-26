import type { Socket } from "socket.io";
import { BudgetExceeded, identity, positive, WindowBudget } from "../engine/window.js";
import type { WindowLimit } from "../engine/window.js";

export interface WebSocketLimits {
  connections: number;
  messages: WindowLimit;
  events?: Record<string, WindowLimit>;
}

export class WebSocketProtection {
  private readonly active = new Map<string, number>();
  private readonly messages: WindowBudget;
  private readonly events = new Map<string, WindowBudget>();
  private readonly connections: number;

  constructor(
    options: WebSocketLimits,
    private readonly identify: (socket: Socket) => string,
  ) {
    this.connections = positive(options.connections, "connections");
    this.messages = new WindowBudget(options.messages, "messages");
    for (const [event, limit] of Object.entries(options.events ?? {}))
      this.events.set(event, new WindowBudget(limit, "event"));
  }

  /** Install last, after authentication, as namespace middleware. */
  readonly middleware = (socket: Socket, next: (error?: Error) => void) => {
    let key: string;
    try {
      key = identity(this.identify(socket));
    } catch {
      return next(new Error("Missing socket identity"));
    }
    const count = this.active.get(key) ?? 0;
    if (count >= this.connections) return next(new BudgetExceeded("connections"));
    this.active.set(key, count + 1);
    const release = () => {
      socket.conn.off("close", release);
      socket.off("disconnect", release);
      const left = (this.active.get(key) ?? 1) - 1;
      if (left) this.active.set(key, left);
      else this.active.delete(key);
    };
    socket.conn.once("close", release);
    socket.once("disconnect", release);
    socket.use(([event], done) => {
      try {
        this.messages.consume(key);
        this.events.get(event)?.consume(key);
      } catch (error) {
        return done(error as Error);
      }
      done();
    });
    next();
  };
}
