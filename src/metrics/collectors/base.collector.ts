import { Injectable } from "@nestjs/common";
import type { IMetricsCollector, ICollectorConfig } from "../interfaces/collector.interface.js";
import type { IMetric } from "../interfaces/metrics.interface.js";
import { MetricType } from "../interfaces/metrics.interface.js";

@Injectable()
export abstract class BaseMetricsCollector implements IMetricsCollector {
  protected metrics: Map<string, IMetric> = new Map();
  protected config: ICollectorConfig;

  constructor(config: ICollectorConfig) {
    this.config = config;
  }

  protected createMetricKey(name: string, labels?: Record<string, string>): string {
    if (!labels || Object.keys(labels).length === 0) {
      return name;
    }
    const sortedLabels = Object.keys(labels)
      .sort()
      .map((key) => `${key}="${labels[key]}"`)
      .join(",");
    return `${name}{${sortedLabels}}`;
  }

  protected getOrCreateMetric(
    name: string,
    type: MetricType,
    labels?: Record<string, string>,
  ): IMetric {
    const key = this.createMetricKey(name, labels);
    let metric = this.metrics.get(key);

    if (!metric) {
      const limit = Math.max(1, this.config.maxBufferSize || 10000);
      if (this.metrics.size >= limit) this.metrics.delete(this.metrics.keys().next().value!);
      metric = {
        name,
        type,
        value: 0,
        timestamp: Date.now(),
        labels,
      };
      this.metrics.set(key, metric);
    }

    return metric;
  }

  increment(metric: string, value: number = 1, labels?: Record<string, string>): void {
    const m = this.getOrCreateMetric(metric, MetricType.COUNTER, labels);
    m.value += value;
    m.timestamp = Date.now();
  }

  decrement(metric: string, value: number = 1, labels?: Record<string, string>): void {
    this.increment(metric, -value, labels);
  }

  gauge(metric: string, value: number, labels?: Record<string, string>): void {
    const m = this.getOrCreateMetric(metric, MetricType.GAUGE, labels);
    m.value = value;
    m.timestamp = Date.now();
  }

  histogram(metric: string, value: number, labels?: Record<string, string>): void {
    const m = this.getOrCreateMetric(metric, MetricType.HISTOGRAM, labels) as any;

    if (!m.values) {
      m.values = [];
      m.sum = 0;
      m.count = 0;
    }

    const capacity = Math.max(1, this.config.maxBufferSize || 1000);
    m.values[m.count % capacity] = value;
    m.sum += value;
    m.count++;
    m.bucketBounds ||= [
      ...(this.config.buckets || [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]),
    ].sort((a, b) => a - b);
    m.bucketCounts ||= m.bucketBounds.map(() => 0);
    m.bucketBounds.forEach((bound: number, index: number) => {
      if (value <= bound) m.bucketCounts[index]++;
    });
    m.timestamp = Date.now();
  }

  summary(metric: string, value: number, labels?: Record<string, string>): void {
    const m = this.getOrCreateMetric(metric, MetricType.SUMMARY, labels) as any;

    if (!m.values) {
      m.values = [];
      m.sum = 0;
      m.count = 0;
    }

    const capacity = Math.max(1, this.config.maxBufferSize || 1000);
    m.values[m.count % capacity] = value;
    m.sum += value;
    m.count++;
    m.timestamp = Date.now();
  }

  getMetrics(): Map<string, IMetric> {
    return this.metrics;
  }

  reset(): void {
    this.metrics.clear();
  }

  abstract flush(): Promise<void>;
  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;
}
