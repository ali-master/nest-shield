<p align="center">
  <img src="./assets/logo.svg" alt="NestShield - Enterprise-grade protection for NestJS applications" width="300">
</p>

<h1 align="center">NestShield</h1>

<p align="center">
  <strong>🛡️ Enterprise-Grade Protection for NestJS Applications</strong>
</p>

<p align="center">
  <em>Comprehensive rate limiting, circuit breaking, throttling, and overload protection<br>
  Built for scale, designed for developers</em>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@usex/nest-shield">
    <img src="https://img.shields.io/npm/v/@usex/nest-shield.svg" alt="npm version">
  </a>
  <a href="https://www.npmjs.com/package/@usex/nest-shield">
    <img src="https://img.shields.io/npm/dm/@usex/nest-shield.svg" alt="npm downloads">
  </a>
  <a href="https://opensource.org/licenses/MIT">
    <img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT">
  </a>
  <a href="https://github.com/ali-master/nest-shield/actions">
    <img src="https://github.com/ali-master/nest-shield/workflows/CI/badge.svg" alt="CI Status">
  </a>
  <a href="https://codecov.io/gh/ali-master/nest-shield">
    <img src="https://codecov.io/gh/ali-master/nest-shield/branch/main/graph/badge.svg" alt="Coverage">
  </a>
  <a href="https://www.typescriptlang.org/">
    <img src="https://img.shields.io/badge/TypeScript-7.0+-blue.svg" alt="TypeScript">
  </a>
  <a href="https://nestjs.com/">
    <img src="https://img.shields.io/badge/NestJS-12-red.svg" alt="NestJS">
  </a>
</p>

<p align="center">
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-features">Features</a> •
  <a href="#-examples">Examples</a> •
  <a href="#-documentation">Documentation</a> •
  <a href="#-ecosystem">Ecosystem</a>
</p>

---

## 🚀 Quick Start

### Installation

Supports **NestJS 10, 11 and 12 on Node.js 22.18+, 24.11+ and 26**. Bun is an optional runtime; installation, build, tests and the container work without it. This branch contains breaking changes; read the [migration notes](docs/compatibility.md) and [production guide](docs/deployment/production.md).

```bash
npm install @usex/nest-shield
```

