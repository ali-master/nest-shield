import { it, expect } from "vite-plus/test";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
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
    const policy = { rules: [{ id: "api", limit: 1, period: 100, by: ["user"] }] };
    for (const name of [
      "@nestjs/core",
      "@nestjs/common",
      "@nestjs/event-emitter",
      "@nestjs/schedule",
      "@nestjs/swagger",
      "@nestjs/websockets",
      "@nestjs/platform-socket.io",
      "reflect-metadata",
      "rxjs",
      "@usex/nest-shield",
    ]) {
      const dir = join(root, "node_modules", name);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "index.js"), 'throw new Error("never import project files")');
      writeFileSync(join(dir, "package.json"), JSON.stringify({ name, version: "11.0.0" }));
    }
    expect(shieldDoctor(root, policy)).toEqual({ ok: true, issues: [] });
    writeFileSync(
      join(root, "node_modules/@nestjs/core/package.json"),
      JSON.stringify({ version: "12.0.0" }),
    );
    expect(shieldDoctor(root, policy).issues).toContain("Align Nest core and common majors");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
