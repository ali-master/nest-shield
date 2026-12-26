#!/usr/bin/env node
import {
  createConnection,
  TextDocumentSyncKind,
  DiagnosticSeverity,
  CompletionItemKind,
} from "vscode-languageserver/node.js";
import { parsePolicy } from "../engine/policies.js";
const connection = createConnection();
connection.onInitialize(() => ({
  capabilities: {
    textDocumentSync: TextDocumentSyncKind.Full,
    completionProvider: { triggerCharacters: ['"'] },
  },
}));
function validate(uri: string, text: string) {
  try {
    parsePolicy(text, /\.ya?ml$/i.test(uri) ? "yaml" : "json");
    void connection.sendDiagnostics({ uri, diagnostics: [] });
  } catch (error) {
    void connection.sendDiagnostics({
      uri,
      diagnostics: [
        {
          range: { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } },
          severity: DiagnosticSeverity.Error,
          source: "NestShield",
          message: error instanceof Error ? error.message : "Invalid policy",
        },
      ],
    });
  }
}
connection.onDidOpenTextDocument(({ textDocument: d }) => validate(d.uri, d.text));
connection.onDidChangeTextDocument(({ textDocument, contentChanges }) => {
  const change = contentChanges.at(-1);
  if (change) validate(textDocument.uri, change.text);
});
connection.onDidCloseTextDocument(({ textDocument }) => {
  void connection.sendDiagnostics({ uri: textDocument.uri, diagnostics: [] });
});
connection.onCompletion(() =>
  ["rules", "id", "by", "limit", "period", "rollover", "overage"].map((label) => ({
    label,
    kind: CompletionItemKind.Property,
  })),
);
connection.listen();
