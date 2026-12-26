export function redactAttributes(value: unknown, additional: readonly string[] = []): unknown {
  const keys = new Set(
    [
      "password",
      "secret",
      "authorization",
      "proxyauthorization",
      "cookie",
      "setcookie",
      "token",
      "apikey",
      "accesstoken",
      "refreshtoken",
      "clientsecret",
      ...additional,
    ].map(normalize),
  );
  function normalize(s: string) {
    return s.toLowerCase().replace(/[-_ ]/g, "");
  }
  const seen = new WeakSet<object>();
  function clean(v: unknown, level: number): unknown {
    if (!v || typeof v !== "object") return typeof v === "function" ? "[removed]" : v;
    if (level >= 32 || seen.has(v)) return "[removed]";
    seen.add(v);
    if (Array.isArray(v)) return v.map((item) => clean(item, level + 1));
    return Object.fromEntries(
      Object.entries(v).map(([k, item]) => [
        k,
        keys.has(normalize(k)) ? "[redacted]" : clean(item, level + 1),
      ]),
    );
  }
  return clean(value, 0);
}
