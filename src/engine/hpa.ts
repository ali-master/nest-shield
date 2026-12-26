import { positive, identity } from "./window.js";
export function scalingMetrics(active: number, capacity: number, backlog: number) {
  positive(capacity, "capacity");
  if (![active, backlog].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new RangeError("Invalid load");
  return [
    "# TYPE shield_saturation gauge",
    `shield_saturation ${String(active / capacity)}`,
    "# TYPE shield_backlog gauge",
    `shield_backlog ${String(backlog)}`,
    "",
  ].join("\n");
}
export function shieldHpa(name: string, min: number, max: number, targetPercent = 75) {
  identity(name);
  if (positive(min, "min") > positive(max, "max") || positive(targetPercent, "target") > 100)
    throw new RangeError("Invalid scaling limits");
  return {
    apiVersion: "autoscaling/v2",
    kind: "HorizontalPodAutoscaler",
    metadata: { name },
    spec: {
      scaleTargetRef: { apiVersion: "apps/v1", kind: "Deployment", name },
      minReplicas: min,
      maxReplicas: max,
      metrics: [
        {
          type: "Pods",
          pods: {
            metric: { name: "shield_saturation" },
            target: { type: "AverageValue", averageValue: `${String(targetPercent * 10)}m` },
          },
        },
      ],
    },
  };
}
