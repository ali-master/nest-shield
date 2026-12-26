import { Subject } from "rxjs";
import { Inject, Injectable } from "@nestjs/common";
import type { OnModuleDestroy } from "@nestjs/common";
import { DI_TOKENS } from "../core/di-tokens.js";
import { ConfigurationException } from "../core/exceptions.js";
import type { IShieldConfig } from "../interfaces/index.js";
import type { GuardDecision } from "../observability/decision.js";
import type { ConfigurationChangeEvent } from "./configuration.service.js";

export type ShieldAuditEntry = { timestamp: number } & (
  | ({ kind: "decision" } & GuardDecision)
  | {
      kind: "policy";
      action: ConfigurationChangeEvent["type"];
      policy: ConfigurationChangeEvent["configType"];
      id: string;
    }
);

/** A bounded, process-local history. No request or configuration payload is retained. */
@Injectable()
export class ShieldAuditService implements OnModuleDestroy {
  private readonly entries = new Map<number, ShieldAuditEntry>();
  private readonly decisions = new Subject<Readonly<GuardDecision & { timestamp: number }>>();
  readonly liveDecisions = this.decisions.asObservable();
  private sequence = 0;
  private readonly limit: number;
  private readonly retentionMs: number;
  private timer?: NodeJS.Timeout;
  readonly enabled: boolean;

  constructor(@Inject(DI_TOKENS.SHIELD_MODULE_OPTIONS) options: IShieldConfig) {
    const audit = options.global?.audit;
    this.enabled = !!audit;
    this.limit = audit?.maxEntries ?? 1000;
    this.retentionMs = audit?.retentionMs ?? 3_600_000;
    if (
      !Number.isSafeInteger(this.limit) ||
      this.limit < 1 ||
      !Number.isSafeInteger(this.retentionMs) ||
      this.retentionMs < 1
    ) {
      throw new ConfigurationException(
        "Audit maxEntries and retentionMs must be positive safe integers",
      );
    }
  }

  recordDecision({ handler, outcome, reason, status }: GuardDecision): void {
    if (!this.enabled) return;
    const event = Object.freeze({ timestamp: Date.now(), handler, outcome, reason, status });
    this.append({ kind: "decision", ...event });
    this.decisions.next(event);
  }

  recordPolicy({ type, configType, configId }: ConfigurationChangeEvent): void {
    if (!this.enabled) return;
    const id = /^(?:main|(?:rl|cb|th|ad)_\d+_[a-z0-9]{1,9})$/.test(configId)
      ? configId
      : "[redacted]";
    this.append({ kind: "policy", timestamp: Date.now(), action: type, policy: configType, id });
  }

  /** Oldest first. Callers receive copies, never the live log. */
  snapshot(): ShieldAuditEntry[] {
    this.prune();
    return Array.from(this.entries.values(), (entry) => ({ ...entry }));
  }

  onModuleDestroy(): void {
    this.decisions.complete();
    clearTimeout(this.timer);
    this.entries.clear();
  }

  private append(entry: ShieldAuditEntry): void {
    this.entries.set(++this.sequence, entry);
    this.prune();
  }

  private prune(): void {
    const now = Date.now();
    for (const [key, entry] of this.entries) {
      const remaining = this.retentionMs - (now - entry.timestamp);
      if (this.entries.size > this.limit || remaining <= 0) {
        this.entries.delete(key);
        continue;
      }
      if (!this.timer) {
        this.timer = setTimeout(
          () => {
            this.timer = undefined;
            this.prune();
          },
          Math.min(remaining, 2_147_483_647),
        );
        this.timer.unref();
      }
      break;
    }
  }
}
