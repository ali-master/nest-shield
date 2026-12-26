import { Controller, Module, UseInterceptors } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { GrpcMethod, GrpcStreamMethod, RpcException, Transport } from "@nestjs/microservices";
import type { MicroserviceOptions } from "@nestjs/microservices";
import { credentials, loadPackageDefinition, Metadata } from "@grpc/grpc-js";
import type { ServiceClientConstructor, ServiceError } from "@grpc/grpc-js";
import { loadSync } from "@grpc/proto-loader";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { of, toArray, map } from "rxjs";
import type { Observable } from "rxjs";
import { it, expect } from "vite-plus/test";
import { GrpcProtection } from "../../src/index.js";

const shield = new GrpcProtection(
  {
    calls: { limit: 1, windowMs: 60000 },
    incoming: { limit: 2, windowMs: 60000 },
    outgoing: { limit: 1, windowMs: 60000 },
    identify: (ctx) => ctx.getArgByIndex<Metadata>(1).get("id")[0] as string,
  },
  RpcException,
);
@Controller()
@UseInterceptors(shield)
class Books {
  @GrpcMethod("Books", "Read") read() {
    return { id: 1 };
  }
  @GrpcMethod("Books", "Watch") watch() {
    return of({ id: 1 }, { id: 2 });
  }
  @GrpcStreamMethod("Books", "Upload") upload(input: Observable<unknown>) {
    return input.pipe(
      toArray(),
      map((rows) => ({ id: rows.length })),
    );
  }
}
@Module({ controllers: [Books] })
class App {}

it("maps unary, client and server stream limits to RESOURCE_EXHAUSTED", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ns-"));
  const protoPath = join(dir, "books.proto");
  const url = `unix:${dir}/app.sock`;
  await writeFile(
    protoPath,
    'syntax = "proto3"; package sample; message Book { int32 id=1; } service Books { rpc Read(Book) returns(Book); rpc Watch(Book) returns(stream Book); rpc Upload(stream Book) returns(Book); }',
  );
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(App, {
    transport: Transport.GRPC,
    options: { package: "sample", protoPath, url },
    logger: false,
    abortOnError: false,
  });
  const pkg = loadPackageDefinition(loadSync(protoPath)).sample as {
    Books: ServiceClientConstructor;
  };
  const client = new pkg.Books(url, credentials.createInsecure());
  const meta = new Metadata();
  meta.set("id", "a");
  const read = (headers: Metadata) =>
    new Promise<number>((resolve) =>
      client.Read({}, headers, (err: ServiceError | null) => resolve(err?.code ?? 0)),
    );
  try {
    await app.listen();
    expect(await read(new Metadata())).toBe(16);
    expect(await read(meta)).toBe(0);
    expect(await read(meta)).toBe(8);
    const seen: number[] = [];
    const code = await new Promise<number>((resolve) => {
      client
        .Watch({}, meta)
        .on("data", (row: { id: number }) => seen.push(row.id))
        .on("error", (err: ServiceError) => resolve(err.code))
        .on("end", () => resolve(0));
    });
    expect(code).toBe(8);
    expect(seen).toEqual([1]);
    const upload = await new Promise<number>((resolve) => {
      const call = client.Upload(meta, (err: ServiceError | null) => resolve(err?.code ?? 0));
      for (let id = 1; id <= 3; id++) call.write({ id });
      call.end();
    });
    expect(upload).toBe(8);
  } finally {
    client.close();
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 15000);
