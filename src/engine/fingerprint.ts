import { createHash } from "node:crypto";
export function queryFingerprint(sql: string) {
  if (typeof sql !== "string" || !sql.trim() || sql.length > 1048576)
    throw new RangeError("Invalid statement");
  const tokens =
    sql.match(
      /'(?:''|[^'])*'|"(?:""|[^"])*"|--[^\n]*|\/\*[\s\S]*?\*\/|\$\d+|[a-z_]\w*|\d+(?:\.\d+)?(?:e[+-]?\d+)?|\S/gi,
    ) ?? [];
  const shape = tokens
    .filter((t) => !t.startsWith("--") && !t.startsWith("/*"))
    .map((t) => (/^['"$0-9]/.test(t) ? "?" : t.toLowerCase()));
  return createHash("sha256").update(JSON.stringify(shape)).digest("hex");
}
