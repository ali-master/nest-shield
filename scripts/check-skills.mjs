import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parse } from "yaml";

const read = (file) => readFileSync(file, "utf8");
const skills = readdirSync("skills", { withFileTypes: true }).filter((entry) =>
  entry.isDirectory(),
);
const prompts = new Set();
const descriptions = new Set();
const examples = new Map();
assert(skills.length, "Empty skill collection");

const rows = read("skills/README.md")
  .split(/\r?\n/)
  .filter((line) => line.startsWith("| ") && line.includes("](nest-shield-"))
  .map((line) => line.split("|").map((cell) => cell.trim()));
assert.deepEqual(
  rows.map((row) => row[2]).sort(),
  skills.map(({ name }) => `[${name}](${name}/SKILL.md)`).sort(),
  "Catalog must list every skill once",
);
const tracked = Array.from(read("ROADMAP.md").matchAll(/^- \[x\] (\d+)\. /gm), (match) =>
  Number(match[1]),
).sort((a, b) => a - b);
const ids = rows.flatMap(([, , , ranges]) =>
  ranges.split(", ").flatMap((range) => {
    assert(/^\d+(-\d+)?$/.test(range), range);
    const [start, end = start] = range.split("-").map(Number);
    assert(start > 0 && end >= start && end <= tracked.length, range);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }),
);
assert.deepEqual(
  ids.sort((a, b) => a - b),
  tracked,
  "Each completed roadmap ID needs one primary skill",
);

for (const { name } of skills) {
  const dir = join("skills", name);
  const entry = read(join(dir, "SKILL.md"));
  const match = entry.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]+)$/);
  assert(match, name);
  const meta = parse(match[1]);
  assert.equal(meta.name, name);
  assert(name.length <= 64 && /^nest-shield-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name), name);
  assert(
    typeof meta.description === "string" &&
      meta.description.trim() &&
      meta.description.length <= 1024,
    name,
  );
  assert(!descriptions.has(meta.description), name);
  descriptions.add(meta.description);
  const ui = parse(read(join(dir, "agents/openai.yaml"))).interface;
  assert(
    ui.display_name && ui.short_description.length >= 25 && ui.short_description.length <= 64,
    name,
  );
  assert(ui.default_prompt.includes(`$${name} `), name);

  const scenarios = JSON.parse(read(join(dir, "evals/evals.json")));
  assert.equal(scenarios.skill_name, name);
  assert(
    scenarios.evals.length > 0 &&
      new Set(scenarios.evals.map((e) => e.id)).size === scenarios.evals.length,
    name,
  );
  for (const e of scenarios.evals) {
    assert(e.prompt.trim() && e.expected_output.trim() && !prompts.has(e.prompt), name);
    assert(
      Array.isArray(e.expectations) &&
        e.expectations.length >= 2 &&
        e.expectations.every((item) => typeof item === "string" && item.trim()),
      name,
    );
    prompts.add(e.prompt);
  }

  // Each skill can be installed alone. Follow links relative to the file that contains them.
  const visited = new Set();
  function visit(path) {
    assert(!relative(dir, path).startsWith(".."), `Link escapes ${name}: ${path}`);
    if (visited.has(path)) return;
    visited.add(path);
    const text = read(path);
    if (!path.endsWith(".md")) return;
    for (const [, link] of text.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
      if (!/^https?:\/\//.test(link)) visit(resolve(path, "..", link));
    }
    let i = 0;
    for (const [, code] of text.matchAll(/^```(?:ts|typescript)\r?\n([\s\S]*?)^```/gm)) {
      const key = `${name}-${path.split(/[\\/]/).pop().slice(0, -3)}-${++i}`;
      examples.set(key, code);
    }
  }
  visit(resolve(dir, "SKILL.md"));
  for (const reference of readdirSync(join(dir, "references"))) {
    assert(
      visited.has(resolve(dir, "references", reference)),
      `Orphan reference: ${name}/${reference}`,
    );
  }
  assert(visited.has(resolve(dir, "evals/evals.json")), name);
  assert(examples.has(`${name}-SKILL-1`), `Missing TypeScript example in ${name}`);
}

// Keep module resolution in the project so imports use the public package exports.
const dir = mkdtempSync(resolve(".skills-check-"));
try {
  for (const [key, code] of examples) {
    const file = key === "nest-shield-protection-SKILL-1" ? "app.module" : key;
    writeFileSync(join(dir, `${file}.ts`), code);
  }
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        skipLibCheck: true,
        target: "ES2023",
        module: "NodeNext",
        types: ["node"],
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
        outDir: "out",
      },
    }),
  );
  execFileSync(resolve("node_modules/.bin/tsc"), ["-p", dir], { stdio: "inherit" });
  for (const { name } of skills) {
    const file = name === "nest-shield-protection" ? "app.module" : `${name}-SKILL-1`;
    let call = "";
    if (name === "nest-shield-anomaly-detection") call = "await skill.detectLatencySpike()";
    if (name === "nest-shield-protection")
      call = `
      import assert from "node:assert/strict"
      import { NestFactory } from "@nestjs/core"
      import { ExpressAdapter } from "@nestjs/platform-express"
      import { FastifyAdapter } from "@nestjs/platform-fastify"
      for (const adapter of [new ExpressAdapter(),new FastifyAdapter()]) {
        const app=await NestFactory.create(skill.AppModule,adapter,{logger:false,abortOnError:false})
        try {
          await app.listen(0,"127.0.0.1")
          const url=await app.getUrl()
          for (let count=1;count<=11;count++){
            const result=await fetch(url+"/api/search")
            await result.text()
            assert.equal(result.status,count<=10?200:429)
            if(count===11)assert(Number(result.headers.get("retry-after"))>0)
          }
          const health=await fetch(url+"/api/health")
          assert.equal(health.status,200)
          await health.text()
        } finally { await app.close() }
      }
    `;
    execFileSync(
      process.execPath,
      ["--input-type=module", "-e", `import * as skill from "./out/${file}.js";${call}`],
      { cwd: dir, stdio: "inherit", timeout: 30000 },
    );
  }
  process.stdout.write(
    `Validated ${skills.length} skills, ${ids.length} roadmap IDs, ${prompts.size} scenarios and ${examples.size} TypeScript examples. Ran each skill entry example.\n`,
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
