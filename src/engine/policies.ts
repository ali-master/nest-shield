import { z } from "zod";
import { parseDocument } from "yaml";
import { createHash } from "node:crypto";
import type { QuotaLedger, QuotaRule, QuotaSubject } from "./quotas.js";
import { BudgetExceeded, identity, positive } from "./window.js";

const integer = z.int().positive();
const name = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._-]+$/);
const dimension = z.enum(["organization", "team", "tenant", "user", "apiKey", "ip", "operation"]);
const ruleSchema = z
  .strictObject({
    id: name,
    by: z
      .array(dimension)
      .min(1)
      .max(7)
      .refine((by) => new Set(by).size === by.length),
    limit: integer,
    period: z.union([
      integer.max(Number.MAX_SAFE_INTEGER - 8640000000000000),
      z.enum(["daily", "weekly", "monthly"]),
    ]),
    rollover: integer.optional(),
    overage: z
      .union([
        z.strictObject({ mode: z.literal("deny") }),
        z.strictObject({ mode: z.literal("allow"), maxUnits: integer }),
      ])
      .optional(),
  })
  .refine(
    (r) =>
      Number.isSafeInteger(
        r.limit + (r.rollover ?? 0) + (r.overage?.mode === "allow" ? r.overage.maxUnits : 0),
      ),
    "Unsafe total quota",
  );

export interface PolicyDocument {
  rules: readonly QuotaRule[];
}
const schema = z.strictObject({ rules: z.array(ruleSchema).min(1).max(256) });

export function validatePolicy(input: unknown): PolicyDocument {
  const doc = schema.parse(input);
  const issue = conflicts(doc)[0];
  if (issue)
    throw new TypeError(
      `Policy ${issue.kind} conflict between rules ${issue.first} and ${issue.second}`,
    );
  return doc;
}

export interface PolicyRevision {
  version: number;
  at: number;
  policy: PolicyDocument;
  restoredFrom?: number;
}

export class PolicyBook {
  private canary?: {
    policy: PolicyDocument;
    percent: number;
    by: keyof QuotaSubject;
    salt: string;
  };
  stage(
    candidate: PolicyDocument,
    options: { percent: number; by: keyof QuotaSubject; salt: string },
  ) {
    const { percent, by, salt } = options;
    if (!Number.isInteger(percent) || percent < 0 || percent > 100)
      throw new RangeError("Invalid percent");
    this.canary = {
      policy: validatePolicy(candidate),
      by: dimension.parse(by),
      salt: identity(salt),
      percent,
    };
  }
  clearCanary() {
    this.canary = undefined;
  }
  private temporary?: { expiresAt: number; policy: PolicyDocument };
  override(policy: PolicyDocument, ttlMs: number) {
    const expiresAt = positive(this.now() + positive(ttlMs, "ttlMs"), "expiresAt");
    this.temporary = { expiresAt, policy: validatePolicy(policy) };
    return expiresAt;
  }
  clearOverride() {
    this.temporary = undefined;
  }
  resolve(subject: QuotaSubject) {
    if (this.temporary) {
      if (this.temporary.expiresAt > this.now())
        return { source: "override", ...structuredClone(this.temporary) } as const;
      this.clearOverride();
    }
    const roll = this.canary;
    if (roll) {
      const key = JSON.stringify([roll.salt, roll.by, identity(subject[roll.by] ?? "")]);
      const bucket = createHash("sha256").update(key).digest().readUInt32BE(0) / 2 ** 32;
      if (bucket * 100 < roll.percent)
        return { source: "canary", policy: structuredClone(roll.policy) } as const;
    }
    return { source: "current", policy: this.current.policy } as const;
  }
  private readonly revisions: PolicyRevision[] = [];
  constructor(
    initial: PolicyDocument,
    private readonly capacity = 100,
    private readonly now: () => number = () => Date.now(),
  ) {
    positive(capacity, "capacity");
    this.commit(initial, 0);
  }
  get version() {
    return this.revisions.at(-1)?.version ?? 0;
  }
  get current() {
    return structuredClone(this.revisions.at(-1)!);
  }
  history() {
    return structuredClone(this.revisions);
  }
  publish(policy: PolicyDocument, expectedVersion = this.version) {
    return this.commit(policy, expectedVersion);
  }
  restore(version: number, expectedVersion = this.version) {
    const revision = this.revisions.find((row) => row.version === version);
    if (!revision) throw new RangeError("Unknown revision");
    return this.commit(revision.policy, expectedVersion, version);
  }
  private commit(input: unknown, expected: number, restoredFrom?: number) {
    const policy = validatePolicy(input);
    if (this.version !== expected) throw new Error("Stale revision");
    const revision = { version: this.version + 1, at: this.now(), policy, restoredFrom };
    this.revisions.push(revision);
    this.clearCanary();
    this.clearOverride();
    if (this.revisions.length > this.capacity) this.revisions.shift();
    return this.current;
  }
}

