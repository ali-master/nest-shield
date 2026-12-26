# NestShield Documentation

<p align="center">
  <img src="../assets/logo.svg" alt="NestShield Logo" width="200">
</p>

<p align="center">
  <strong>Enterprise-Grade Protection for NestJS Applications</strong><br>
  <em>Comprehensive security, reliability, and performance management for your APIs</em>
</p>

## 📚 Documentation Overview

Welcome to the NestShield documentation! This comprehensive guide will help you protect your NestJS applications with enterprise-grade security features.

### 🚀 Quick Navigation

#### Getting Started
- [**Installation & Setup**](./getting-started.md) - Get NestShield up and running in minutes
- [**Basic Usage**](./basic-usage.md) - Learn the fundamentals
- [**Examples**](./examples/index.md) - Real-world implementation examples

#### Core Features
- [**Verification for 3.1.0 through 4.0.0**](./release-verification-3.1-4.0.md) - Integration scope, test results and 100 commit pairs.
- [**3.1.0 · Unified Protection Engine**](./features/unified.md) - Features 191–200.
- [**3.2.0 · Distributed Consistency**](./features/consistency.md) - Features 201–210.
- [**3.3.0 · Production Reliability**](./features/reliability.md) - Features 211–218.
- [**3.4.0 · Advanced API Security**](./features/request-security.md) - Features 219–226.
- [**3.5.0 · Enterprise Quota & Billing**](./features/billing.md) - Features 227–234.
- [**3.6.0 · Intelligent Traffic Management**](./features/traffic-management.md) - Features 235–242.
- [**3.7.0 · Observability & Diagnostics**](./features/diagnostics.md) - Features 243–250.
- [**3.8.0 · Storage & Infrastructure**](./features/backends.md) - Features 251–258.
- [**3.9.0 · AI & Agent Protection**](./features/agent-protection.md) - Features 259–266.
- [**3.10.0 · Cloud & Service Mesh**](./features/mesh.md) - Features 267–272.
- [**3.11.0 · Developer Experience**](./features/dx.md) - Features 273–278.
- [**3.12.0 · Governance & Compliance**](./features/governance.md) - Features 279–284.
- [**4.0.0 · Universal Protection Platform**](./features/universal.md) - Features 285–290.
- [**Request integrity and abuse prevention**](./features/abuse.md) - Protect consequential operations and bound untrusted inputs before applying behavioral controls.
- [**Traffic shaping and admission**](./features/traffic.md) - Reserve capacity fairly before tuning budgets, byte limits and routing policies.
- [**Dependency resilience and HTTP clients**](./features/dependencies.md) - Use dependency health to shed optional work, serve stale reads and control outbound calls and long-lived responses.
- [**Messaging and database capacity**](./features/workers.md) - Protect message handlers, workers, queries and connections with the shared admission controls.
- [**Operational insights**](./features/operations.md) - Measure reliability, inspect decisions, investigate correlated failures and estimate future capacity and avoided costs.
- [**Distributed protection**](./features/distributed.md) - 2.7.0
- [**Advanced rate limiting**](./features/algorithms.md) - 2.8.0
- [**Reliable delivery and persistence**](./features/delivery.md) - 2.9.0
- [**Advanced resilience**](./features/recovery.md) - 2.10.0
- [**API security**](./features/api-security.md) - 2.11.0
- [**Enterprise policy management**](./features/policy-operations.md) - 2.12.0
- [**Advanced observability**](./features/telemetry.md) - 2.13.0
- [**Database protection**](./features/databases.md) - 2.14.0
- [**Event-driven architecture**](./features/events.md) - 2.15.0
- [**AI gateway and agent security**](./features/ai-gateway.md) - 2.16.0
- [**Adaptive intelligence**](./features/learning.md) - 2.17.0
- [**Cloud native and Kubernetes**](./features/kubernetes.md) - 2.18.0
- [**Developer experience**](./features/developer-tools.md) - 2.19.0
- [**Modular architecture and control plane**](./features/platform.md) - 3.0.0
- [**Testing, setup and migration**](./features/tooling.md) - Make policies reproducible under test, then automate diagnosis, installation, linting and migration.
- [**Release checks for 2.7.0 through 3.0.0**](./release-verification-2.7-3.0.md) - Review all 100 implementation and test pairs, candidate results and integration limits.
- [**Release checks for 2.1.0 through 2.6.0**](./release-verification-2.x.md) - Review all 46 implementation and test pairs, package checks and integration limits.
- [**Release checks and feature commits**](./release-verification.md) - Review local candidates from 1.4.0 through 2.0.0 and the Policy Studio preview.
- [**NestJS transports**](./features/transports.md) - Protect GraphQL operations and resolvers, Socket.IO connections and events, and unary and streaming gRPC calls.
- [**Tenant quotas and metering**](./features/quotas.md) - Combine identity, organization and subscription quotas with metering, credits, calendar resets, rollover, bounded overage, webhooks and tenant reservations.
- [**Policy management**](./features/policies.md) - Version and restore quota rules, stage canaries, simulate changes, detect conflicts and compose overrides from local or remote documents.
- [**AI workloads**](./features/ai.md) - Reserve tokens and spend, select model policies, bound streams and agents, configure provider failover and protect AI SDK and MCP calls.
- [**Modular architecture and management dashboard**](./features/studio.md) - Inspect live quota decisions and edit validated policies. Import the standalone engine without Nest. Nest applications now install their companion peers explicitly.
- [**Observability and API documentation**](./features/observability.md) - Trace guard decisions, monitor quotas, audit policy changes, generate Swagger responses and inspect route coverage
- [**Resilience policies**](./features/resilience.md) - Isolate dependencies, retry safely, cancel work and share authorized reads
- [**Rate Limiting**](./features/rate-limiting.md) - Control request rates and prevent abuse
- [**Throttling**](./features/throttling.md) - Manage request frequency
- [**Circuit Breaker**](./features/circuit-breaker.md) - Prevent cascade failures
- [**Overload Protection**](./features/overload-protection.md) - Handle traffic spikes gracefully

