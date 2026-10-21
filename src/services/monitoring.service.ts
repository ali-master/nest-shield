import { Logger, Injectable, Inject } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { SchedulerRegistry, Interval } from "@nestjs/schedule";
import { MetricsService } from "./metrics.service.js";
import { ShieldLoggerService } from "./shield-logger.service.js";
import type { IStorageAdapter } from "../storage/base-storage.adapter.js";
import { DI_TOKENS, STORAGE_ADAPTER } from "../core/di-tokens.js";

import { MetricType } from "../metrics/interfaces/metrics.interface.js";
import type { IHistogramMetric } from "../metrics/interfaces/metrics.interface.js";
import type { BaseMetricsCollector } from "../metrics/collectors/base.collector.js";
import type { OverloadService } from "./overload.service.js";

export interface SystemMetrics {
  timestamp: Date;
  cpu: {
    usage: number;
    loadAverage: number[];
  };
  memory: {
    total: number;
    used: number;
    free: number;
    usage: number;
  };
  network: {
    available: boolean;
    bytesIn: number | null;
    bytesOut: number | null;
    connectionsActive: number | null;
  };
  process: {
    pid: number;
    uptime: number;
    memoryUsage: NodeJS.MemoryUsage;
    cpuUsage: NodeJS.CpuUsage;
  };
  shield: {
    requestsTotal: number;
    requestsBlocked: number;
    averageResponseTime: number;
    errorRate: number;
    activeConnections: number;
  };
}

export interface ServiceHealth {
  service: string;
  status: "healthy" | "degraded" | "unhealthy";
  responseTime: number;
  lastCheck: Date;
  details: Record<string, any>;
  error?: string;
}

export interface Alert {
  id: string;
  type: "performance" | "security" | "availability" | "anomaly";
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  message: string;
  timestamp: Date;
  resolved: boolean;
  resolvedAt?: Date;
  metadata: Record<string, any>;
}

@Injectable()
export class MonitoringService {
  private readonly logger = new Logger(MonitoringService.name);
  private systemMetricsHistory: SystemMetrics[] = [];
  private serviceHealthCache = new Map<string, ServiceHealth>();
  private activeAlerts = new Map<string, Alert>();
  private readonly maxHistorySize = 1000;
  private previousCpuUsage = process.cpuUsage();
  private previousCpuSampleAt = performance.now();

  constructor(
    private readonly eventEmitter: EventEmitter2,
    private readonly metricsService: MetricsService,
    private readonly shieldLogger: ShieldLoggerService,
    private readonly schedulerRegistry: SchedulerRegistry,
    @Inject(STORAGE_ADAPTER) private readonly storage: IStorageAdapter,
    @Inject(DI_TOKENS.OVERLOAD_SERVICE) private readonly overload: OverloadService,
  ) {}

  /**
   * Collect comprehensive system metrics
   */
  async collectSystemMetrics(): Promise<SystemMetrics> {
    const timestamp = new Date();

    // CPU metrics
    const cpuUsage = process.cpuUsage();
    const sampleAt = performance.now();
    const cpuPercent =
      (cpuUsage.user -
        this.previousCpuUsage.user +
        (cpuUsage.system - this.previousCpuUsage.system)) /
      (Math.max(1, sampleAt - this.previousCpuSampleAt) * 10);
    this.previousCpuUsage = cpuUsage;
    this.previousCpuSampleAt = sampleAt;
    const os = await import("os");
    const loadAverage = os.loadavg();

    // Memory metrics
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;
    const memoryUsage = (usedMemory / totalMemory) * 100;

    // Process metrics
    const processMemory = process.memoryUsage();
    const processUptime = process.uptime();

    // Network metrics (simplified - in real implementation, you'd use network monitoring)
    const networkMetrics = await this.getNetworkMetrics();

    // Shield-specific metrics
    const shieldMetrics = await this.getShieldMetrics();

    const metrics: SystemMetrics = {
      timestamp,
      cpu: {
        usage: cpuPercent, // Percentage of one CPU core over the sampling interval
        loadAverage,
      },
      memory: {
        total: totalMemory,
        used: usedMemory,
        free: freeMemory,
        usage: memoryUsage,
      },
      network: networkMetrics,
      process: {
        pid: process.pid,
        uptime: processUptime,
        memoryUsage: processMemory,
        cpuUsage,
      },
      shield: shieldMetrics,
    };

    // Store metrics in history
    this.systemMetricsHistory.push(metrics);
    if (this.systemMetricsHistory.length > this.maxHistorySize) {
      this.systemMetricsHistory.shift();
    }

    // Store in external storage for persistence
    await this.storage.set(
      `metrics:system:${timestamp.getTime()}`,
      JSON.stringify(metrics),
      3600, // 1 hour TTL
    );

    // Emit real-time metrics event
    this.eventEmitter.emit("metrics.system.updated", metrics);

    return metrics;
  }

