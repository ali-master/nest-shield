import { it, expect } from "vite-plus/test";
import { Linter } from "eslint";
import parser from "@babel/eslint-parser";
import plugin from "../../src/tooling/eslint.js";
it("checks actual NestShield bindings and skips dynamic values and other packages", () => {
  const results = new Linter().verify(
    `import {RateLimit as Limit,Timeout,BypassShield} from "@usex/nest-shield";
import {RateLimit} from "other";
class Controller{
@Limit({points:-1,duration:0}) @Timeout(0) @BypassShield(1) bad(){}
@Limit({points:0,duration:seconds}) @RateLimit({points:-1}) good(){}
}`,
    {
      languageOptions: {
        parser,
        parserOptions: {
          requireConfigFile: false,
          babelOptions: {
            babelrc: false,
            configFile: false,
            parserOpts: { plugins: ["decorators-legacy"] },
          },
        },
      },
      plugins: { shield: plugin },
      rules: { "shield/valid-decorators": "error" },
    },
  );
  expect(results.map((r) => r.message)).toEqual([
    "Invalid NestShield points.",
    "Invalid NestShield duration.",
    "Invalid NestShield Timeout.",
    "Invalid NestShield BypassShield.",
  ]);
});
