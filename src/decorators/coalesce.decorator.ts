import { RequestCoalescer } from "../services/request-coalescer.js";
import type { ReadIdentity } from "../services/request-coalescer.js";
import { protectMethod } from "./operation.decorator.js";

/** Only use on reads after authorizing each caller. */
export function Coalesce<Args extends unknown[]>(identify: (...args: Args) => ReadIdentity) {
  return protectMethod<Args>(() => {
    const reads = new RequestCoalescer<any>();
    return (run, args) => reads.read(identify(...args), run);
  });
}