#### Advanced Features
- [**Anomaly Detection**](./anomaly-detection/index.md) - AI-powered threat detection
- [**Metrics & Monitoring**](./features/metrics.md) - Comprehensive observability
- [**Distributed Systems**](./features/distributed.md) - Multi-instance coordination
- [**Custom Strategies**](./advanced/custom-strategies.md) - Extend NestShield

#### Configuration & Deployment
- [**Configuration Guide**](./configuration.md) - Detailed configuration options
- [**Storage Backends**](./storage/index.md) - Redis, Memcached, and more
- [**Production Deployment**](./deployment/production.md) - Best practices for production
- [**Performance Tuning**](./deployment/performance.md) - Optimization strategies

#### Reference
- [**API Reference**](./api/index.md) - Complete API documentation
- [**Decorators**](./api/decorators.md) - All available decorators
- [**Services**](./api/services.md) - Service APIs
- [**Interfaces**](./api/interfaces.md) - TypeScript interfaces

#### Resources
- [**Troubleshooting**](./troubleshooting.md) - Common issues and solutions
- [**Migration Guide**](./migration.md) - Upgrading from older versions
- [**FAQ**](./faq.md) - Frequently asked questions
- [**Contributing**](./contributing.md) - How to contribute

## 🎯 What is NestShield?

NestShield is a comprehensive protection system for NestJS applications that provides:

### 🛡️ **Protection Features**
- **Rate Limiting**: Prevent API abuse and enforce usage quotas
- **Throttling**: Control request frequency per client
- **Circuit Breaker**: Stop cascading failures in distributed systems
- **Overload Protection**: Gracefully handle traffic spikes
- **Anomaly Detection**: AI-powered threat identification

### 📊 **Monitoring & Analytics**
- **Real-time Metrics**: Track performance and security events
- **Multiple Backends**: Prometheus, StatsD, CloudWatch, Datadog
- **Custom Dashboards**: Build your own monitoring solutions
- **Alert Integration**: Slack, email, webhook notifications

