# Local release checks for 1.4.0 through 2.0.0

Each candidate passed the workspace builds, typechecks, lint with warnings, tests with dedicated Redis and Memcached containers, and isolated consumer checks. The version was set in an isolated copy for packaging. The tracked manifest remains at the last release version. These commits have not been tagged or published as part of this work.

| Candidate | Verified commit | Features | Tests passed | Nest consumer runs | Tarball files |
| --- | --- | ---: | ---: | ---: | ---: |
| [1.4.0](features/transports.md) | `2e85c38` | 3 | 299 | 12 | 286 |
| [1.5.0](features/quotas.md) | `f5175ce` | 10 | 313 | 12 | 293 |
| [1.6.0](features/policies.md) | `b0e877b` | 8 | 321 | 12 | 296 |
| [1.7.0](features/ai.md) | `68dbc7b` | 8 | 333 | 12 | 303 |
| [2.0.0](features/studio.md) | `f5d1bf3` | 2 | 339 | 24 | 325 |

Use the verified commit when preparing each version. The 1.6.0 checkpoint includes the runtime YAML dependency correction. Run the [release checks](../.release-it.json) again on the final release branch before publishing. Release automation updates the manifest, tags, pushes and publishes.

Each Nest matrix covers majors 10, 11 and 12 on Express and Fastify, with only the target HTTP platform installed. All versions ran on Node.js 26.13.0 and Bun 1.5.0. The 2.0.0 matrix also ran on Node.js 22.23.2 and 24.24.0. Four additional standalone runs for 2.0.0 checked installation without Nest, along with TypeScript, ESM and CommonJS. The full 2.0.0 workspace suite also passed after a clean install. All 14 TypeScript examples in the five linked guides compiled.

Tests use local HTTP, GraphQL.js, Socket.IO, Nest gRPC and an in-memory MCP client and server. The Vercel AI SDK ran with a mock model. Commercial inference, remote production endpoints, multi-replica coordination and remote CI were outside these checks.

## Policy Studio

The [browser check](../scripts/check-studio.mjs) exercised real admission traffic, live events, draft preservation, rule ordering, publication, validation and a 375-pixel viewport in Chromium. The sample below shows a passing workspace check and rejected search check. Neither counter was charged for this request.

![Live policy evaluation and editor](assets/policy-studio.png)

## Feature commits

### 1.4.0

| ID | Feature | Implementation | Tests and guide |
| --- | --- | --- | --- |
| 51 | GraphQL protection | `45324d6` | `ead348a` |
| 52 | WebSocket protection | `a652951` | `818203c` |
| 53 | gRPC protection | `aa907ae` | `0951748` |

### 1.5.0

| ID | Feature | Implementation | Tests and guide |
| --- | --- | --- | --- |
| 02 | Multi-dimensional rate limiting | `49c50aa` | `d600cbf` |
| 03 | Hierarchical quotas | `3b26d58` | `528dfa9` |
| 63 | Subscription-based quotas | `14254b2` | `d6108cc` |
| 64 | Usage metering | `06908fb` | `c0eda64` |
| 65 | Credit-based consumption | `ed08ce9` | `42c8174` |
| 66 | Calendar quotas | `6ef4da1` | `091bcb9` |
| 67 | Quota rollover | `17e1a36` | `095a7a2` |
| 68 | Overage policies | `1cd9a24` | `87dba23` |
| 69 | Usage webhooks | `6c327b9` | `0d050e0` |
| 70 | Tenant isolation | `d71dc68` | `dbdd29d` |

### 1.6.0

| ID | Feature | Implementation | Tests and guide |
| --- | --- | --- | --- |
| 32 | Policy versioning | `90e185b` | `c53fe99` |
| 33 | Canary policies | `52cf640` | `4b5d6a3` |
| 34 | Policy simulator | `7c1dccd` | `c7d2461` |
| 36 | Policy conflict detection | `4aebc85` | `ca86132` |
| 37 | Policy inheritance | `e485723` | `ce6db17` |
| 38 | Remote configuration | `379e988` | `ffe78b3` |
| 39 | Temporary overrides | `a470761` | `be1f51a` |
| 40 | Policy as code | `a9209df`, `b0e877b` | `76429aa` |

### 1.7.0

| ID | Feature | Implementation | Tests and guide |
| --- | --- | --- | --- |
| 71 | Token-based rate limiting | `0ef9bd3` | `ba4ede4` |
| 72 | LLM cost budgets | `583818f` | `8ecb36d` |
| 73 | Model-based policies | `41f04c7` | `94dfa50` |
| 74 | Streaming token control | `36a40b4` | `07763d1` |
| 75 | Provider failover | `e80d6ca` | `33d233d` |
| 76 | Vercel AI SDK integration | `f9079f6` | `e2048d1` |
| 77 | Agent execution budgets | `fa19bec` | `27b4d6c` |
| 78 | MCP protection | `607b195` | `b30eabb` |

### 2.0.0

| ID | Feature | Implementation | Tests and guide |
| --- | --- | --- | --- |
| 89 | Policy visualizer | `37bba52`, `631768f` | `fe8921a` |
| 90 | Standalone core | `6ed2512`, `7d05c0c` | `0ef9b41` |
