export class RetryAllowance {
  private left: number;
  constructor(max: number, header?: string) {
    if (
      !Number.isSafeInteger(max) ||
      max < 0 ||
      (header !== undefined && !/^\d{1,15}$/.test(header))
    )
      throw new RangeError("Invalid retry allowance");
    this.left = Math.min(max, Number(header ?? max));
  }
  take() {
    if (!this.left) return false;
    this.left--;
    return true;
  }
  header() {
    return String(this.left);
  }
  delegate(n: number) {
    if (!Number.isSafeInteger(n) || n < 0 || n > this.left)
      throw new RangeError("Invalid transfer");
    this.left -= n;
    return String(n);
  }
}
