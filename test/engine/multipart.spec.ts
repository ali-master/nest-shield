import { expect, it } from "vite-plus/test";
import { MultipartBudget } from "../../src/index.js";
it("check aggregate and per-file constraints", async () => {
  const make = () => new MultipartBudget({ files: 1, fields: 1, fileBytes: 3, totalBytes: 4 });
  const b = make();
  const write = b.file();
  write(Buffer.alloc(3));
  expect(() => write(Buffer.alloc(1))).toThrow("File size");
  expect(() => b.file()).toThrow("File count");
  const c = make();
  c.field(2);
  expect(() => c.file()(Buffer.alloc(3))).toThrow("Upload");
  expect(() => c.field(0)).toThrow("Field count");
});
