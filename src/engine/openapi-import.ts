import { validatePolicy } from "./policies.js";
export function importProtection(
  spec: { paths: Record<string, Record<string, unknown>> },
  limit: number,
  period: number,
) {
  const result = new Map<string, ReturnType<typeof validatePolicy>>();
  for (const [path, methods] of Object.entries(spec.paths))
    for (const [method, value] of Object.entries(methods)) {
      if (!["get", "put", "post", "delete", "patch", "options", "head", "trace"].includes(method))
        continue;
      const operation = value as Record<string, unknown>;
      const id = operation.operationId ?? `route-${result.size}`;
      const policy = validatePolicy({
        rules: [{ id, by: ["operation", "ip"], limit: operation["x-rate-limit"] ?? limit, period }],
      });
      result.set(`${method.toUpperCase()} ${path}`, policy);
    }
  return result;
}
