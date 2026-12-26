export function uniqueQuery(raw: string, multiple: string[] = []) {
  const result = new Map<string, string[]>();
  for (const [name, value] of new URLSearchParams(raw)) {
    if (!name || /[\[\]\0]/.test(name) || ["__proto__", "prototype", "constructor"].includes(name))
      throw new Error("Ambiguous parameter");
    if (result.has(name) && !multiple.includes(name)) throw new Error("Duplicate parameter");
    const list = result.get(name) ?? [];
    list.push(value);
    result.set(name, list);
  }
  return result;
}
