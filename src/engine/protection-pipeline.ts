export type ProtectionStage<C> = (context: C, next: () => Promise<unknown>) => Promise<unknown>;
export async function protectWork<C, T>(
  context: C,
  stages: readonly ProtectionStage<C>[],
  work: () => Promise<T>,
): Promise<T> {
  const chain = [...stages];
  let last = -1;
  async function run(i: number): Promise<unknown> {
    if (i <= last) throw new Error("Repeated continuation");
    last = i;
    return i === chain.length ? work() : chain[i](context, () => run(i + 1));
  }
  return (await run(0)) as T;
}
