import { positive } from "./window.js";
export function retainRecords<T extends { at: number }, R>(
  rows: readonly T[],
  anonymizeMs: number,
  deleteMs: number,
  anonymize: (row: T) => R,
  now = Date.now(),
) {
  if (
    positive(anonymizeMs, "anonymize") > positive(deleteMs, "delete") ||
    !Number.isSafeInteger(now)
  )
    throw new Error("Invalid retention");
  const kept: T[] = [],
    anonymous: R[] = [],
    deleted: T[] = [];
  for (const row of rows) {
    if (!Number.isSafeInteger(row.at)) throw new Error("Invalid timestamp");
    const age = now - row.at;
    if (age >= deleteMs) deleted.push(row);
    else if (age >= anonymizeMs) anonymous.push(anonymize(row));
    else kept.push(row);
  }
  return { kept, anonymous, deleted };
}
