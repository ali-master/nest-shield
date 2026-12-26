import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { expect, it } from "vite-plus/test";
import { McpToolProtection } from "../../src/index.js";

function setup() {
  return new McpToolProtection({
    read: {
      maxConcurrent: 1,
      rules: [{ id: "calls", by: ["operation", "user"], period: 60000, limit: 1 }],
    },
  });
}

it("enforces tool quotas through the MCP server and client protocol", async () => {
  const shield = setup();
  const server = new McpServer({ name: "test", version: "1" });
  const client = new Client({ name: "client", version: "1" });
  let calls = 0;
  server.registerTool("read", {}, (extra) =>
    shield.execute(
      "read",
      { user: "a" },
      async () => {
        calls++;
        return { content: [{ type: "text" as const, text: "ok" }] };
      },
      extra.signal,
    ),
  );
  const [a, b] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(a);
    await client.connect(b);
    expect((await client.callTool({ name: "read" })).content).toEqual([
      { type: "text", text: "ok" },
    ]);
    expect((await client.callTool({ name: "read" })).isError).toBe(true);
    expect(calls).toBe(1);
  } finally {
    await client.close();
    await server.close();
  }
});

it("limits in-flight work before charging and denies unlisted tools", async () => {
  const shield = setup();
  const call = () => shield.execute("read", { user: "b" }, async () => 1);
  await shield.execute("read", { user: "a" }, async () => {
    await expect(call()).rejects.toThrow("full");
  });
  await expect(call()).resolves.toBe(1);
  await expect(shield.execute("other", {}, async () => 1)).rejects.toThrow("unapproved");
});
