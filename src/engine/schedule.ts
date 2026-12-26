import type { PolicyDocument } from "./policies.js";
import { validatePolicy } from "./policies.js";

export interface PolicySchedule {
  days: readonly number[];
  start: string;
  end: string;
  policy: PolicyDocument;
}
function minutes(time: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new TypeError("Expected HH:mm");
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

export function schedulePolicy(fallback: PolicyDocument, schedules: readonly PolicySchedule[]) {
  const base = validatePolicy(fallback);
  const windows = schedules.map((rule) => {
    const start = minutes(rule.start),
      end = minutes(rule.end);
    if (
      start === end ||
      !rule.days.length ||
      rule.days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
    )
      throw new RangeError("Invalid schedule");
    return { start, end, days: new Set(rule.days), policy: validatePolicy(rule.policy) };
  });
  return (time = new Date()) => {
    const day = time.getUTCDay(),
      now = time.getUTCHours() * 60 + time.getUTCMinutes();
    if (!Number.isFinite(now)) throw new RangeError("Invalid date");
    const found = windows.find(({ days, start, end }) =>
      start < end
        ? days.has(day) && now >= start && now < end
        : (days.has(day) && now >= start) || (days.has((day + 6) % 7) && now < end),
    );
    return structuredClone(found?.policy ?? base);
  };
}
