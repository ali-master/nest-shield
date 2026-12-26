import { it, expect } from "vite-plus/test";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { BandwidthLimit } from "../../src/index.js";
it("counts bytes before forwarding and keeps upload and download counters separate", async () => {
  const rates = new BandwidthLimit({ limit: 4, windowMs: 60000 }, { limit: 6, windowMs: 60000 });
  let text = "";
  const copy = (chunks: string[], dir: "upload" | "download") =>
    pipeline(
      Readable.from(chunks),
      rates.meter("x", dir),
      new Writable({
        write(chunk, _encoding, done) {
          text += String(chunk);
          done();
        },
      }),
    );
  await expect(copy(["😀", "!"], "upload")).rejects.toThrow("upload");
  expect(text).toBe("😀");
  await copy(["abc"], "download");
  await expect(copy(["1234"], "download")).rejects.toThrow("download");
  expect(text).toBe("😀abc");
});
