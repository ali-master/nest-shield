import { planMigration } from "./migration.js";
export function migrateThrottle(source: string) {
  const edits: { start: number; end: number; text: string }[] = [];
  const plan = planMigration(source, (start, end, text) => edits.push({ start, end, text }));
  if (!edits.length) return { code: source, plan };
  if (/\bShieldRateLimit\b/.test(source) || source.startsWith("#!"))
    throw new Error("Manual import required");
  let code = source;
  for (const e of edits.sort((a, b) => b.start - a.start))
    code =
      code.slice(0, e.start) + e.text.replace("@RateLimit", "@ShieldRateLimit") + code.slice(e.end);
  return {
    code: `import { RateLimit as ShieldRateLimit } from "@usex/nest-shield";\n${code}`,
    plan,
  };
}