export function simulatePolicies(
  ledger: QuotaLedger,
  current: PolicyDocument,
  candidate: PolicyDocument,
  requests: readonly { subject: QuotaSubject; units?: number }[],
) {
  const replay = (input: PolicyDocument) => {
    const { rules } = validatePolicy(input);
    const copy = ledger.fork();
    return requests.map(({ subject, units }) => {
      try {
        return { allowed: true, usage: copy.consume(subject, rules, units) } as const;
      } catch (error) {
        if (!(error instanceof BudgetExceeded)) throw error;
        return { allowed: false, reason: error.reason } as const;
      }
    });
  };
  const before = replay(current);
  const after = replay(candidate);
  return before.map((result, index) => ({
    current: result,
    candidate: after[index],
    changed: result.allowed !== after[index].allowed,
  }));
}

export function policyConflicts(input: unknown) {
  return conflicts(schema.parse(input));
}

function conflicts(doc: PolicyDocument) {
  const ids = new Map<string, number>();
  const scopes = new Map<string, number>();
  const issues: { kind: "id" | "scope"; first: number; second: number }[] = [];
  doc.rules.forEach((rule, index) => {
    const scope = JSON.stringify([[...rule.by].sort(), rule.period]);
    const sameId = ids.get(rule.id);
    const sameScope = scopes.get(scope);
    if (sameId !== undefined) issues.push({ kind: "id", first: sameId, second: index });
    else ids.set(rule.id, index);
    if (sameScope !== undefined) issues.push({ kind: "scope", first: sameScope, second: index });
    else scopes.set(scope, index);
  });
  return issues;
}

export function composePolicy(
  module: PolicyDocument,
  controller?: PolicyDocument,
  method?: PolicyDocument,
): PolicyDocument {
  const merged = new Map<string, QuotaRule>();
  for (const layer of [module, controller, method]) {
    if (layer) for (const rule of validatePolicy(layer).rules) merged.set(rule.id, rule);
  }
  return validatePolicy({ rules: [...merged.values()] });
}

/** Fetch one trusted JSON snapshot. The application owns the refresh schedule. */
export async function refreshPolicy(
  book: PolicyBook,
  endpoint: string,
  headers: Record<string, string> = {},
  signal?: AbortSignal,
) {
  const url = new URL(endpoint);
  if (
    url.username ||
    url.password ||
    !(url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "127.0.0.1"))
  )
    throw new TypeError("Expected HTTPS endpoint");
  const version = book.version;
  const timeout = AbortSignal.timeout(5000);
  const response = await fetch(url, {
    headers,
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error(`Policy request failed: ${response.status}`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > 262144) throw new RangeError("Policy too large");
      body += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
  const policy = validatePolicy(JSON.parse(body + decoder.decode()));
  if (book.version !== version) throw new Error("Stale revision");
  if (JSON.stringify(policy) === JSON.stringify(book.current.policy)) return book.current;
  return book.publish(policy, version);
}

export function parsePolicy(source: string, format: "json" | "yaml" | "dsl"): PolicyDocument {
  if (typeof source !== "string" || Buffer.byteLength(source) > 262144)
    throw new RangeError("Invalid policy size");
  if (format === "json") return validatePolicy(JSON.parse(source));
  if (format === "yaml") {
    const doc = parseDocument(source, { uniqueKeys: true, schema: "core" });
    if (doc.errors.length || doc.warnings.length) throw new TypeError("Invalid YAML policy");
    return validatePolicy(doc.toJS({ maxAliasCount: 0 }));
  }
  if (format !== "dsl") throw new TypeError("Invalid policy format");
  const rules = source.split(/\r?\n/).flatMap((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return [];
    const match =
      /^limit\s+([\w.-]+)\s+by\s+([a-zA-Z,]+)\s+to\s+([1-9]\d*)\s+per\s+(daily|weekly|monthly|[1-9]\d*ms)$/.exec(
        line,
      );
    if (!match) throw new SyntaxError(`Invalid rule on line ${index + 1}`);
    const [, id, by, amount, period] = match;
    return [
      {
        id,
        by: by.split(","),
        limit: Number(amount),
        period: period.endsWith("ms") ? Number(period.slice(0, -2)) : period,
      },
    ];
  });
  return validatePolicy({ rules });
}
