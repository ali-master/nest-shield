import { parse } from "@babel/parser";
export interface Migration {
  line: number;
  replacement?: string;
  note: string;
}
function properties(node: any) {
  const fields = new Map<string, any>();
  if (node?.type !== "ObjectExpression") return fields;
  for (const p of node.properties) {
    const key = p.key?.name ?? p.key?.value;
    if (p.type !== "ObjectProperty" || p.computed || typeof key !== "string" || fields.has(key))
      return new Map<string, any>();
    fields.set(key, p.value);
  }
  return fields;
}
function rateLimit(arg: any) {
  const root = properties(arg);
  const settings = properties(root.get("default"));
  const limit = settings.get("limit");
  const ttl = settings.get("ttl");
  if (
    root.size !== 1 ||
    settings.size !== 2 ||
    limit?.type !== "NumericLiteral" ||
    ttl?.type !== "NumericLiteral" ||
    ![limit.value, ttl.value].every((v) => Number.isSafeInteger(v) && v > 0) ||
    ttl.value % 1000 !== 0
  )
    return;
  return `@RateLimit({ points: ${limit.value}, duration: ${ttl.value / 1000} })`;
}
export function planMigration(
  source: string,
  edit?: (start: number, end: number, text: string) => void,
): Migration[] {
  const ast = parse(source, { sourceType: "module", plugins: ["typescript", "decorators-legacy"] });
  const bindings = new Map<string, string>();
  const plan: Migration[] = [];
  for (const node of ast.program.body) {
    if (node.type !== "ImportDeclaration" || node.source.value !== "@nestjs/throttler") continue;
    for (const spec of node.specifiers) {
      const name =
        spec.type === "ImportSpecifier" && spec.imported.type === "Identifier"
          ? spec.imported.name
          : "";
      if (name === "Throttle" || name === "SkipThrottle") bindings.set(spec.local.name, name);
      else
        plan.push({
          line: spec.loc!.start.line,
          note: "Review module, guard, storage and tracker configuration manually.",
        });
    }
  }
  function visit(node: any) {
    if (!node || typeof node !== "object") return;
    if (node.type === "Decorator" && node.expression.type === "CallExpression") {
      const expr = node.expression;
      const name = expr.callee.type === "Identifier" && bindings.get(expr.callee.name);
      if (name) {
        const replacement =
          name === "Throttle" && expr.arguments.length === 1
            ? rateLimit(expr.arguments[0])
            : undefined;
        const note = replacement
          ? "Import RateLimit from @usex/nest-shield and verify key and window semantics."
          : name === "SkipThrottle"
            ? "Review scope manually. BypassShield skips additional protections."
            : "Review dynamic, named or fractional-second rules manually.";
        if (replacement) edit?.(node.start, node.end, replacement);
        plan.push({ line: node.loc.start.line, replacement, note });
      }
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) child.forEach(visit);
      else if (child && typeof child === "object" && "type" in child) visit(child);
    }
  }
  visit(ast.program);
  return plan.sort((a, b) => a.line - b.line);
}
