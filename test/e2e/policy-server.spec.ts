import { expect, it } from "vite-plus/test";
import { spawn } from "node:child_process";
import {
  createProtocolConnection,
  StreamMessageReader,
  StreamMessageWriter,
} from "vscode-languageserver/node.js";
it("reports invalid policy and serves completions", async () => {
  const child = spawn(process.execPath, [".test-dist/src/tooling/policy-server.js", "--stdio"]);
  const c = createProtocolConnection(
    new StreamMessageReader(child.stdout),
    new StreamMessageWriter(child.stdin),
  );
  try {
    c.listen();
    const result = await c.sendRequest("initialize", {
      processId: null,
      rootUri: null,
      capabilities: {},
    });
    expect(result).toHaveProperty("capabilities");
    await c.sendNotification("initialized", {});
    const uri = "file:///nestshield.json";
    const diagnostics = new Promise((resolve) => {
      c.onNotification("textDocument/publishDiagnostics", resolve);
    });
    await c.sendNotification("textDocument/didOpen", {
      textDocument: { uri, version: 1, languageId: "json", text: "{}" },
    });
    expect(await diagnostics).toMatchObject({ uri, diagnostics: [{ severity: 1 }] });
    expect(
      await c.sendRequest("textDocument/completion", {
        textDocument: { uri },
        position: { line: 0, character: 0 },
      }),
    ).toContainEqual(expect.objectContaining({ label: "limit" }));
  } finally {
    c.dispose();
    child.kill();
  }
});
