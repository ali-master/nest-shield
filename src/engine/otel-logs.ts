import type { Context } from "@opentelemetry/api";
import { identity } from "./window.js";
export function logDecision(
  logger: {
    emit(record: {
      context: Context;
      body: string;
      severityText: string;
      attributes: Record<string, string>;
    }): void;
  },
  context: Context,
  allowed: boolean,
  policy: string,
) {
  logger.emit({
    context,
    body: "shield.decision",
    severityText: allowed ? "INFO" : "WARN",
    attributes: { decision: allowed ? "allow" : "deny", policy: identity(policy) },
  });
}
