import { positive } from "./window.js";
export function shieldScaledObject(
  name: string,
  namespace: string,
  serverAddress: string,
  backlog: number,
  max: number,
) {
  for (const value of [name, namespace])
    if (!/^[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(value)) throw new TypeError("Invalid workload");
  const url = new URL(serverAddress);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
    throw new Error("Invalid metrics endpoint");
  const selector = `{namespace="${namespace}",job="${name}"}`;
  const trigger = (metric: string, fn: string, threshold: number, metricType: string) => ({
    type: "prometheus",
    metricType,
    metadata: {
      serverAddress,
      query: `${fn}(${metric}${selector})`,
      threshold: String(threshold),
    },
  });
  return {
    apiVersion: "keda.sh/v1alpha1",
    kind: "ScaledObject",
    metadata: { name, namespace },
    spec: {
      scaleTargetRef: { name },
      minReplicaCount: 1,
      maxReplicaCount: positive(max, "max"),
      triggers: [
        trigger("shield_backlog", "sum", positive(backlog, "backlog"), "AverageValue"),
        trigger("shield_saturation", "avg", 0.8, "Value"),
      ],
    },
  };
}
