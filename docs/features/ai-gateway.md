# AI gateway and agent security

Medium priority.

## Centralized AI Gateway

Register provider adapters in a Map keyed by model ID. Construct `new AIGateway(providers, policies, filter)` and call `generate(account, model, prompt, estimate)` with server-owned estimates. Each adapter must enforce maxOutput and return text and usage. Reservations span providers using the same budget. An ambiguous provider failure retains its estimate until expiry. Use the existing streaming middleware for streams.
