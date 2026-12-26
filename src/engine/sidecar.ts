import { createServer } from "node:http";
import { evaluateGate } from "./adapter.js";
import type { RequestGate } from "./adapter.js";
export function protectionSidecar(gate: RequestGate) {
  return createServer({ maxHeaderSize: 16384, requestTimeout: 10000 }, async (req, res) => {
    req.resume();
    res.setHeader("cache-control", "no-store");
    try {
      const d = await evaluateGate(gate, {
        method: req.method ?? "",
        url: req.url ?? "",
        headers: req.headers,
      });
      res.writeHead(d.allow ? 204 : d.status).end();
    } catch {
      res.writeHead(503).end();
    }
  });
}
