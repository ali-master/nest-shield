import { positive, BudgetExceeded } from "./window.js";
export function jsonComplexity(
  input: unknown,
  { depth = 32, keys = 1000, array = 1000, nodes = 5000 } = {},
) {
  for (const n of [depth, keys, array, nodes]) positive(n, "limit");
  const stack = [{ value: input, d: 1 }];
  let count = 0,
    total = 0;
  while (stack.length) {
    const { value, d } = stack.pop()!;
    if (++count > nodes || d > depth) throw new BudgetExceeded("json depth or nodes");
    if (!value || typeof value !== "object") continue;
    if (Array.isArray(value)) {
      if (value.length > array) throw new BudgetExceeded("array length");
    } else total += Object.keys(value).length;
    if (total > keys) throw new BudgetExceeded("json keys");
    for (const child of Object.values(value)) {
      if (stack.length + count >= nodes) throw new BudgetExceeded("json nodes");
      stack.push({ value: child, d: d + 1 });
    }
  }
  return { nodes: count, keys: total };
}
