import { positive, identity } from "./window.js";
function unit(v: readonly number[]) {
  const length = Math.sqrt(v.reduce((sum, n) => sum + n * n, 0));
  if (!Number.isFinite(length) || !length) throw new RangeError("Invalid embedding");
  return v.map((n) => n / length);
}
export class SemanticCache {
  private rows: { scope: string; v: number[]; answer: string; end: number }[] = [];
  constructor(
    private readonly max: number,
    private readonly threshold: number,
    private readonly now = Date.now,
  ) {
    positive(max, "max");
    if (!(threshold > 0 && threshold <= 1)) throw new RangeError("Invalid threshold");
  }
  put(scope: string, vector: readonly number[], answer: string, ttlMs: number) {
    this.rows.unshift({
      scope: identity(scope),
      v: unit(vector),
      answer,
      end: positive(this.now() + positive(ttlMs, "ttlMs"), "expiry"),
    });
    if (this.rows.length > this.max) this.rows.pop();
  }
  get(scope: string, vector: readonly number[]) {
    identity(scope);
    const v = unit(vector);
    const now = this.now();
    this.rows = this.rows.filter((r) => r.end > now);
    let best = -1,
      result: string | undefined;
    for (const row of this.rows) {
      if (scope !== row.scope || row.v.length !== v.length) continue;
      const score = row.v.reduce((sum, n, i) => sum + n * v[i], 0);
      if (score >= this.threshold && score > best) {
        best = score;
        result = row.answer;
      }
    }
    return result;
  }
}
