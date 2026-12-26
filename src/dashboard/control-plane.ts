import {
  Controller,
  Module,
  Get,
  Inject,
  Req,
  Post,
  Header,
  Body,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import type { DynamicModule } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { PolicyAccess } from "../engine/policy-rbac.js";
import type { PolicyGrant } from "../engine/policy-rbac.js";
import type { PolicyChannel } from "../engine/distribution.js";
import { identity } from "../engine/window.js";
export interface ManagedService {
  service: string;
  environment: string;
  channel: PolicyChannel;
  grants: ReadonlyMap<string, readonly PolicyGrant[]>;
}
export interface ControlOptions {
  targets: readonly ManagedService[];
  authenticate: (req: any) => Promise<{ id: string; roles: readonly string[] } | null>;
}
const token = Symbol("shield.control");
const command = z.strictObject({
  service: z.string(),
  environment: z.string(),
  action: z.enum(["read", "save", "approve", "publish"]),
  version: z.int().positive(),
  generation: z.int().nonnegative(),
  policy: z.unknown().optional(),
});
@ApiExcludeController()
@Controller("shield/control")
class ControlController {
  constructor(@Inject(token) private readonly config: ControlOptions) {}
  private async actor(req: any) {
    const actor = await this.config.authenticate(req);
    if (!actor) throw new ForbiddenException();
    return actor;
  }
  @Get()
  @Header("Content-Type", "text/html; charset=utf-8")
  @Header("Cache-Control", "no-store")
  @Header(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  )
  async page(@Req() req: any) {
    await this.actor(req);
    return readFileSync(
      new URL("../dashboards/control.html", import.meta.resolve("@usex/nest-shield")),
      "utf8",
    );
  }
  @Get("targets")
  @Header("Cache-Control", "no-store")
  async targets(@Req() req: any) {
    const actor = await this.actor(req);
    return Promise.all(
      this.config.targets
        .filter((t) => actor.roles.some((r) => t.grants.get(r)?.includes("read")))
        .map(async ({ service, environment, channel }) => ({
          service,
          environment,
          ...(await channel.current()),
        })),
    );
  }
  @Post("command")
  @Header("Cache-Control", "no-store")
  async execute(@Req() req: any, @Body() body: unknown) {
    const actor = await this.actor(req);
    const site = req.headers["sec-fetch-site"];
    if (req.headers["x-shield-edit"] !== "1" || (site && site !== "same-origin"))
      throw new ForbiddenException();
    const parsed = command.safeParse(body);
    if (!parsed.success) throw new BadRequestException();
    const { service, environment, action, version, generation, policy } = parsed.data;
    const t = this.config.targets.find(
      (s) => s.service === service && s.environment === environment,
    );
    if (!t) throw new ForbiddenException();
    const access = new PolicyAccess(t.channel, t.grants).as(actor.id, actor.roles);
    try {
      switch (action) {
        case "save":
          return await access.save(version, policy);
        case "approve":
          await access.approve(version);
          return { approved: true };
        case "publish":
          return await access.publish(version, generation);
        case "read":
          return await access.read(version);
      }
    } catch (error) {
      if (error instanceof Error && error.message === "Permission denied")
        throw new ForbiddenException();
      if (error instanceof z.ZodError || error instanceof TypeError)
        throw new BadRequestException("Invalid policy");
      if (
        error instanceof Error &&
        [
          "Revision missing",
          "Revision exists",
          "Stale deployment",
          "Missing approval",
          "Independent approval required",
          "Already approved",
        ].includes(error.message)
      )
        throw new ConflictException(error.message);
      throw error;
    }
  }
}
@Module({})
export class ShieldControlModule {
  static register(options: ControlOptions): DynamicModule {
    const names = options.targets.map((t) =>
      JSON.stringify([identity(t.service), identity(t.environment)]),
    );
    if (
      !names.length ||
      new Set(names).size !== names.length ||
      new Set(options.targets.map((t) => t.channel.repo.name)).size !== names.length
    )
      throw new RangeError("Duplicate or missing control targets");
    return {
      module: ShieldControlModule,
      controllers: [ControlController],
      providers: [{ provide: token, useValue: options }],
    };
  }
}
