import "reflect-metadata";
import { Controller, Get, Module, UseGuards } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { PolicyBook, PolicyRuntime, PolicyDashboardModule, PolicyGuard } from "@usex/nest-shield";

const runtime = new PolicyRuntime(
  new PolicyBook({
    rules: [
      { id: "workspace", by: ["tenant"], limit: 40, period: "daily" },
      { id: "search", by: ["tenant", "user"], limit: 3, period: 60000 },
    ],
  }),
);

@Controller()
class Example {
  @Get("search")
  @UseGuards(new PolicyGuard(runtime, () => ({ subject: { tenant: "demo", user: "reader" } })))
  search() {
    return { ok: true };
  }
}

@Module({
  imports: [
    PolicyDashboardModule.register({
      runtime,
      authorize: (request) =>
        request.socket.remoteAddress === "127.0.0.1" &&
        /^127\.0\.0\.1:\d+$/.test(request.headers.host ?? ""),
    }),
  ],
  controllers: [Example],
})
class Studio {}

const app = await NestFactory.create(Studio, { logger: false });
await app.listen(Number(process.env.PORT ?? 3010), "127.0.0.1");
console.log(`${await app.getUrl()}/shield/policies`);
