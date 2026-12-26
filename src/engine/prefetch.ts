import { positive } from "./window.js";
export class AdaptivePrefetch {
  private current = 1;
  constructor(private readonly max: number) {
    positive(max, "max");
  }
  async update(
    channel: { prefetch(count: number): Promise<unknown> },
    healthy: boolean,
    free: number,
  ) {
    if (!Number.isSafeInteger(free) || free < 0) throw new RangeError("Invalid slots");
    const next = Math.max(
      1,
      Math.min(this.max, free, healthy ? this.current + 1 : Math.floor(this.current / 2)),
    );
    await channel.prefetch(next);
    this.current = next;
    return next;
  }
}
