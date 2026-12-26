import type { ZodType } from "zod";
import { identity } from "./window.js";
export function protectedTool<T, R>(
  name: string,
  schema: ZodType<T>,
  authorize: (actor: string, name: string, args: T) => Promise<boolean>,
  execute: (args: T) => Promise<R>,
) {
  identity(name);
  return async (actor: string, input: unknown) => {
    identity(actor);
    const result = await schema.safeParseAsync(input);
    if (!result.success || (await authorize(actor, name, result.data)) !== true)
      throw new Error("Tool denied");
    return execute(result.data);
  };
}
