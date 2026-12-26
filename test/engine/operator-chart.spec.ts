import { expect, it } from "vite-plus/test";
import { validatePolicy } from "../../src/index.js";
import { readFileSync } from "node:fs";
import { parse, parseAllDocuments } from "yaml";
it("uses namespaced role bindings and a nonroot operator", () => {
  const template = readFileSync("deploy/chart/templates/operator.yaml", "utf8")
    .replaceAll("{{ .Release.Name }}", "lab")
    .replaceAll("{{ .Release.Namespace }}", "lab")
    .replaceAll("{{ .Values.image | quote }}", "test:local");
  const objects = parseAllDocuments(template).map((d) => d.toJS());
  expect(objects.map((d) => d.kind)).toEqual([
    "ServiceAccount",
    "Role",
    "RoleBinding",
    "Deployment",
  ]);
  expect(objects[1].rules[1].verbs).toEqual(["get", "create", "update"]);
  expect(objects[3].spec.template.spec.securityContext.runAsNonRoot).toBe(true);
  expect(
    validatePolicy(parse(readFileSync("deploy/example.yaml", "utf8")).spec).rules,
  ).toHaveLength(1);
});
