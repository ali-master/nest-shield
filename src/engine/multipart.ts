import { positive } from "./window.js";
export class MultipartBudget {
  private files = 0;
  private fields = 0;
  private total = 0;
  constructor(
    private readonly limits: {
      files: number;
      fields: number;
      fileBytes: number;
      totalBytes: number;
    },
  ) {
    for (const k of ["files", "fields", "fileBytes", "totalBytes"] as const) positive(limits[k], k);
  }
  private add(n: number) {
    if (!Number.isSafeInteger(n) || n < 0 || this.total + n > this.limits.totalBytes)
      throw new RangeError("Upload byte limit");
    this.total += n;
  }
  field(bytes: number) {
    if (++this.fields > this.limits.fields) throw new RangeError("Field count");
    this.add(bytes);
  }
  file() {
    if (++this.files > this.limits.files) throw new RangeError("File count");
    let bytes = 0;
    return (chunk: Uint8Array) => {
      this.add(chunk.byteLength);
      bytes += chunk.byteLength;
      if (bytes > this.limits.fileBytes) throw new RangeError("File size");
    };
  }
}
