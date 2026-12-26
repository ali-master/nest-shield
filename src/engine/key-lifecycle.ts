import { identity } from "./window.js";
export interface KeyStatus {
  subject: string;
  expiresAt: number;
  revoked?: boolean;
  replacedAt?: number;
}
export async function authorizeKey(
  key: string,
  lookup: (credential: string) => Promise<KeyStatus | null>,
  onRotation?: (subject: string) => Promise<void>,
  now = Date.now,
) {
  const record = await lookup(identity(key));
  const at = now();
  if (
    !record ||
    record.revoked ||
    !(Number.isSafeInteger(record.expiresAt) && record.expiresAt > at)
  )
    throw new Error("Inactive credential");
  const subject = identity(record.subject);
  if (record.replacedAt !== undefined) {
    if (!Number.isSafeInteger(record.replacedAt) || record.replacedAt <= at)
      throw new Error("Inactive credential");
    await onRotation?.(subject);
  }
  return subject;
}
