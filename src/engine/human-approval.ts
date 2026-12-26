import { identity } from "./window.js";
export interface ApprovalRequest {
  actor: string;
  tool: string;
  callId: string;
  input: unknown;
}
export async function approvedTool<T>(
  request: ApprovalRequest,
  review: (
    request: ApprovalRequest,
  ) => Promise<{ reviewer: string; approved: boolean; expires: number }>,
  execute: (input: unknown) => Promise<T>,
) {
  const copy = structuredClone(request);
  identity(copy.actor);
  identity(copy.tool);
  identity(copy.callId);
  const decision = await review(structuredClone(copy));
  if (
    decision.approved !== true ||
    identity(decision.reviewer) === copy.actor ||
    !Number.isSafeInteger(decision.expires) ||
    decision.expires <= Date.now()
  )
    throw new Error("Approval required");
  return execute(copy.input);
}
