import { ConfigurationException } from "../core/exceptions.js";
import { getShieldSignal, operationSignal } from "./timeout.policy.js";

export interface ReadIdentity {
  /** Server-derived authorization boundary, checked before every call. */
  scope: string;
  /** Include every input affecting the result. */
  key: string;
}

interface Flight<T> {
  controller: AbortController;
  waiters: Set<{ resolve: (value: T) => void; reject: (error: unknown) => void }>;
}

/** Share only in-flight work. Each caller retains independent cancellation. */
export class RequestCoalescer<T> {
  private readonly pending = new Map<string, Flight<T>>();

  async read(
    identity: ReadIdentity,
    load: (signal: AbortSignal) => Promise<T>,
    caller?: AbortSignal,
  ): Promise<T> {
    const signal = getShieldSignal(caller);
    signal?.throwIfAborted();
    if (
      typeof identity?.scope !== "string" ||
      !identity.scope.trim() ||
      typeof identity.key !== "string" ||
      !identity.key.trim()
    ) {
      throw new ConfigurationException("Coalesced reads require a non-empty scope and key");
    }
    const id = JSON.stringify([identity.scope, identity.key]);
    const existing = this.pending.get(id);
    const flight: Flight<T> = existing ?? { controller: new AbortController(), waiters: new Set() };
    let cancel: () => void;
    const result = new Promise<T>((resolve, reject) => {
      const waiter = { resolve, reject };
      flight.waiters.add(waiter);
      cancel = () => {
        if (!flight.waiters.delete(waiter)) return;
        reject(signal?.reason);
        if (!flight.waiters.size) {
          this.pending.delete(id);
          flight.controller.abort(signal?.reason);
        }
      };
      signal?.addEventListener("abort", cancel, { once: true });
    });

    if (!existing) {
      this.pending.set(id, flight);
      const shared = flight.controller.signal;
      void operationSignal.run(shared, async () => {
        try {
          const value = await load(shared);
          for (const waiter of flight.waiters) waiter.resolve(value);
        } catch (error) {
          for (const waiter of flight.waiters) waiter.reject(error);
        } finally {
          flight.waiters.clear();
          // A cancelled read can finish after a replacement with the same identity.
          if (this.pending.get(id) === flight) this.pending.delete(id);
        }
      });
    }
    try {
      return await result;
    } finally {
      signal?.removeEventListener("abort", cancel!);
    }
  }
}
