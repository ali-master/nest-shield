import type { INestApplication } from "@nestjs/common";
import type { OpenAPIObject } from "@nestjs/swagger";
import { shieldRoutes } from "./routes.js";

type Operation = NonNullable<OpenAPIObject["paths"][string]["get"]>;

const quotaHeaders = {
  "X-RateLimit-Limit": "Point or request limit for the window",
  "X-RateLimit-Remaining": "Remaining points or requests",
  "X-RateLimit-Reset": "Window reset time in Unix seconds",
};
const retryHeader = { "Retry-After": "Seconds to wait before retrying" };

function addHeaders(operation: Operation, status: string, descriptions: Record<string, string>) {
  const response = operation.responses[status];
  if (!response || "$ref" in response) return;
  const headers = { ...response.headers };
  const existing = new Set(Object.keys(headers).map((key) => key.toLowerCase()));
  for (const [name, description] of Object.entries(descriptions)) {
    if (!existing.has(name.toLowerCase()))
      headers[name] = { description, schema: { type: "integer" } };
  }
  operation.responses[status] = { ...response, headers };
}

/** Annotate the generated document without replacing application-defined responses or references. */
export function applyShieldSwagger(app: INestApplication, document: OpenAPIObject): OpenAPIObject {
  for (const route of shieldRoutes(app)) {
    if (route.bypass || route.disabled || route.excluded || !route.protections.length) continue;
    const path = route.path.replace(/:([\w]+)/g, "{$1}");
    const item = document.paths[path];
    if (!item) continue;
    for (const method of [
      "get",
      "post",
      "put",
      "patch",
      "delete",
      "options",
      "head",
      "trace",
    ] as const) {
      if (route.method !== "ALL" && route.method !== method.toUpperCase()) continue;
      const operation = item[method];
      if (!operation) continue;
      const throttled = route.protections.includes("throttle");
      const quota = throttled || (route.protections.includes("rateLimit") && !route.shadow);
      if (quota) {
        for (const status of Object.keys(operation.responses)) {
          if (/^2\d\d$/.test(status))
            addHeaders(
              operation,
              status,
              throttled ? { ...quotaHeaders, ...retryHeader } : quotaHeaders,
            );
        }
        operation.responses["429"] ??= { description: "Request quota exceeded" };
        addHeaders(operation, "429", retryHeader);
      }
      operation.responses["503"] ??= { description: "Protection or dependency unavailable" };
    }
  }
  return document;
}
