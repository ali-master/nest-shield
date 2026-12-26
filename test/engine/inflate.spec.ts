import { expect, it } from "vite-plus/test";
import { decodeBody } from "../../src/index.js";
import { gzipSync, deflateSync, brotliCompressSync } from "node:zlib";
it("limits inflation", async () => {
  const raw = Buffer.alloc(4096);
  const g = gzipSync(raw);
  for (const [encoding, compressed] of [
    ["gzip", g],
    ["br", brotliCompressSync(raw)],
    ["deflate", deflateSync(raw)],
  ] as const)
    expect(await decodeBody(compressed, encoding, 4096, 1024)).toEqual(raw);
  await expect(decodeBody(g, "gzip", 4095, 1024)).rejects.toThrow();
  await expect(decodeBody(g, "gzip", 5000, 2)).rejects.toThrow();
  await expect(decodeBody(raw, "gzip", 5000, 2)).rejects.toThrow();
});
