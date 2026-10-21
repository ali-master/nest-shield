import type { OnModuleDestroy } from "@nestjs/common";
import { setTimeout as delay } from "node:timers/promises";
import { deliverNotification, NotificationDeliveryError } from "./notification-transport.js";
import { evaluateExpression } from "../../common/utils/expression.util.js";
import { Logger, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { IAnomaly } from "../interfaces/anomaly.interface.js";
import { AnomalySeverity } from "../interfaces/anomaly.interface.js";
import type {
  IEscalationPolicy,
  IAnomalyAlert,
  IAlertRule,
  INotification,
  IEscalationLevel,
} from "../interfaces/alert.interface.js";
import {
  NotificationStatus,
  NotificationChannel,
  ContentFormat,
  AlertStatus,
} from "../interfaces/alert.interface.js";
import { v4 as uuidv4 } from "uuid";

export interface INotificationChannel {
  type: NotificationChannel;
  config: Record<string, any>;
  enabled?: boolean;
}

export interface IAlertingServiceConfig {
  enabled: boolean;
  channels: INotificationChannel[];
  escalationPolicy: IEscalationPolicy;
  suppressionRules?: ISimpleSuppressionRule[];
  rateLimiting?: {
    maxAlertsPerMinute: number;
    maxAlertsPerHour: number;
  };
  autoAcknowledgment?: {
    enabled: boolean;
    timeoutMinutes: number;
  };
}

export interface ISimpleSuppressionRule {
  id: string;
  name: string;
  condition: string;
  enabled: boolean;
  validFrom?: Date;
  validTo?: Date;
  reason: string;
}

@Injectable()
export class AlertingService implements OnModuleDestroy {
  private readonly escalationTimers = new Map<string, Set<ReturnType<typeof setTimeout>>>();
  private readonly deliveries = new Map<string, Set<AbortController>>();
  private stopped = false;
  private readonly logger = new Logger(AlertingService.name);
  private alerts: Map<string, IAnomalyAlert> = new Map();
  private alertRules: Map<string, IAlertRule> = new Map();
  private suppressionRules: Map<string, ISimpleSuppressionRule> = new Map();
  private alertHistory: IAnomalyAlert[] = [];
  private config: IAlertingServiceConfig;
  private alertCounts = {
    lastMinute: { count: 0, timestamp: Date.now() },
    lastHour: { count: 0, timestamp: Date.now() },
  };

  constructor(private readonly eventEmitter: EventEmitter2) {
    // Default configuration
    this.config = {
      enabled: true,
      channels: [],
      escalationPolicy: {
        id: "default",
        name: "Default Escalation",
        description: "Default escalation policy",
        enabled: true,
        levels: [
          {
            level: 1,
            delay: 0,
            recipients: [],
            channels: [NotificationChannel.LOG],
            stopEscalation: false,
          },
          {
            level: 2,
            delay: 5, // 5 minutes
            recipients: [],
            channels: [NotificationChannel.WEBHOOK],
            stopEscalation: false,
          },
          {
            level: 3,
            delay: 10, // 10 minutes after level 2
            recipients: [],
            channels: [NotificationChannel.EMAIL],
            stopEscalation: true,
          },
        ],
        repeat: false,
        repeatInterval: 0,
      },
      rateLimiting: {
        maxAlertsPerMinute: 10,
        maxAlertsPerHour: 100,
      },
      autoAcknowledgment: {
        enabled: true,
        timeoutMinutes: 60,
      },
    };
  }

  configure(config: Partial<IAlertingServiceConfig>): void {
    this.config = { ...this.config, ...config };
    this.logger.log(`Alerting service configured with ${this.config.channels.length} channels`);
  }

  async processAnomaly(anomaly: IAnomaly): Promise<IAnomalyAlert | null> {
    if (!this.config.enabled || this.stopped) {
      return null;
    }

    // Check suppression rules
    if (this.isAnomalySuppressed(anomaly)) {
      this.logger.debug(`Anomaly ${anomaly.id} suppressed by rules`);
      return null;
    }

    const alertRule = this.findMatchingAlertRule(anomaly);
    if (!alertRule || !this.isWithinRateLimit()) return null;

    // Create alert
    const alert = this.createAlert(anomaly, alertRule);
    this.alerts.set(alert.id, alert);
    this.alertHistory.push(alert);

    // Trigger notifications
    await this.triggerNotifications(alert);

    // Schedule escalations
    this.scheduleEscalations(alert);

    // Emit event for external systems
    this.eventEmitter.emit("anomaly.alert.created", alert);

    this.logger.log(`Alert ${alert.id} created for anomaly ${anomaly.id}`);
    return alert;
  }

  private isAnomalySuppressed(anomaly: IAnomaly): boolean {
    for (const rule of this.suppressionRules.values()) {
      if (!rule.enabled) continue;

      const now = new Date();
      if (rule.validFrom && now < rule.validFrom) continue;
      if (rule.validTo && now > rule.validTo) continue;

      try {
        // Simple expression evaluation - in production, use a proper expression engine
        const context = {
          severity: anomaly.severity,
          type: anomaly.type,
          metric: anomaly.context.metric,
          score: anomaly.score,
          ...anomaly.data.metadata,
        };

        if (this.evaluateCondition(rule.condition, context)) {
          return true;
        }
      } catch (error) {
        this.logger.error(`Error evaluating suppression rule ${rule.id}: ${error.message}`);
      }
    }

    return false;
  }

  private isWithinRateLimit(): boolean {
    const now = Date.now();
    const oneMinute = 60 * 1000;
    const oneHour = 60 * 60 * 1000;

    // Reset counters if time window has passed
    if (now - this.alertCounts.lastMinute.timestamp > oneMinute) {
      this.alertCounts.lastMinute = { count: 0, timestamp: now };
    }
    if (now - this.alertCounts.lastHour.timestamp > oneHour) {
      this.alertCounts.lastHour = { count: 0, timestamp: now };
    }

    // Check limits
    if (this.alertCounts.lastMinute.count >= this.config.rateLimiting!.maxAlertsPerMinute) {
      return false;
    }
    if (this.alertCounts.lastHour.count >= this.config.rateLimiting!.maxAlertsPerHour) {
      return false;
    }

    // Increment counters
    this.alertCounts.lastMinute.count++;
    this.alertCounts.lastHour.count++;

    return true;
  }

  private findMatchingAlertRule(anomaly: IAnomaly): IAlertRule | null {
    for (const rule of this.alertRules.values()) {
      if (!rule.enabled) continue;

      // Check severity threshold from metadata
      if (
        rule.metadata?.severityThreshold &&
        !this.meetsSeveityThreshold(anomaly.severity, rule.metadata.severityThreshold)
      ) {
        continue;
      }

      // Check metric patterns from metadata
      if (rule.metadata?.metricPatterns?.length > 0) {
        const matchesPattern = rule.metadata.metricPatterns.some((pattern: string) =>
          new RegExp(pattern).test(anomaly.context.metric),
        );
        if (!matchesPattern) continue;
      }

      // Check anomaly types from metadata
      if (
        rule.metadata?.anomalyTypes?.length > 0 &&
        !rule.metadata.anomalyTypes.includes(anomaly.type)
      ) {
        continue;
      }

      return rule;
    }

    return null;
  }

  private meetsSeveityThreshold(severity: string, threshold: string): boolean {
    const severityOrder = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
    const severityIndex = severityOrder.indexOf(severity.toUpperCase());
    const thresholdIndex = severityOrder.indexOf(threshold.toUpperCase());
    return severityIndex >= thresholdIndex;
  }

  private createAlert(anomaly: IAnomaly, alertRule: IAlertRule): IAnomalyAlert {
    return {
      id: uuidv4(),
      anomaly,
      alertRule,
      status: AlertStatus.OPEN,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      escalations: [],
      notifications: [],
      suppressions: [],
      metadata: {
        source: "AlertingService",
        version: "1.0.0",
      },
    };
  }

  private async triggerNotifications(alert: IAnomalyAlert): Promise<void> {
    const level = this.config.escalationPolicy.levels[0];
    const channels = alert.alertRule.notificationChannels.length
      ? (alert.alertRule.notificationChannels as NotificationChannel[])
      : level?.channels || [];
    for (const channel of channels) {
      await this.sendNotification(
        alert,
        channel,
        level?.recipients.map((r) => r.contact || r.id) || [],
      );
    }
  }

  /** Records each recipient separately; failures never masquerade as successful sends. */
  private async sendNotification(
    alert: IAnomalyAlert,
    channelType: NotificationChannel,
    recipients: string[],
  ): Promise<void> {
    const channel = this.config.channels.find((c) => c.type === channelType && c.enabled);
    if (!channel || this.stopped || alert.status !== AlertStatus.OPEN) return;
    const config = channel.config || {};
    const targets: string[] =
      channelType === NotificationChannel.EMAIL
        ? recipients.length
          ? recipients
          : config.recipients || []
        : channelType === NotificationChannel.SMS
          ? recipients.length
            ? recipients
            : config.phoneNumbers || []
          : ["system"];
    // Missing destinations must remain visible as failures rather than silently disappearing.
    for (const recipient of Array.isArray(targets) && targets.length
      ? [...new Set(targets)]
      : [""]) {
      const notification: INotification = {
        id: uuidv4(),
        channel: channelType,
        recipient,
        sentAt: 0,
        status: NotificationStatus.PENDING,
        retryCount: 0,
        content: {
          subject: config.subject || "Anomaly Alert",
          body: this.formatAlertMessage(alert),
          format: ContentFormat.TEXT,
        },
        metadata: {},
      };
      alert.notifications.push(notification);
      const controller = new AbortController();
      const active = this.deliveries.get(alert.id) || new Set<AbortController>();
      active.add(controller);
      this.deliveries.set(alert.id, active);
      const retries = config.maxRetries ?? 0;
      const timeout = config.timeoutMs ?? 5000;
      const retryDelay = config.retryDelayMs ?? 250;
      try {
        if (
          !Number.isInteger(retries) ||
          retries < 0 ||
          retries > 5 ||
          !Number.isInteger(timeout) ||
          timeout < 1 ||
          timeout > 60000 ||
          !Number.isInteger(retryDelay) ||
          retryDelay < 0 ||
          retryDelay > 60000
        ) {
          throw new NotificationDeliveryError(
            "Invalid notification timeout or retry configuration",
          );
        }
        for (let attempt = 0; ; attempt++) {
          notification.retryCount = attempt;
          try {
            controller.signal.throwIfAborted();
            if (channelType === NotificationChannel.LOG) {
              this.logger.warn(`ALERT: ${notification.content.body}`);
            } else {
              notification.metadata = await deliverNotification(
                channelType,
                config,
                recipient,
                alert,
                notification.content.body,
                notification.id,
                AbortSignal.any([controller.signal, AbortSignal.timeout(timeout)]),
              );
            }
            notification.status = NotificationStatus.SENT;
            notification.sentAt = Date.now();
            break;
          } catch (error) {
            const retryable = error instanceof NotificationDeliveryError ? error.retryable : true;
            if (!retryable || attempt >= retries || controller.signal.aborted) throw error;
            notification.status = NotificationStatus.RETRYING;
            await delay(retryDelay * (attempt + 1), undefined, { signal: controller.signal });
          }
        }
      } catch (error) {
        notification.status = NotificationStatus.FAILED;
        notification.metadata = {
          error:
            error instanceof NotificationDeliveryError
              ? error.message
              : "Notification transport failed or cancelled",
        };
        this.logger.warn(`Notification ${notification.id} via ${channelType} failed`);
      } finally {
        active.delete(controller);
        if (!active.size) this.deliveries.delete(alert.id);
        alert.updatedAt = Date.now();
      }
      if (this.stopped || alert.status !== AlertStatus.OPEN) break;
    }
  }

  private formatAlertMessage(alert: IAnomalyAlert): string {
    const { anomaly } = alert;
    return `🚨 ANOMALY DETECTED
Metric: ${anomaly.context.metric}
Severity: ${anomaly.severity}
Type: ${anomaly.type}
Score: ${anomaly.score.toFixed(3)}
Value: ${anomaly.actualValue}
Expected: ${anomaly.expectedValue ?? "N/A"}
Deviation: ${anomaly.deviation.toFixed(3)}
Timestamp: ${new Date(anomaly.timestamp).toISOString()}
Description: ${anomaly.description}`;
  }

  /** Schedules cumulative escalation delays and cancels them when an alert is handled. */
  private scheduleEscalations(alert: IAnomalyAlert): void {
    const policy = this.config.escalationPolicy;
    if (!policy.enabled || this.stopped || alert.status !== AlertStatus.OPEN) return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    this.escalationTimers.set(alert.id, timers);
    let elapsed = 0;
    for (let i = 1; i < policy.levels.length; i++) {
      if (policy.levels[i - 1].stopEscalation) break;
      const level = policy.levels[i];
      elapsed += level.delay * 60000;
      if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed > 2147483647) break;
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (!timers.size) this.escalationTimers.delete(alert.id);
        if (!this.stopped && alert.status === AlertStatus.OPEN) {
          void this.escalateAlert(alert, level).catch(() =>
            this.logger.warn("Alert escalation failed"),
          );
        }
      }, elapsed);
      timer.unref();
      timers.add(timer);
    }
    if (!timers.size) this.escalationTimers.delete(alert.id);
  }

  /** Cancels queued escalations and in-flight attempts for a handled alert. */
  private cancelAlertWork(id: string): void {
    for (const timer of this.escalationTimers.get(id) || []) clearTimeout(timer);
    this.escalationTimers.delete(id);
    for (const controller of this.deliveries.get(id) || []) controller.abort();
  }

  /** Stops notifications and timers when the application closes. */
  onModuleDestroy(): void {
    this.stopped = true;
    for (const id of new Set([...this.escalationTimers.keys(), ...this.deliveries.keys()]))
      this.cancelAlertWork(id);
  }

  private async escalateAlert(
    alert: IAnomalyAlert,
    escalationLevel: IEscalationLevel,
  ): Promise<void> {
    this.logger.warn(`Escalating alert ${alert.id} to level ${escalationLevel.level}`);

    // Send notifications for this escalation level
    for (const channelType of escalationLevel.channels) {
      try {
        await this.sendNotification(
          alert,
          channelType,
          escalationLevel.recipients.map((r: any) => r.contact || r.id),
        );
      } catch (error) {
        this.logger.error(
          `Failed to send escalation notification via ${channelType}: ${error.message}`,
        );
      }
    }

    // Record escalation
    alert.escalations.push({
      level: escalationLevel.level,
      triggeredAt: Date.now(),
      recipients: escalationLevel.recipients.map((r: any) => r.contact || r.id),
      channels: escalationLevel.channels.map((c: any) => c.toString()),
      reason: "Auto-escalation due to unacknowledged alert",
      acknowledged: false,
    });

    alert.updatedAt = Date.now();
    this.eventEmitter.emit("anomaly.alert.escalated", alert);
  }

  // Alert management methods
  async acknowledgeAlert(alertId: string, acknowledgedBy: string): Promise<boolean> {
    const alert = this.alerts.get(alertId);
    if (!alert) {
      return false;
    }

    this.cancelAlertWork(alertId);
    alert.status = AlertStatus.ACKNOWLEDGED;
    alert.acknowledgedAt = Date.now();
    alert.acknowledgedBy = acknowledgedBy;
    alert.updatedAt = Date.now();

    this.eventEmitter.emit("anomaly.alert.acknowledged", alert);
    this.logger.log(`Alert ${alertId} acknowledged by ${acknowledgedBy}`);
    return true;
  }

  async resolveAlert(alertId: string): Promise<boolean> {
    const alert = this.alerts.get(alertId);
    if (!alert) {
      return false;
    }

    this.cancelAlertWork(alertId);
    alert.status = AlertStatus.RESOLVED;
    alert.resolvedAt = Date.now();
    alert.updatedAt = Date.now();

    this.eventEmitter.emit("anomaly.alert.resolved", alert);
    this.logger.log(`Alert ${alertId} resolved`);
    return true;
  }

  // Configuration methods
  addAlertRule(rule: IAlertRule): void {
    this.alertRules.set(rule.id, rule);
    this.logger.log(`Added alert rule: ${rule.name}`);
  }

  addSuppressionRule(rule: ISimpleSuppressionRule): void {
    this.suppressionRules.set(rule.id, rule);
    this.logger.log(`Added suppression rule: ${rule.name}`);
  }

  // Query methods
  getActiveAlerts(): IAnomalyAlert[] {
    return Array.from(this.alerts.values()).filter(
      (alert) => alert.status === AlertStatus.OPEN || alert.status === AlertStatus.ACKNOWLEDGED,
    );
  }

  getAlertHistory(limit: number = 100): IAnomalyAlert[] {
    return this.alertHistory.slice(-limit);
  }

  getAlertStatistics(): any {
    const alerts = Array.from(this.alerts.values());
    return {
      total: alerts.length,
      byStatus: {
        open: alerts.filter((a) => a.status === AlertStatus.OPEN).length,
        acknowledged: alerts.filter((a) => a.status === AlertStatus.ACKNOWLEDGED).length,
        resolved: alerts.filter((a) => a.status === AlertStatus.RESOLVED).length,
        suppressed: alerts.filter((a) => a.status === AlertStatus.SUPPRESSED).length,
      },
      bySeverity: {
        critical: alerts.filter((a) => a.anomaly.severity === AnomalySeverity.CRITICAL).length,
        high: alerts.filter((a) => a.anomaly.severity === AnomalySeverity.HIGH).length,
        medium: alerts.filter((a) => a.anomaly.severity === AnomalySeverity.MEDIUM).length,
        low: alerts.filter((a) => a.anomaly.severity === AnomalySeverity.LOW).length,
      },
      averageResolutionTime: this.calculateAverageResolutionTime(alerts),
    };
  }

  private calculateAverageResolutionTime(alerts: IAnomalyAlert[]): number {
    const resolvedAlerts = alerts.filter((a) => a.resolvedAt && a.createdAt);
    if (resolvedAlerts.length === 0) return 0;

    const totalTime = resolvedAlerts.reduce(
      (sum, alert) => sum + (alert.resolvedAt! - alert.createdAt),
      0,
    );

    return totalTime / resolvedAlerts.length;
  }

  private evaluateCondition(condition: string, context: any): boolean {
    try {
      return Boolean(evaluateExpression(condition, context));
    } catch (error) {
      this.logger.error(`Error evaluating condition: ${condition}`, error);
      return false;
    }
  }
}
