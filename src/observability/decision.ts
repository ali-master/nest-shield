import type { ShieldAuditService } from "../services/shield-audit.service.js";
import type { ExecutionContext } from "@nestjs/common";
import { HttpException } from "@nestjs/common";
import type { Span, Tracer } from "@opentelemetry/api";
import { SpanStatusCode } from "@opentelemetry/api";
import {
  CircuitBreakerException,
  OverloadException,
  RateLimitException,
  ThrottleException,
} from "../core/exceptions.js";

export interface GuardDecision {
  handler: string;
  outcome: "allowed" | "bypassed" | "rejected" | "disconnected";
  reason: "rateLimit" | "throttle" | "overload" | "circuitBreaker" | "shadow" | "guard";
  status?: number;
}

function rejectionReason(error: unknown): GuardDecision["reason"] {
  if (error instanceof RateLimitException) return "rateLimit";
  if (error instanceof ThrottleException) return "throttle";
  if (error instanceof OverloadException) return "overload";
  if (error instanceof CircuitBreakerException) return "circuitBreaker";
  return "guard";
}

/** Trace the admission decision only. Never copy request data or exception text. */
export async function observeGuard(
  context: ExecutionContext,
  check: () => Promise<boolean>,
  tracer: Tracer | undefined,
  audit?: ShieldAuditService,
): Promise<boolean> {
  const handler = `${context.getClass().name}.${context.getHandler().name}`;
  let span: Span | undefined;
  try {
    span = tracer?.startSpan("nestshield.guard");
  } catch {
    // Instrumentation must never prevent admission checks.
  }
  const decision: GuardDecision = { handler, outcome: "rejected", reason: "guard" };
  try {
    const allowed = await check();
    const request = context.switchToHttp().getRequest();
    decision.outcome = request.shieldBypassed ? "bypassed" : allowed ? "allowed" : "disconnected";
    if (request.rateLimitInfo?.decision?.wouldBlock) decision.reason = "shadow";
    return allowed;
  } catch (error) {
    decision.status = error instanceof HttpException ? error.getStatus() : 500;
    decision.reason = rejectionReason(error);
    throw error;
  } finally {
    audit?.recordDecision(decision);
    try {
      span?.setAttributes({
        "nestshield.handler": handler,
        "nestshield.outcome": decision.outcome,
        "nestshield.reason": decision.reason,
        "nestshield.rejection.status": decision.status,
      });
      if (decision.status && decision.status >= 500)
        span?.setStatus({ code: SpanStatusCode.ERROR });
    } catch {
      // Preserve the original result even with a faulty tracer.
    } finally {
      try {
        span?.end();
      } catch {
        // Span processors are application supplied.
      }
    }
  }
}
