import type { ZodType } from "zod";
import { positive, BudgetExceeded } from "./window.js";
export async function validatedOutput<T>(
  work: () => Promise<unknown>,
  schema: ZodType<T>,
  maxBytes: number,
) {
  const result = await schema.safeParseAsync(await work());
  if (!result.success) throw new Error("Invalid tool output");
  const encoded = JSON.stringify(result.data);
  if (encoded === undefined || Buffer.byteLength(encoded) > positive(maxBytes, "maxBytes"))
    throw new BudgetExceeded("tool output");
  return result.data;
}
