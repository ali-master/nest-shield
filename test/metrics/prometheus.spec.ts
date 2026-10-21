import { expect, it } from "vite-plus/test";
import { PrometheusCollector } from "../../src/metrics/collectors/prometheus.collector.js";
import { OpenMetricsExporter } from "../../src/metrics/exporters/openmetrics.exporter.js";

it("exports scrapeable lines and escapes label values in both formats", async () => {
  const collector = new PrometheusCollector({ type: "prometheus" });
  collector.increment("requests", 1, { route: 'a\\b"c\nd' });
  const text = collector.getPrometheusFormat();
  expect(text.split("\n")).toHaveLength(3);
  expect(text).toContain('route="a\\\\b\\"c\\nd"');
  expect((await new OpenMetricsExporter(collector).export()).endsWith("# EOF\n")).toBe(true);
});

it("bounds retained samples while keeping histogram totals cumulative", () => {
  const collector = new PrometheusCollector({
    type: "prometheus",
    buckets: [1, 5],
    maxBufferSize: 4,
  });
  for (let i = 0; i < 20; i++) collector.histogram("latency", 1);
  const metric = collector.getMetrics().get("latency") as any;
  expect(metric.values).toHaveLength(4);
  const text = collector.getPrometheusFormat();
  expect(text).toContain('latency_bucket{le="1"} 20');
  expect(text).toContain('latency_bucket{le="+Inf"} 20');
  expect(text).toContain("latency_count 20");
});
