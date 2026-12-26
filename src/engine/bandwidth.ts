import { Transform } from "node:stream";
import { WindowBudget, identity } from "./window.js";
import type { WindowLimit } from "./window.js";
export class BandwidthLimit {
  private readonly budgets: { upload: WindowBudget; download: WindowBudget };
  constructor(upload: WindowLimit, download: WindowLimit) {
    this.budgets = {
      upload: new WindowBudget(upload, "upload bytes"),
      download: new WindowBudget(download, "download bytes"),
    };
  }
  meter(key: string, direction: "upload" | "download") {
    const budget = this.budgets[direction];
    identity(key);
    return new Transform({
      transform(chunk: Buffer, _encoding, done) {
        try {
          if (chunk.length) budget.consume(key, chunk.length);
        } catch (error) {
          done(error as Error);
          return;
        }
        done(null, chunk);
      },
    });
  }
}
