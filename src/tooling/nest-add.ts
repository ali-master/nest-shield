import type { Tree } from "@angular-devkit/schematics";
import { parse } from "@babel/parser";
import { starterPolicy } from "./starter.js";
export function nestAdd({ sourceRoot = "src" }: { sourceRoot?: string } = {}) {
  return (tree: Tree) => {
    if (!/^[\w-]+(?:\/[\w-]+)*$/.test(sourceRoot)) throw new Error("Invalid sourceRoot");
    const path = `${sourceRoot}/app.module.ts`;
    const source = tree.readText(path);
    const opts = { sourceType: "module", plugins: ["typescript", "decorators-legacy"] } as const;
    const ast = parse(source, { ...opts, plugins: [...opts.plugins] });
    const statement = ast.program.body.find(
      (node) =>
        node.type === "ExportNamedDeclaration" &&
        node.declaration?.type === "ClassDeclaration" &&
        node.declaration.id?.name === "AppModule",
    );
    if (
      statement?.type !== "ExportNamedDeclaration" ||
      statement.declaration?.type !== "ClassDeclaration"
    )
      throw new Error("Expected an exported AppModule");
    const call = statement.declaration.decorators?.find(
      (d) =>
        d.expression.type === "CallExpression" &&
        d.expression.callee.type === "Identifier" &&
        d.expression.callee.name === "Module",
    )?.expression;
    if (call?.type !== "CallExpression" || call.arguments[0]?.type !== "ObjectExpression")
      throw new Error("Expected literal Module metadata");
    const metadata = call.arguments[0];
    const imports = metadata.properties.find(
      (p) => p.type === "ObjectProperty" && p.key.type === "Identifier" && p.key.name === "imports",
    );
    if (
      metadata.properties.some(
        (p) => p.type !== "ObjectProperty" || p.computed || p.key.type !== "Identifier",
      ) ||
      (imports && (imports.type !== "ObjectProperty" || imports.value.type !== "ArrayExpression"))
    )
      throw new Error("Expected static module imports");
    const registered =
      imports?.type === "ObjectProperty" &&
      imports.value.type === "ArrayExpression" &&
      imports.value.elements.some(
        (n) =>
          n?.type === "CallExpression" &&
          n.callee.type === "MemberExpression" &&
          n.callee.object.type === "Identifier" &&
          n.callee.object.name === "ShieldModule",
      );
    if (!registered) {
      if (/\bShieldModule\b/.test(source)) throw new Error("Review existing ShieldModule binding");
      const at = (imports?.type === "ObjectProperty" ? imports.value.start : metadata.start)! + 1;
      const config = "ShieldModule.forRoot({ global: { enabled: false } })";
      const insert = imports ? `${config},` : `imports: [${config}],`;
      const updated = `import { ShieldModule } from "@usex/nest-shield";\n${source.slice(0, at)}${insert}${source.slice(at)}`;
      parse(updated, { ...opts, plugins: [...opts.plugins] });
      tree.overwrite(path, updated);
    }
    if (!tree.exists("nestshield.json")) tree.create("nestshield.json", starterPolicy);
    return tree;
  };
}
