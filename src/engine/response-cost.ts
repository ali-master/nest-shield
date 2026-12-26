import { identity, positive } from "./window.js";
export interface ResponseSample {
  status: number;
  bytes: number;
  durationMs: number;
}
export class ResponseCharger {
  constructor(
    private readonly cost: (sample: Readonly<ResponseSample>) => number,
    private readonly post: (key: string, units: number) => unknown,
  ) {}
  async record(key: string, sample: ResponseSample) {
    const { status, bytes, durationMs } = sample;
    if (
      !Number.isInteger(status) ||
      status < 100 ||
      status > 599 ||
      !Number.isSafeInteger(bytes) ||
      bytes < 0 ||
      !Number.isFinite(durationMs) ||
      durationMs < 0
    )
      throw new RangeError("Invalid response");
    identity(key);
    const units = this.cost({ status, bytes, durationMs });
    if (units !== 0) await this.post(key, positive(units, "cost"));
    return units;
  }
}
