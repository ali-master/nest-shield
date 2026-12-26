import { positive, BudgetExceeded, identity } from "./window.js";
export function socketMessage<T>(
  event: string,
  owner: string,
  raw: string,
  rules: ReadonlyMap<
    string,
    {
      maxBytes: number;
      schema: { parse(input: unknown): T };
      limiter: { consume(key: string): unknown };
    }
  >,
) {
  const rule = rules.get(event);
  if (!rule) throw new Error("Unknown event");
  if (Buffer.byteLength(raw) > positive(rule.maxBytes, "maxBytes"))
    throw new BudgetExceeded("message size");
  const charged = rule.limiter.consume(JSON.stringify([identity(event), identity(owner)]));
  return Promise.resolve(charged).then(() => rule.schema.parse(JSON.parse(raw)));
}
