export function canonicalRequest(
  path: string,
  headers: Record<string, string>,
  vary: string[] = [],
) {
  if (!path.startsWith("/") || path.startsWith("//") || /[#\\\r\n]/.test(path))
    throw new Error("Invalid request path");
  const url = new URL(path, "https://shield.invalid");
  url.searchParams.sort();
  const selected = new Map<string, string>();
  for (const [key, value] of Object.entries(headers)) {
    const k = key.toLowerCase();
    if (!vary.includes(k)) continue;
    if (selected.has(k) || /[\r\n]/.test(value)) throw new Error("Ambiguous header");
    selected.set(k, value.trim());
  }
  return JSON.stringify([
    url.pathname.replace(/%[\da-f]{2}/gi, (x) => x.toUpperCase()),
    [...url.searchParams],
    [...selected].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  ]);
}