  /**
   * Get current system metrics
   */
  getCurrentMetrics(): SystemMetrics | null {
    return this.systemMetricsHistory[this.systemMetricsHistory.length - 1] || null;
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(limit?: number): SystemMetrics[] {
    if (limit) {
      return this.systemMetricsHistory.slice(-limit);
    }
    return [...this.systemMetricsHistory];
  }

  /**
   * Monitor service health
   */
  async checkServiceHealth(
    serviceName: string,
    healthCheckFn: () => Promise<any>,
  ): Promise<ServiceHealth> {
    const startTime = Date.now();

    try {
      const result = await Promise.race([
        healthCheckFn(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Health check timeout")), 5000),
        ),
      ]);

      const responseTime = Date.now() - startTime;
      const health: ServiceHealth = {
        service: serviceName,
        status: responseTime > 1000 ? "degraded" : "healthy",
        responseTime,
        lastCheck: new Date(),
        details: result || {},
      };

      this.serviceHealthCache.set(serviceName, health);

      // Store in external storage
      await this.storage.set(
        `health:${serviceName}`,
        JSON.stringify(health),
        300, // 5 minutes TTL
      );

      this.eventEmitter.emit("health.service.updated", health);

      return health;
    } catch (error) {
      const responseTime = Date.now() - startTime;
      const health: ServiceHealth = {
        service: serviceName,
        status: "unhealthy",
        responseTime,
        lastCheck: new Date(),
        details: {},
        error: error.message,
      };

      this.serviceHealthCache.set(serviceName, health);
      this.eventEmitter.emit("health.service.updated", health);

      return health;
    }
  }

  /**
   * Get all service health statuses
   */
  getAllServiceHealth(): ServiceHealth[] {
    return Array.from(this.serviceHealthCache.values());
  }

  /**
   * Create and manage alerts
   */
  async createAlert(alert: Omit<Alert, "id" | "timestamp" | "resolved">): Promise<Alert> {
    const fullAlert: Alert = {
      ...alert,
      id: this.generateAlertId(),
      timestamp: new Date(),
      resolved: false,
    };

    this.activeAlerts.set(fullAlert.id, fullAlert);

    // Store in external storage
    await this.storage.set(
      `alert:${fullAlert.id}`,
      JSON.stringify(fullAlert),
      86400, // 24 hours TTL
    );

    // Log the alert
    this.shieldLogger.warn(`Alert created: ${fullAlert.title}`, {
      alertId: fullAlert.id,
      metadata: {
        severity: fullAlert.severity,
        type: fullAlert.type,
        alertMetadata: fullAlert.metadata,
      },
    });

    this.eventEmitter.emit("alert.created", fullAlert);

    return fullAlert;
  }

  /**
   * Resolve an alert
   */
  async resolveAlert(alertId: string): Promise<void> {
    const alert = this.activeAlerts.get(alertId);
    if (alert && !alert.resolved) {
      alert.resolved = true;
      alert.resolvedAt = new Date();

      await this.storage.set(
        `alert:${alertId}`,
        JSON.stringify(alert),
        86400, // 24 hours TTL
      );

      this.shieldLogger.info(`Alert resolved: ${alert.title}`, {
        alertId,
        metadata: {
          resolvedAt: alert.resolvedAt,
        },
      });

      this.eventEmitter.emit("alert.resolved", alert);
    }
  }

  /**
   * Get active alerts
   */
  getActiveAlerts(): Alert[] {
    return Array.from(this.activeAlerts.values()).filter((alert) => !alert.resolved);
  }

  /**
   * Get all alerts (including resolved)
   */
  getAllAlerts(): Alert[] {
    return Array.from(this.activeAlerts.values());
  }

  /**
   * Analyze metrics for anomalies and create alerts
   */
  async analyzeMetricsForAnomalies(metrics: SystemMetrics): Promise<void> {
    const alerts: Omit<Alert, "id" | "timestamp" | "resolved">[] = [];

    // CPU usage alert
    if (metrics.cpu.usage > 80) {
      alerts.push({
        type: "performance",
        severity: metrics.cpu.usage > 95 ? "critical" : "high",
        title: "High CPU Usage",
        message: `CPU usage is at ${metrics.cpu.usage.toFixed(1)}%`,
        metadata: { cpuUsage: metrics.cpu.usage },
      });
    }

    // Memory usage alert
    if (metrics.memory.usage > 85) {
      alerts.push({
        type: "performance",
        severity: metrics.memory.usage > 95 ? "critical" : "high",
        title: "High Memory Usage",
        message: `Memory usage is at ${metrics.memory.usage.toFixed(1)}%`,
        metadata: { memoryUsage: metrics.memory.usage },
      });
    }

    // Response time alert
    if (metrics.shield.averageResponseTime > 1000) {
      alerts.push({
        type: "performance",
        severity: metrics.shield.averageResponseTime > 2000 ? "high" : "medium",
        title: "High Response Time",
        message: `Average response time is ${metrics.shield.averageResponseTime}ms`,
        metadata: { responseTime: metrics.shield.averageResponseTime },
      });
    }

    // Error rate alert
    if (metrics.shield.errorRate > 5) {
      alerts.push({
        type: "availability",
        severity: metrics.shield.errorRate > 10 ? "critical" : "high",
        title: "High Error Rate",
        message: `Error rate is at ${metrics.shield.errorRate.toFixed(1)}%`,
        metadata: { errorRate: metrics.shield.errorRate },
      });
    }

    // Create alerts
    for (const alertData of alerts) {
      await this.createAlert(alertData);
    }
  }

  /**
   * Get comprehensive monitoring dashboard data
   */
  async getDashboardData(): Promise<{
    systemMetrics: SystemMetrics | null;
    serviceHealth: ServiceHealth[];
    activeAlerts: Alert[];
    performance: {
      requestsPerMinute: number;
      averageResponseTime: number;
      errorRate: number;
      throughput: number;
    };
    trends: {
      cpuTrend: number[];
      memoryTrend: number[];
      responseTrend: number[];
    };
  }> {
    const currentMetrics = this.getCurrentMetrics();
    const recentHistory = this.getMetricsHistory(60); // Last 60 data points

    // Calculate performance metrics
    const performance = {
      requestsPerMinute: currentMetrics?.shield.requestsTotal || 0,
      averageResponseTime: currentMetrics?.shield.averageResponseTime || 0,
      errorRate: currentMetrics?.shield.errorRate || 0,
      throughput: currentMetrics?.shield.requestsTotal || 0,
    };

    // Calculate trends
    const trends = {
      cpuTrend: recentHistory.map((m) => m.cpu.usage),
      memoryTrend: recentHistory.map((m) => m.memory.usage),
      responseTrend: recentHistory.map((m) => m.shield.averageResponseTime),
    };

    return {
      systemMetrics: currentMetrics,
      serviceHealth: this.getAllServiceHealth(),
      activeAlerts: this.getActiveAlerts(),
      performance,
      trends,
    };
  }

  /**
   * Start automated monitoring
   */
  @Interval(30000) // Every 30 seconds
  async performSystemMonitoring(): Promise<void> {
    try {
      const metrics = await this.collectSystemMetrics();
      await this.analyzeMetricsForAnomalies(metrics);
    } catch (error) {
      this.logger.error("Error during system monitoring", error);
    }
  }

  /**
   * Health check for common services
   */
  @Interval(60000) // Every minute
  async performHealthChecks(): Promise<void> {
    const healthChecks = [
      {
        name: "shield-storage",
        check: async () => {
          await this.storage.get("health:probe");
          return { status: "responsive" };
        },
      },
    ];

    for (const healthCheck of healthChecks) {
      try {
        await this.checkServiceHealth(healthCheck.name, healthCheck.check);
      } catch (error) {
        this.logger.error(`Health check failed for ${healthCheck.name}`, error);
      }
    }
  }

  /** Reports unsupported process-network counters explicitly instead of fabricating observations. */
  private async getNetworkMetrics(): Promise<SystemMetrics["network"]> {
    return { available: false, bytesIn: null, bytesOut: null, connectionsActive: null };
  }

  /** Summarizes actual protection observations, including labeled routes, for the monitoring API. */
  private async getShieldMetrics(): Promise<SystemMetrics["shield"]> {
    const collector = this.metricsService.getCollector() as Partial<BaseMetricsCollector>;
    const metrics = Array.from(collector.getMetrics?.().values() ?? []);
    const prefix = this.metricsService.getConfiguration().prefix || "nest_shield";
    const total = (name: string): number =>
      metrics
        .filter((metric) => metric.name === `${prefix}_${name}`)
        .reduce((sum, metric) => sum + metric.value, 0);
    const allowed = total("shield_requests_allowed");
    const blocked = total("shield_requests_rejected");
    const timings = metrics.filter(
      (metric): metric is IHistogramMetric =>
        metric.type === MetricType.HISTOGRAM &&
        metric.name === `${prefix}_shield_priority_processing_time`,
    );
    const count = timings.reduce((sum, metric) => sum + (metric.count ?? 0), 0);
    return {
      requestsTotal: allowed + blocked,
      requestsBlocked: blocked,
      averageResponseTime: count
        ? timings.reduce((sum, metric) => sum + (metric.sum ?? 0), 0) / count
        : 0,
      errorRate: allowed + blocked ? blocked / (allowed + blocked) : 0,
      activeConnections: this.overload.getStatus().currentRequests,
    };
  }

  private generateAlertId(): string {
    return `alert_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }
}