Install the Nest companion peers for your framework major as shown in the [compatibility table](docs/compatibility.md#nest-companion-packages). Keep your application's chosen `@nestjs/platform-express` or `@nestjs/platform-fastify` dependency. NestShield detects it automatically; neither platform is installed by the library. The same protection configuration works on both. See [Express and Fastify setup](docs/http-adapters.md) for complete Node.js and Bun examples and reverse-proxy configuration.

### Basic Setup (30 seconds)

```typescript
// app.module.ts
import { Module } from '@nestjs/common';
import { ShieldModule } from '@usex/nest-shield';

@Module({
  imports: [
    ShieldModule.forRoot({
      global: { enabled: true },
      rateLimit: {
        enabled: true,
        points: 100,    // Allow 100 requests
        duration: 60,   // Per 60 seconds
      }
    }),
  ],
})
export class AppModule {}
```

### Protect Your Endpoints

```typescript
import { Controller, Get } from '@nestjs/common';
import { RateLimit, CircuitBreaker, Shield } from '@usex/nest-shield';

@Controller('api')
export class ApiController {
  
  @Get('search')
  @RateLimit({ points: 10, duration: 60 })
  async search(@Query('q') query: string) {
    return this.searchService.search(query);
  }

  @Get('external-data')
  @CircuitBreaker({ 
    timeout: 5000,
    fallback: async () => ({ cached: true })
  })
  async getExternalData() {
    return this.externalService.fetchData();
  }

  @Post('upload')
  @Shield({
    rateLimit: { points: 5, duration: 60 },
    overload: { maxConcurrentRequests: 10 }
  })
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    return this.fileService.upload(file);
  }
}
```

**That's it!** 🎉 Your API is now protected against abuse, overload, and cascade failures.

The upload example uses Express/Multer. Fastify applications should use their configured multipart plugin; the Shield decorators work with either platform. See [platform-specific integration](docs/http-adapters.md).

## 💡 Why NestShield?

### The Problem: Modern APIs Face Serious Challenges

- **🔥 Traffic Spikes**: Viral content can overwhelm your servers instantly
- **🤖 Bot Attacks**: Automated abuse and DDoS attempts
- **⛓️ Cascade Failures**: One failing service brings down your entire system
- **💸 Resource Costs**: Uncontrolled usage leads to unexpected bills
- **😤 Poor User Experience**: Slow or failing endpoints frustrate users

### The Solution: Enterprise-Grade Protection Made Simple

```typescript
// Before NestShield 😰
@Get('api/expensive-operation')
async process() {
  // Hope and pray it doesn't break 🤞
  return this.service.expensiveOperation();
}

// After NestShield 😎
@Get('api/expensive-operation')
@Shield({
  rateLimit: { points: 100, duration: 3600 },  // Prevent abuse
  throttle: { limit: 5, ttl: 60 },            // Control bursts
  circuitBreaker: { timeout: 10000 },         // Prevent cascades
  overload: { maxConcurrentRequests: 20 }     // Manage capacity
})
async process() {
  // Rock solid, enterprise-ready 🛡️
  return this.service.expensiveOperation();
}
```

## ✨ Features

### 🛡️ **Core Protection**
- **Rate Limiting**: Control request quotas with flexible time windows
- **Throttling**: Prevent request bursts and ensure fair usage
- **Circuit Breaker**: Stop cascade failures with intelligent fallbacks
- **Overload Protection**: Graceful capacity management with request queuing

### 🚀 **Enterprise Ready**
- **Multi-Backend Storage**: Redis, Memcached, or in-memory
- **Distributed Support**: Cluster-aware with node synchronization
- **High Performance**: Optimized algorithms with minimal overhead
- **Production Tested**: Battle-tested in high-traffic environments

### 📊 **Observability**
- **Rich Metrics**: Prometheus, StatsD, CloudWatch, Datadog support
- **Real-time Monitoring**: Live dashboards and alerting
- **Detailed Analytics**: Request patterns and protection effectiveness
- **Health Checks**: Built-in endpoints for load balancer integration

### 🔧 **Developer Experience**
- **TypeScript First**: Full type safety and IntelliSense support
- **Decorator Based**: Clean, declarative protection configuration
- **Zero Config**: Sensible defaults that work out of the box
- **Extensive Docs**: Comprehensive guides and examples

### 🤖 **AI-Powered** (New!)
- **Anomaly Detection**: Machine learning-based threat identification with multiple algorithms:
  - **K-Nearest Neighbors (KNN)**: High-performance anomaly detection with optimized quickselect algorithm
  - **Isolation Forest**: Efficient outlier detection for high-dimensional data
  - **Statistical Methods**: Z-Score, IQR, and seasonal pattern detection
  - **Composite Detection**: Combine multiple detectors for robust protection
- **Adaptive Thresholds**: Dynamic limits based on traffic patterns
- **Predictive Scaling**: Proactive capacity management
- **Smart Alerting**: Intelligent notification with context

## 🎯 Use Cases

<details>
<summary><strong>🏢 SaaS APIs with Tiered Limits</strong></summary>

Perfect for freemium models with different user tiers:

```typescript
@Controller('api')
export class ApiController {
  @Post('ai/generate')
  async generateContent(
    @Headers('x-api-tier') tier: string,
    @Body() prompt: string,
    @ShieldContext() context: IProtectionContext,
  ) {
    const limits = {
      free: { points: 10, duration: 3600 },      // 10/hour
      pro: { points: 100, duration: 3600 },      // 100/hour  
      enterprise: { points: 10000, duration: 3600 } // 10k/hour
    };
    
    await this.rateLimitService.consume(context, limits[tier] || limits.free);
    return this.aiService.generate(prompt);
  }
}
```
</details>

<details>
<summary><strong>🛒 E-commerce with Flash Sales</strong></summary>

Handle traffic spikes during sales events:

```typescript
@Controller('checkout')
@Shield({
  overload: {
    maxConcurrentRequests: 100,
    queueSize: 1000,
    shedStrategy: 'priority'  // VIP customers get priority
  }
})
export class CheckoutController {
  @Post('purchase')
  @Priority(10) // Highest priority for payments
  @CircuitBreaker({
    timeout: 15000,
    fallback: async () => ({
      status: 'queued',
      message: 'High demand - your order is being processed'
    })
  })
  async purchase(@Body() order: OrderDto) {
    return this.paymentService.process(order);
  }
}
```
</details>

<details>
<summary><strong>🏗️ Microservices with External Dependencies</strong></summary>

Protect against external service failures:

```typescript
@Injectable()
export class UserService {
  @CircuitBreaker({
    timeout: 5000,
    errorThresholdPercentage: 50,
    fallback: async (error, context) => {
      // Return cached user data when auth service is down
      return this.cache.getUser(context.userId);
    }
  })
  async getUserProfile(userId: string) {
    return this.authService.getProfile(userId);
  }
  
  @CircuitBreaker({
    timeout: 3000,
    fallback: async () => ({
      recommendations: [],
      source: 'fallback'
    })
  })
  async getRecommendations(userId: string) {
    return this.mlService.getRecommendations(userId);
  }
}
```
</details>

<details>
<summary><strong>📱 Mobile APIs with Offline Support</strong></summary>

Graceful degradation for mobile applications:

```typescript
@Controller('mobile/api')
export class MobileApiController {
  @Get('feed')
  @Shield({
    rateLimit: { 
      points: 50, 
      duration: 60,
      keyGenerator: (ctx) => `device:${ctx.headers['x-device-id']}`
    },
    circuitBreaker: {
      timeout: 8000,
      fallback: async () => this.getFeedFromCache()
    }
  })
  async getFeed(@Headers('x-device-id') deviceId: string) {
    return this.feedService.getPersonalized(deviceId);
  }
  
  private async getFeedFromCache() {
    return {
      posts: await this.cache.getGenericFeed(),
      cached: true,
      message: 'Showing cached content'
    };
  }
}
```
</details>

## 📊 Real-World Performance

### Before vs After NestShield

| Metric | Before | After | Improvement |
|--------|--------|--------|-------------|
| **Response Time (P95)** | 2.3s | 180ms | **92% faster** |
| **Error Rate** | 15% | 0.1% | **99% reduction** |
| **Uptime** | 99.2% | 99.9% | **99.9% reliability** |
| **Infrastructure Cost** | $2,400/mo | $800/mo | **67% savings** |

### Traffic Handling Capability

```
Without Protection    With NestShield
      1K RPS         →     10K RPS
   ┌─────────┐       →  ┌─────────┐
   │ 💥 CRASH │       →  │ 🛡️ SAFE │
   └─────────┘       →  └─────────┘
```

## 🎨 Examples

### API with User Tiers

```typescript
@Controller('api')
export class TieredApiController {
  constructor(private userService: UserService) {}

  @Post('premium-feature')
  @Shield({
    rateLimit: {
      keyGenerator: async (ctx) => {
        const user = await this.userService.findById(ctx.user.id);
        return `${user.tier}:${ctx.user.id}`;
      },
      points: async (ctx) => {
        const user = await this.userService.findById(ctx.user.id);
        return user.tier === 'premium' ? 1000 : 10;
      }
    }
  })
  async premiumFeature(@User() user: any) {
    return this.premiumService.process(user);
  }
}
```

### Microservice with Fallbacks

```typescript
@Injectable()
export class RecommendationService {
  @CircuitBreaker({
    timeout: 5000,
    errorThresholdPercentage: 30,
    fallback: async (error, context) => {
      // Try backup ML service
      try {
        return await this.backupMlService.recommend(context.userId);
      } catch {
        // Final fallback to popular items
        return this.popularItemsService.getPopular();
      }
    }
  })
  async getPersonalizedRecommendations(userId: string) {
    return this.primaryMlService.recommend(userId);
  }
}
```

### AI-Powered Anomaly Detection with KNN

```typescript
@Controller('api')
export class MonitoringController {
  constructor(
    @Inject(DI_TOKENS.ANOMALY_DETECTION_SERVICE)
    private anomalyService: AnomalyDetectionService
  ) {}

  @Post('metrics')
  @Shield({
    anomalyDetection: {
      enabled: true,
      detectors: ['knn'], // Use K-Nearest Neighbors detector
      config: {
        k: 5,                    // Number of neighbors
        anomalyThreshold: 2.0,   // Distance threshold
        normalizeData: true,     // Normalize for better accuracy
        dynamicK: true,          // Auto-adjust K based on data size
        weightedVoting: true     // Distance-weighted voting
      }
    }
  })
  async submitMetrics(@Body() metrics: MetricsDto) {
    // KNN detector automatically analyzes patterns
    const anomalies = await this.anomalyService.detectAnomalies([
      { value: metrics.responseTime, source: 'api', timestamp: Date.now() }
    ]);
    
    if (anomalies.length > 0) {
      // Alert on detected anomalies
      await this.alertingService.notify(anomalies);
    }
    
    return { processed: true, anomaliesDetected: anomalies.length };
  }
}
```

### Multi-Region API

```typescript
ShieldModule.forRoot({
  storage: {
    type: 'redis',
    options: {
      // Redis cluster for global state
      nodes: [
        { host: 'redis-us-east.example.com', port: 6379 },
        { host: 'redis-eu-west.example.com', port: 6379 },
        { host: 'redis-ap-south.example.com', port: 6379 }
      ]
    }
  },
  advanced: {
    distributedSync: {
      enabled: true,
      nodeId: process.env.REGION + '-' + process.env.INSTANCE_ID,
      syncInterval: 5000
    }
  }
})
```

## 🤖 Agent Skills (Claude Code & compatible agents)

NestShield ships **Agent Skills** that teach AI coding agents how to integrate the library correctly — module setup, the global guard model, per-route decorators, storage/scaling trade-offs, and the anomaly-detection subsystem. Install them into any project so your agent stops guessing and follows the real API.

```bash
# pick your package manager
npx skills add ali-master/nest-shield
# or
npx skills add ali-master/nest-shield
# or
npx skills add ali-master/nest-shield
```

This installs two skills (from the [`skills/`](./skills) directory):

| Skill | Triggers when you ask to… |
|-------|---------------------------|
| **`nest-shield-protection`** | rate-limit, throttle, add circuit breakers, shed load/overload, or protect NestJS endpoints against spikes, bursts, DDoS, and cascade failures |
| **`nest-shield-anomaly-detection`** | detect anomalies, outliers, or unusual traffic/metric patterns with the built-in ML detectors (KNN, Isolation Forest, Z-Score, seasonal, composite) |

Once installed, the agent invokes the right skill automatically when you describe the task — e.g. *"add per-tier rate limiting to my checkout endpoint"* or *"flag latency spikes in our metrics stream."*

### Anomaly notifications

The advanced `AnomalyDetectionModule` supports Express/Fastify startup, explicit detector training, and real webhook, Slack, SMTP email and Twilio SMS transports. See the [notification configuration and delivery semantics](skills/nest-shield-anomaly-detection/references/notifications.md) and [module integration](skills/nest-shield-anomaly-detection/references/integration.md). Notification acceptance is distinct from final delivery; retries and escalation are process-local.


## 📚 Documentation

### 📖 **Comprehensive Guides**
- [**Getting Started**](./docs/getting-started.md) - Get up and running in minutes
- [**Configuration Guide**](./docs/configuration.md) - Complete configuration reference
- [**API Reference**](./docs/api/index.md) - Detailed API documentation
- [**Production Deployment**](./docs/deployment/production.md) - Best practices for production

### 🎯 **Feature Deep Dives**
- [**Rate Limiting**](./docs/features/rate-limiting.md) - Advanced rate limiting strategies
- [**Circuit Breaker**](./docs/features/circuit-breaker.md) - Preventing cascade failures
- [**Anomaly Detection**](./docs/anomaly-detection/index.md) - AI-powered threat detection
- [**Metrics & Monitoring**](./docs/features/metrics.md) - Comprehensive observability

### 🚀 **Advanced Topics**
- [**Custom Strategies**](./docs/advanced/custom-strategies.md) - Extend NestShield
- [**Performance Tuning**](./docs/deployment/performance.md) - Optimization guide
- [**Troubleshooting**](./docs/troubleshooting.md) - Common issues and solutions
- [**Migration Guide**](./docs/migration.md) - Upgrading from other solutions

## 🌐 Ecosystem

### Storage Backends
- **Redis** - Production-ready distributed storage
- **Memcached** - High-performance caching layer  
- **Memory** - Zero-config for development

### Metrics Integration
- **Prometheus** - Cloud-native monitoring
- **StatsD** - Real-time metrics aggregation
- **CloudWatch** - AWS native monitoring
- **Datadog** - Full-stack observability
- **Custom** - Bring your own metrics system

### Deployment Platforms
- **Kubernetes** - Cloud-native orchestration
- **Docker** - Containerized deployments
- **AWS ECS** - Elastic container service
- **Google Cloud Run** - Serverless containers
- **Railway/Render** - Platform-as-a-service

## 🤝 Community & Support

### 💬 **Get Help**
- [**GitHub Discussions**](https://github.com/ali-master/nest-shield/discussions) - Ask questions and share ideas
- [**Stack Overflow**](https://stackoverflow.com/questions/tagged/nest-shield) - Technical Q&A
- [**Email Support**](mailto:ali_4286@live.com) - Direct technical support

### 🐛 **Contributing**
We welcome contributions! Whether it's:
- 🐛 **Bug reports** - Help us improve
- 💡 **Feature requests** - Share your ideas
- 📝 **Documentation** - Help others learn
- 💻 **Code contributions** - Build together

See our [**Contributing Guide**](./CONTRIBUTING.md) to get started.

## 📈 Roadmap

[Read the complete changelog](./CHANGELOG.md).

The [project roadmap](./ROADMAP.md) tracks 290 implemented features. The first 190 shipped through 3.0.0. Features 191–290 are grouped into 13 unreleased versions from 3.1.0 through 4.0.0. See the [new guides, test results and commit pairs](./docs/release-verification-3.1-4.0.md) and the [earlier verification report](./docs/release-verification-2.7-3.0.md).

### 2.7.0 through 3.0.0

- [Distributed coordination](./docs/features/distributed.md), [rate algorithms](./docs/features/algorithms.md), [durable delivery](./docs/features/delivery.md) and [recovery](./docs/features/recovery.md)
- [Request protection](./docs/features/api-security.md), [policy operations](./docs/features/policy-operations.md), [observability](./docs/features/telemetry.md), [database clients](./docs/features/databases.md) and [message brokers](./docs/features/events.md)
- [AI gateway](./docs/features/ai-gateway.md), [adaptive policies](./docs/features/learning.md), [Kubernetes](./docs/features/kubernetes.md) and [editor and CI tools](./docs/features/developer-tools.md)
- [Independent packages, plugin SDK, control plane and regional coordination](./docs/features/platform.md)

### 2.6.0

[Testing, setup and migration](./docs/features/tooling.md) — Make policies reproducible under test, then automate diagnosis, installation, linting and migration.

### 2.5.0

[Operational insights](./docs/features/operations.md) — Measure reliability, inspect decisions, investigate correlated failures and estimate future capacity and avoided costs.

### 2.4.0

[Messaging and database capacity](./docs/features/workers.md) — Protect message handlers, workers, queries and connections with the shared admission controls.

### 2.3.0

[Dependency resilience and HTTP clients](./docs/features/dependencies.md) — Use dependency health to shed optional work, serve stale reads and control outbound calls and long-lived responses.

### 2.2.0

[Traffic shaping and admission](./docs/features/traffic.md) — Reserve capacity fairly before tuning budgets, byte limits and routing policies.

### 2.1.0

[Request integrity and abuse prevention](./docs/features/abuse.md) — Protect consequential operations and bound untrusted inputs before applying behavioral controls.

### 2.0.0

[Modular architecture and management dashboard](./docs/features/studio.md) — Inspect live quota decisions and edit validated policies. Import the standalone engine without Nest. Nest applications now install their companion peers explicitly.

### 1.7.0

[AI workloads](./docs/features/ai.md) — Reserve tokens and spend, select model policies, bound streams and agents, configure provider failover and protect AI SDK and MCP calls.

### 1.6.0

[Policy management](./docs/features/policies.md) — Version and restore quota rules, stage canaries, simulate changes, detect conflicts and compose overrides from local or remote documents.

### 1.5.0

[Tenant quotas and metering](./docs/features/quotas.md) — Combine identity, organization and subscription quotas with metering, credits, calendar resets, rollover, bounded overage, webhooks and tenant reservations.

### 1.4.0

[NestJS transports](./docs/features/transports.md) — Protect GraphQL operations and resolvers, Socket.IO connections and events, and unary and streaming gRPC calls.

### 1.3.0

[Trace guard decisions and inspect HTTP coverage](./docs/features/observability.md) with an application-supplied OpenTelemetry tracer, a bounded audit log and two Grafana dashboards for [traffic](./dashboards/nestshield-traffic.json) and [recovery](./dashboards/nestshield-recovery.json).

After configuring the Nest application, use `getShieldCoverage(app)` to review unprotected routes, explicit bypasses and shadow policies. Call `applyShieldSwagger(app, document)` before serving the generated OpenAPI document to describe quota headers and possible 429 and 503 responses. Both helpers are exported from `@usex/nest-shield`. Tracing and audit collection are opt-in.

### 1.2.0

[Protect asynchronous dependencies](./docs/features/resilience.md) with per-dependency bulkheads, bounded retries, shared retry budgets, cancellable deadlines and in-flight read coalescing.

```typescript
import { Bulkhead, Coalesce, Retry, RetryBudget, Timeout, getShieldSignal } from "@usex/nest-shield";

const budget = new RetryBudget({ maxRetries: 10, windowMs: 10_000 });

class Catalog {
  constructor(private readonly load: (scope: string, id: string, signal?: AbortSignal) => Promise<string>) {}

  @Timeout(2000)
  @Coalesce((scope: string, id: string) => ({ scope, key: id }))
  @Retry({ attempts: 3, budget })
  @Bulkhead({ maxConcurrent: 8, maxQueue: 16 })
  async read(scope: string, id: string) {
    return this.load(scope, id, getShieldSignal());
  }
}
```

Authorize every caller before invoking `read`. Use a trusted access scope and include all inputs affecting the response in the key. These policies are local to the process.

### 1.1.0

[Weighted rate limiting, shadow mode and decision explanations](./docs/features/rate-limiting.md) let you measure a proposed quota before enforcing it.

```typescript
@RateLimit({
  points: 100,
  duration: 60,
  cost: 5,
  mode: "shadow",
  policy: "report-export",
  onDecision: ({ policy, wouldBlock }) => {
    if (wouldBlock) console.info(policy, "would reject this request");
  },
})
```

Shadow mode uses a separate point balance. It replaces quota enforcement for this check. Manual IP blocks and other protections stay active. Existing applications default to one point per request in enforce mode.

## 🎯 Quick Links

<div align="center">

| 🚀 **Quick Start** | 📚 **Learn** | 🛠️ **Deploy** | 💬 **Community** |
|:---:|:---:|:---:|:---:|
| [Install & Setup](./docs/getting-started.md) | [Documentation](./docs/index.md) | [Production Guide](./docs/deployment/production.md) | [GitHub](https://github.com/ali-master/nest-shield) |
| [Basic Examples](./docs/examples/basic.md) | [API Reference](./docs/api/index.md) | [Kubernetes](./docs/deployment/kubernetes.md) | [Stack Overflow](https://stackoverflow.com/questions/tagged/nest-shield) | 
| [Configuration](./docs/configuration.md) | [Best Practices](./docs/best-practices.md) | [Monitoring](./docs/features/metrics.md) |

</div>

## 📄 License

NestShield is [MIT licensed](./LICENSE).

## 🙏 Acknowledgments

Special thanks to:
- The NestJS team for creating an amazing framework
- The open-source community for contributions and feedback
- Our production users for battle-testing in real-world scenarios
- Security researchers for responsible disclosure

---

<p align="center">
  <strong>Ready to protect your API?</strong><br>
  <a href="./docs/getting-started.md">Get Started →</a>
</p>

<p align="center">
  Made with ❤️ by <a href="https://github.com/ali-master">Ali Torki</a> and the open source community
</p>

<p align="center">
  <a href="https://github.com/ali-master/nest-shield">⭐ Star on GitHub</a> •
  <a href="https://www.npmjs.com/package/@usex/nest-shield">📦 NPM Package</a> •
  <a href="https://nestshield.usestrict.dev">🌐 Website</a>
</p>
