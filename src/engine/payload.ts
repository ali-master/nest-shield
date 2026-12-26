import { BudgetExceeded, positive } from "./window.js";

export class PayloadLimit {
  constructor(
    readonly bytes: number,
    readonly depth: number,
  ) {
    positive(bytes, "bytes");
    positive(depth, "depth");
  }
  async read(source: AsyncIterable<Uint8Array | string>) {
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of source) {
      size += typeof part === "string" ? Buffer.byteLength(part) : part.byteLength;
      if (size > this.bytes) throw new BudgetExceeded("payload bytes");
      if (part.length) parts.push(Buffer.from(part));
    }
    return Buffer.concat(parts, size);
  }
  parse(body: Uint8Array | string): unknown {
    if ((typeof body === "string" ? Buffer.byteLength(body) : body.byteLength) > this.bytes)
      throw new BudgetExceeded("payload bytes");
    const value: unknown = JSON.parse(
      typeof body === "string" ? body : new TextDecoder("utf-8", { fatal: true }).decode(body),
    );
    const stack = [{ value, level: 1 }];
    while (stack.length) {
      const node = stack.pop()!;
      if (!node.value || typeof node.value !== "object") continue;
      if (node.level > this.depth) throw new BudgetExceeded("payload depth");
      for (const child of Object.values(node.value))
        stack.push({ value: child, level: node.level + 1 });
    }
    return value;
  }
}
