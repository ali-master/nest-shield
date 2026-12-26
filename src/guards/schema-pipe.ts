import { BadRequestException } from "@nestjs/common";
import type { PipeTransform } from "@nestjs/common";
import type { ZodType } from "zod";
export class ShieldSchemaPipe<T> implements PipeTransform<unknown, Promise<T>> {
  constructor(private readonly schema: ZodType<T>) {}
  async transform(value: unknown) {
    const result = await this.schema.safeParseAsync(value);
    if (!result.success) throw new BadRequestException("Request does not match schema");
    return result.data;
  }
}
