import type { CanActivate, DynamicModule, ExecutionContext } from "@nestjs/common";
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  Inject,
  Injectable,
  Module,
  Post,
  Sse,
  UseGuards,
} from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { readFileSync } from "node:fs";
import { distinctUntilChanged, map, timer } from "rxjs";
import { z } from "zod";
import type { PolicyRuntime } from "../engine/runtime.js";
import { compareTraffic } from "../engine/policy-action.js";
import { validatePolicy } from "../engine/policies.js";

export interface PolicyDashboardOptions {
  runtime: PolicyRuntime;
  authorize: (request: any, access: "view" | "edit") => boolean | Promise<boolean>;
}
const token = Symbol("policy.dashboard");

@Injectable()
class DashboardAccess implements CanActivate {
  constructor(@Inject(token) private readonly options: PolicyDashboardOptions) {}
  async canActivate(ctx: ExecutionContext) {
    const request = ctx.switchToHttp().getRequest();
    const edit = request.method === "POST";
    if (
      edit &&
      (request.headers["x-shield-edit"] !== "1" ||
        (request.headers["sec-fetch-site"] && request.headers["sec-fetch-site"] !== "same-origin"))
    )
      return false;
    return (await this.options.authorize(request, edit ? "edit" : "view")) === true;
  }
}

const update = z.strictObject({ expectedVersion: z.int().positive(), policy: z.unknown() });
@ApiExcludeController()
@Controller("shield/policies")
@UseGuards(DashboardAccess)
class PolicyDashboardController {
  constructor(@Inject(token) private readonly options: PolicyDashboardOptions) {}

  @Get()
  @Header("Content-Type", "text/html; charset=utf-8")
  @Header("Cache-Control", "no-store")
  @Header(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  )
  page() {
    return readFileSync(
      new URL("../dashboards/policies.html", import.meta.resolve("@usex/nest-shield")),
      "utf8",
    );
  }

  @Sse("events")
  events() {
    const { runtime } = this.options;
    return timer(0, 250).pipe(
      map((tick) => ({
        version: runtime.book.version,
        sequence: runtime.sequenceNumber,
        heartbeat: Math.floor(tick / 60),
      })),
      distinctUntilChanged(
        (a, b) =>
          a.version === b.version && a.sequence === b.sequence && a.heartbeat === b.heartbeat,
      ),
      map(() => ({ data: runtime.snapshot() })),
    );
  }

  @Post("preview")
  preview(@Body() body: unknown) {
    const parsed = update.extend({ traffic: z.unknown() }).safeParse(body);
    if (!parsed.success)
      throw new BadRequestException("Expected revision, policy and sample traffic");
    const book = this.options.runtime.book;
    if (parsed.data.expectedVersion !== book.version)
      throw new ConflictException("Reload the latest revision");
    try {
      return compareTraffic(book.current.policy, parsed.data.policy, parsed.data.traffic);
    } catch {
      throw new BadRequestException("Check policy, traffic size and subject fields");
    }
  }
  @Post("publish")
  publish(@Body() body: unknown) {
    const { book } = this.options.runtime;
    const parsed = update.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Expected policy and revision");
    if (parsed.data.expectedVersion !== book.version)
      throw new ConflictException("The policy changed. Reload the latest revision.");
    try {
      return book.publish(validatePolicy(parsed.data.policy), parsed.data.expectedVersion);
    } catch (error) {
      if (error instanceof z.ZodError)
        throw new BadRequestException(
          error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`),
        );
      if (error instanceof TypeError) throw new BadRequestException(error.message);
      throw error;
    }
  }
}

@Module({})
export class PolicyDashboardModule {
  static register(options: PolicyDashboardOptions): DynamicModule {
    if (!options.runtime || typeof options.authorize !== "function")
      throw new TypeError("Provide a policy runtime and authorize callback");
    return {
      module: PolicyDashboardModule,
      controllers: [PolicyDashboardController],
      providers: [DashboardAccess, { provide: token, useValue: options }],
    };
  }
}
