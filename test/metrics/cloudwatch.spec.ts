import { expect, it, vi as jest } from "vite-plus/test";
import { CloudWatchClient, PutMetricDataCommand } from "@aws-sdk/client-cloudwatch";
import { CloudWatchCollector } from "../../src/metrics/collectors/cloudwatch.collector.js";

it("sends actual CloudWatch commands and preserves a failed batch for retry", async () => {
  const send = jest.spyOn(CloudWatchClient.prototype, "send");
  send.mockImplementationOnce(() => Promise.reject(new Error("transport unavailable")));
  const collector = new CloudWatchCollector({
    type: "cloudwatch",
    namespace: "test",
    batchSize: 100,
  });
  await collector.connect();
  try {
    collector.increment("requests");
    await expect(collector.flush()).rejects.toThrow("transport unavailable");
    expect(send.mock.calls[0][0]).toBeInstanceOf(PutMetricDataCommand);
    expect((send.mock.calls[0][0] as PutMetricDataCommand).input.MetricData).toHaveLength(1);
    send.mockImplementation(() => Promise.resolve({ $metadata: {} }));
    await Promise.all([collector.flush(), collector.flush()]);
    expect(send).toHaveBeenCalledTimes(2);
    expect((send.mock.calls[1][0] as PutMetricDataCommand).input.MetricData?.[0].MetricName).toBe(
      "requests",
    );
  } finally {
    await collector.disconnect();
    send.mockRestore();
  }
});
