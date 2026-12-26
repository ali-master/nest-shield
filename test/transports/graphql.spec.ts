import { buildSchema, graphql } from "graphql";
import { ExecutionContextHost } from "@nestjs/core/helpers/execution-context-host.js";
import { expect, it, vi } from "vite-plus/test";
import { GraphQLProtection } from "../../src/index.js";

const schema = buildSchema("type Query { book:Book } type Book { title:String author:Book }");
function setup() {
  const guard = new GraphQLProtection(
    {
      maxDepth: 2,
      maxComplexity: 5,
      weights: { title: 2 },
      resolver: { limit: 2, windowMs: 100, maxKeys: 8 },
    },
    (ctx) => String(ctx),
  );
  return (source: string, contextValue = "one") =>
    graphql({
      schema,
      source,
      contextValue,
      fieldResolver: (source, args, ctx, info) => {
        const host = new ExecutionContextHost([source, args, ctx, info]);
        host.setType("graphql");
        guard.canActivate(host);
        return info.fieldName === "title" ? "ok" : {};
      },
    });
}
it("limits depth and charges repeated fragment spreads, aliases and field weights", async () => {
  const run = setup();
  expect((await run("{book{author{title}}}")).errors?.[0].message).toContain("depth");
  expect(
    (await run("{book{...T} b:book{...T}} fragment T on Book{title}")).errors?.[0].message,
  ).toContain("complexity");
  expect((await run("{book{... on Book{title}}}")).errors).toBeUndefined();
});
it("shares resolver usage across aliases and resets each identity independently", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    const run = setup();
    expect((await run("{book{title b:title}}")).errors).toBeUndefined();
    expect((await run("{book{title}}")).errors?.[0].message).toContain("resolver");
    expect((await run("{book{title}}", "two")).errors).toBeUndefined();
    vi.advanceTimersByTime(100);
    vi.setSystemTime(Date.now() + 100);
    expect((await run("{book{title}}")).errors).toBeUndefined();
  } finally {
    vi.useRealTimers();
  }
});
it("rejects unknown identities and invalid costs", () => {
  expect(
    () =>
      new GraphQLProtection(
        {
          maxDepth: 1,
          maxComplexity: 2,
          weights: { book: 0 },
          resolver: { limit: 1, windowMs: 100 },
        },
        () => "",
      ),
  ).toThrow("weight");
  const guard = new GraphQLProtection(
    { maxDepth: 1, maxComplexity: 1, resolver: { limit: 1, windowMs: 10 } },
    () => "",
  );
  expect(() =>
    guard.check(
      {
        operation: { kind: "OperationDefinition" },
        fragments: {},
        fieldName: "x",
        parentType: { name: "Query" },
      },
      {},
    ),
  ).toThrow("identity");
});
