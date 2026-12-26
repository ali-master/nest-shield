import { identity } from "./window.js";
export interface LockedWriter {
  putObject(input: {
    Bucket: string;
    Key: string;
    Body: string;
    IfNoneMatch: "*";
    ObjectLockMode: "COMPLIANCE";
    ObjectLockRetainUntilDate: Date;
    ChecksumAlgorithm: "SHA256";
  }): Promise<unknown>;
}
export function archiveAudit(
  writer: LockedWriter,
  bucket: string,
  event: { id: string; data: unknown },
  retainUntil: Date,
) {
  if (!Number.isFinite(retainUntil.getTime()) || retainUntil.getTime() <= Date.now())
    throw new Error("Invalid retention");
  return writer.putObject({
    Bucket: identity(bucket),
    Key: `audit/${encodeURIComponent(identity(event.id))}.json`,
    Body: JSON.stringify(event),
    IfNoneMatch: "*",
    ObjectLockMode: "COMPLIANCE",
    ObjectLockRetainUntilDate: retainUntil,
    ChecksumAlgorithm: "SHA256",
  });
}
