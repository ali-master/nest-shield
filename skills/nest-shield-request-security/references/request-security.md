# Boundary decisions

## Parse once and bound amplification

Use `PayloadLimit.read` on an unconsumed source. Validate the media type with `enforceMediaType` before deserialization. Limit decompressed size and expansion ratio with `decodeBody`. Track file count, field count and per-file and total bytes through `MultipartBudget` while streaming. Apply `ShieldSchemaPipe` from the root to parsed Nest values. Use `redactAttributes` before logging even when a schema rejects.

## Distinguish replay from repeatable work

- For the built-in envelope, supply the matching signing material, scope and freshness tolerance to `ReplayGuard`. Use `WebhookProtection` with a payload validator. Verify the provider's own format with its official verifier when it differs. Store replay decisions across all accepting replicas. Never retain raw credentials in telemetry.
- `IdempotencyStore` shares matching operations locally and checks a server-derived fingerprint. It does not authenticate a sender. Choose distributed idempotency when the next attempt can land elsewhere. Test the same nonce on two workers and the same key with changed inputs.
- For login protection call `LoginProtection.check` before verification. Record credential failures distinctly from infrastructure failures. Add `ProgressivePenalties` only on a confirmed violation. Combine `IpReputation` and `BotDetector` through a bounded `RiskPolicy`. Review challenges through `AdaptiveCaptchaGuard`. Shared networks and user agents can misclassify legitimate traffic.
- Resolve active credentials through `authorizeKey`. Store opaque subject IDs instead of bearer tokens. Check revocation, session concurrency with `SessionLimit`, expiry and release on disconnect.

## Destination and identity checks

In 3.0.0 `outboundGet` allows credential-free HTTPS GETs to explicitly trusted origins. Use manual redirects and validate every hop. Keep DNS and network restrictions in trusted egress controls and cap downloaded bytes.

Check for **3.4.0 development** exports before using `clientAddress` with explicit proxy CIDRs, `subnetKey`, `uniqueQuery` on the untouched query, `canonicalRequest` for matching route semantics or `jsonComplexity` after parsing. Do not canonicalize a signature input. `outboundTarget` returns a checked address. Pin that address in the transport while retaining the hostname for TLS and revalidate every redirect. A separate unconstrained lookup discards the check.
