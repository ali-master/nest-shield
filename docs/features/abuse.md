# Request integrity and abuse prevention

Protect consequential operations and bound untrusted inputs before applying behavioral controls.

## Idempotency protection

Use one singleton per process. All stateful controls in this guide are local to the instance. Use a single owner per key across replicas. State resets on restart. Validate the authenticated subject before every call.

```ts
import { IdempotencyStore } from "@usex/nest-shield/standalone";
const writes = new IdempotencyStore<{ id: string }>(60_000, 1000);
export function create(user: string, key: string, fingerprint: string, run: () => Promise<{ id: string }>) {
  return writes.execute(JSON.stringify([user, "create"]), key, fingerprint, run);
}
```

Derive the fingerprint server-side from all operation inputs. Equal requests share one promise. Different fingerprints for an occupied key reject. Successful structured-cloneable results are copied per caller for the TTL in milliseconds after completion. Pass a fifth predicate to skip caching a result. Failures are removed. Live keys block new entries at capacity. Bound operation time and use durable transaction constraints for irreversible writes. A restart or an error after a side effect can allow another attempt.

## Request size protection

Use `const bounds = new PayloadLimit(65_536, 12)` and `bounds.parse(await bounds.read(request))` on an unconsumed Node request stream. The reader counts actual bytes and exits on overflow. The parser accepts raw UTF-8 bytes or strings, checks size again, parses JSON and iteratively checks object and array levels starting at one. Use the decompressed byte stream and configure matching limits in the HTTP adapter before built-in body parsing. Map size violations to 413 and invalid syntax to 400.

## Replay protection

Construct `new ReplayGuard(secretBytes, toleranceMs, capacity)` per signing key and call `guard.verify({ scope, nonce, timestamp, body, signature })` before acting. Supply at least 32 random key bytes. Derive scope from the verified principal, HTTP method and exact target including query. Use a unique nonce and integer Unix time in milliseconds. This custom protocol uses the hex HMAC-SHA256 of UTF-8 `JSON.stringify([scope, nonce, timestamp])`, one LF and the exact body bytes. Bound the raw body first.

The default clock tolerance is five minutes in both directions. Each verified scope and nonce is reserved through the last valid millisecond. Full capacity (10,000 by default) rejects new nonces. Synchronize clocks and coordinate ownership across replicas. Never log signatures or secrets.

## Webhook protection

For senders using the signed envelope above, create `new WebhookProtection("invoices", replay, input => invoiceSchema.parse(input))`. The decoder must validate the signed JSON and return an object with a stable event `id`. Call `accept({ body, timestamp, nonce, signature })`. The receiver fixes the scope. A fresh delivery nonce cannot replay the same event. Optional arguments set retention (one day), capacity (10,000) and payload limits (1 MiB and 32 levels).

Acceptance consumes the event ID before processing. Persist accepted work and coordinate retries in your application. For providers with a different signature format use their official verifier and event store.

## Brute force protection

Use `new LoginProtection(5, 20, 900_000)` per authentication service. Call `check(account, source)` before verification, `failed(account, source)` on invalid credentials and `succeeded(account)` on success. Use a normalized, tenant-scoped account ID and trusted source IP. The first failing attempt starts a fixed window per key. A success clears only the account. The optional fourth argument caps live keys. Return a uniform failure message. In-flight attempts can overlap, so use admission limits for concurrent work.

## Progressive penalties

Call `penalties.check(key)` on admission. Use `new ProgressivePenalties(1000, 60_000, 300_000)` and call `violate(key)` only for confirmed violations. It returns the duration in milliseconds, doubling from the initial delay to the cap. A quiet cooldown following the last restriction resets escalation. Checks alone do not extend a penalty. A fourth argument sets capacity.

## IP reputation

Use `new IpReputation(600_000)` with a trusted source IP. `record(ip, "failure")` adds 10 points, `"violation"` adds 30 and `"success"` subtracts 5. `risk(ip)` returns a decaying 0–100 score, initially zero. Equivalent IPv6 forms and IPv4-mapped addresses share state. Entries expire after ten half-lives. Treat the score as one signal since clients may share an IP.

## Bot detection

Use `new BotDetector(12, 1000)` and call `observe(clientId, routeTemplate, userAgent)` once per request. Signals are a missing or automation-like agent, reaching the frequency threshold in a fixed window and repeating a route consecutively to the threshold. Each adds 30 risk points. Two or more set `suspicious`. This heuristic also catches legitimate automation. Review signals before taking action. The detector stores only the route template, counters and expiry per identity.

## Risk-based protection

Use `new RiskPolicy(40, 80)`. Call `assess([{ risk: reputation.risk(ip), weight: 2 }, { risk: bot.risk, weight: 1 }])` with trusted server-side signals and fixed positive weights. The weighted mean selects allow, challenge from 40, or block from 80. Empty or invalid input throws. Use `enforce(signals)` to reject both elevated levels until a challenge flow is installed.

## Adaptive CAPTCHA

Install the Nest guard on a controller or method after authentication. Use server-side risk calculation and your provider's verification SDK. Verify the expected action, origin, lifetime and token reuse according to that provider. Never accept a client-supplied risk score.

```ts
import { AdaptiveCaptchaGuard, RiskPolicy } from "@usex/nest-shield";
export function challenge(score: () => number, verify: (token: string, signal: AbortSignal) => Promise<boolean>) {
  return new AdaptiveCaptchaGuard({
    policy: new RiskPolicy(),
    read: ctx => ({
      signals: [{ risk: score(), weight: 1 }],
      token: ctx.switchToHttp().getRequest().headers["x-captcha"],
    }),
    verify: (token, _ctx, signal) => verify(token, signal),
  });
}
```

Pass the result to `@UseGuards`. Low risk bypasses verification. Elevated risk without valid proof returns HTTP 403 with `CAPTCHA_REQUIRED`. Provider errors or timeouts (default 3000 ms) return 503. A blocked request cannot use proof to bypass denial.
