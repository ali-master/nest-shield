import { amount } from "./tier-price.js";
import { BudgetExceeded } from "./window.js";
export async function* limitStreamCost<T>(
  stream: AsyncIterable<T>,
  limit: number,
  cost: (chunk: T) => number,
  controller?: AbortController,
) {
  let left = amount(limit);
  for await (const chunk of stream) {
    left -= amount(cost(chunk));
    if (left < 0) {
      const error = new BudgetExceeded("stream cost");
      controller?.abort(error);
      throw error;
    }
    yield chunk;
  }
}
