import type { IncomingHttpHeaders } from "node:http";

/** HTTP fields used by Shield, without requiring the consumer to install either framework's types. */
export interface IHttpRequest {
  headers: IncomingHttpHeaders;
  method: string;
  url: string;
  ip?: string;
  path?: string;
  originalUrl?: string;
  protocol?: string;
  host?: string;
  hostname?: string;
  socket?: { remoteAddress?: string };
  connection?: { remoteAddress?: string };
  body?: any;
  query?: unknown;
  params?: unknown;
  cookies?: Record<string, any>;
  route?: { path?: string };
  routeOptions?: { url?: string };
  raw?: unknown;
}

/** Express response operations used to send a protected response. */
export interface IExpressResponse {
  headersSent: boolean;
  setHeader(name: string, value: string): unknown;
  status(code: number): IExpressResponse;
  json(data: any): unknown;
}

/** Fastify reply operations used to send a protected response. */
export interface IFastifyReply {
  sent: boolean;
  header(name: string, value: string): unknown;
  status(code: number): IFastifyReply;
  send(data: any): unknown;
  raw: unknown;
}
