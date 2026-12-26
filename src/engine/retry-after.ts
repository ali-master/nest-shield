export function retryAfterMs(value: string | null | undefined, now = Date.now()) {
  if (!value) return 0;
  const input = value.trim();
  if (/^\d+$/.test(input)) return Number(input) * 1000;
  const date = Date.parse(input);
  return Number.isFinite(date) && new Date(date).toUTCString() === input
    ? Math.max(0, date - now)
    : 0;
}
