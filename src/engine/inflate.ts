import { gunzip, inflate, brotliDecompress } from "node:zlib";
import { positive } from "./window.js";
export async function decodeBody(
  bytes: Uint8Array,
  encoding: "gzip" | "br" | "deflate",
  maxBytes: number,
  maxRatio: number,
) {
  const maxOutputLength = Math.min(
    positive(maxBytes, "maxBytes"),
    bytes.byteLength * positive(maxRatio, "maxRatio"),
  );
  const decode:
    | ((
        input: Uint8Array,
        opts: { maxOutputLength: number },
        callback: (err: Error | null, data: Buffer) => void,
      ) => void)
    | undefined =
    encoding === "gzip"
      ? gunzip
      : encoding === "br"
        ? brotliDecompress
        : encoding === "deflate"
          ? inflate
          : undefined;
  if (!decode || !maxOutputLength) throw new TypeError("Unsupported body");
  return new Promise<Buffer>((resolve, reject) =>
    decode(bytes, { maxOutputLength }, (error, result) =>
      error ? reject(error) : resolve(result),
    ),
  );
}