### 🚀 **Enterprise Ready**
- **Distributed Support**: Redis/Memcached for multi-instance deployments
- **High Performance**: Minimal overhead, optimized algorithms
- **Production Tested**: Battle-tested in high-traffic environments
- **TypeScript First**: Full type safety and IntelliSense support

## 💡 Why NestShield?

### The Problem
Modern APIs face numerous challenges:
- DDoS attacks and abuse
- Unpredictable traffic spikes
- Cascading failures in microservices
- Resource exhaustion
- Compliance requirements

### The Solution
NestShield provides a unified solution:
```typescript
@Controller('api')
@Shield({
  rateLimit: { points: 1000, duration: 3600 },
  circuitBreaker: { timeout: 5000 },
  overload: { maxConcurrentRequests: 100 }
})
export class ApiController {
  // Your API is now protected! 🛡️
}
```

## 🏗️ Architecture Overview

```mermaid
graph TB
    Client[Client Request] --> Guard[Shield Guard]
    Guard --> RateLimit[Rate Limiter]
    Guard --> Throttle[Throttle Control]
    Guard --> Circuit[Circuit Breaker]
    Guard --> Overload[Overload Manager]
    
    RateLimit --> Storage[(Storage Backend)]
    Throttle --> Storage
    Circuit --> Metrics[Metrics Collector]
    Overload --> Queue[Request Queue]
    
    Storage --> Response[Protected Response]
    Metrics --> Monitoring[Monitoring System]
```

## 🚦 Quick Start

### 1. Installation
```bash
npm install @usex/nest-shield
# or
npm install @usex/nest-shield
# or
yarn add @usex/nest-shield
# or
pnpm add @usex/nest-shield
```

### 2. Basic Setup
```typescript
import { Module } from '@nestjs/common';
import { ShieldModule } from '@usex/nest-shield';

@Module({
  imports: [
    ShieldModule.forRoot({
      global: { enabled: true },
      rateLimit: {
        enabled: true,
        points: 100,
        duration: 60
      }
    })
  ]
})
export class AppModule {}
```

### 3. Protect Your Endpoints
```typescript
@Controller('users')
export class UserController {
  @Get()
  @RateLimit({ points: 10, duration: 60 })
  findAll() {
    return this.userService.findAll();
  }
}
```

## 📖 Documentation Structure

Our documentation is organized to help you find information quickly:

### For New Users
1. Start with [Getting Started](./getting-started.md)
2. Review [Basic Usage](./basic-usage.md)
3. Explore [Examples](./examples/index.md)

### For Integration
1. Check [Configuration Guide](./configuration.md)
2. Choose your [Storage Backend](./storage/index.md)
3. Set up [Monitoring](./features/metrics.md)

### For Production
1. Read [Production Deployment](./deployment/production.md)
2. Configure [Performance Tuning](./deployment/performance.md)
3. Set up [Anomaly Detection](./anomaly-detection/index.md)

### For Advanced Users
1. Build [Custom Strategies](./advanced/custom-strategies.md)
2. Implement [Custom Metrics](./advanced/custom-metrics.md)
3. Create [Custom Storage](./advanced/custom-storage.md)

## 🤝 Community & Support

### Get Help
- 📖 [Documentation](https://github.com/ali-master/nest-shield/docs)
- 🐛 [Issue Tracker](https://github.com/ali-master/nest-shield/issues)
- 📧 [Email Support](mailto:ali_4286@live.com)

### Contributing
We welcome contributions! See our [Contributing Guide](./contributing.md) to get started.

## 📄 License

NestShield is [MIT licensed](../LICENSE).

---

<p align="center">
  Made with ❤️ by the Ali Torki<br>
  <a href="https://github.com/ali-master/nest-shield">GitHub</a> •
  <a href="https://www.npmjs.com/package/@usex/nest-shield">NPM</a> •
  <a href="https://nestshield.usestrict.dev">Website</a>
</p>
