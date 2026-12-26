import type { Rule } from "eslint";
const valid: Rule.RuleModule = {
  meta: { type: "problem", schema: [], messages: { invalid: "Invalid NestShield {{field}}." } },
  create(context) {
    return {
      "Decorator > CallExpression": function (node: any) {
        if (node.callee.type !== "Identifier") return;
        let scope = context.sourceCode.getScope(node);
        while (scope && !scope.set.has(node.callee.name) && scope.upper) scope = scope.upper;
        const def = scope.set.get(node.callee.name)?.defs[0];
        if (
          def?.type !== "ImportBinding" ||
          def.node.type !== "ImportSpecifier" ||
          !["@usex/nest-shield", "@usex/nest-shield/decorators"].includes(
            String(def.parent?.source.value),
          )
        )
          return;
        const name = def.node.imported.type === "Identifier" ? def.node.imported.name : "";
        const report = (field: string) =>
          context.report({ node, messageId: "invalid", data: { field } });
        function check(value: any, field: string) {
          const literal =
            value?.type === "UnaryExpression" &&
            value.operator === "-" &&
            value.argument.type === "Literal"
              ? -value.argument.value
              : value?.type === "Literal"
                ? value.value
                : undefined;
          if (literal === undefined) return;
          const validNumber =
            Number.isFinite(literal) &&
            (field === "points"
              ? Number.isInteger(literal) && literal >= 0
              : literal > 0 && (field === "duration" || Number.isSafeInteger(literal)));
          if (!validNumber || (field === "Timeout" && literal > 2147483647)) report(field);
        }
        const arg = node.arguments[0];
        if (name === "Timeout") {
          if (node.arguments.length !== 1) report(name);
          else check(arg, name);
        }
        if (name === "BypassShield" && node.arguments.length) report(name);
        if (name !== "RateLimit") return;
        if (node.arguments.length > 1 || arg?.type === "Literal") report(name);
        if (arg?.type === "ObjectExpression")
          for (const prop of arg.properties) {
            if (prop.type !== "Property" || prop.computed) continue;
            const key = prop.key.name ?? prop.key.value;
            if (["points", "duration", "cost"].includes(key)) check(prop.value, key);
          }
      },
    };
  },
};
export const rules = { "valid-decorators": valid };
export default { rules };
