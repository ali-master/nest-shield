import { it, expect } from "vite-plus/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { shieldDoctor } from "../../src/tooling/doctor.js";
it("diagnoses missing nest dependencies without executing project code", () => {
  const root = mkdtempSync(join(tmpdir(), "doctor-"));
  try {
    const result = shieldDoctor(root, { secret: "token" });
    expect(result.ok).toBe(false);
    expect(result.issues).toContain("Cannot resolve @nestjs/core");
    expect(JSON.stringify(result)).not.toContain("token");
    expect(
      shieldDoctor(process.cwd(), { rules: [{ id: "api", limit: 1, period: 100, by: ["user"] }] }),
    ).toEqual({ ok: true, issues: [] });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
