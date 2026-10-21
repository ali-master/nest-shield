import { Injectable } from "@nestjs/common";
import type { IHttpRequest, IExpressResponse } from "./http.types.js";
import { BaseHttpAdapter } from "./base-http.adapter.js";

@Injectable()
export class ExpressAdapter extends BaseHttpAdapter {
  getRequest<T = IHttpRequest>(context: any): T {
    return context.switchToHttp().getRequest();
  }

  getResponse<T = IExpressResponse>(context: any): T {
    return context.switchToHttp().getResponse();
  }

  getIp(request: IHttpRequest): string {
    const ip =
      request.ip ||
      request.connection?.remoteAddress ||
      request.socket?.remoteAddress ||
      "127.0.0.1";

    if (ip.startsWith("::ffff:")) {
      return ip.substring(7);
    }

    return ip;
  }

  getUserAgent(request: IHttpRequest): string {
    return request.headers["user-agent"] || "";
  }

  getPath(request: IHttpRequest): string {
    return request.path || request.url.split("?")[0] || "/";
  }

  getMethod(request: IHttpRequest): string {
    return request.method;
  }

  getHeaders(request: IHttpRequest): Record<string, string> {
    return this.normalizeHeaders(request.headers);
  }

  setHeaders(response: IExpressResponse, headers: Record<string, string>): void {
    for (const [key, value] of Object.entries(headers)) {
      response.setHeader(key, value);
    }
  }

  send(response: IExpressResponse, data: any, statusCode: number = 200): void {
    if (!response.headersSent) {
      response.status(statusCode).json(data);
    }
  }

  getBody(request: IHttpRequest): any {
    return request.body;
  }

  getQuery(request: IHttpRequest): any {
    return request.query;
  }

  getParams(request: IHttpRequest): any {
    return request.params;
  }

  /** Defers forwarded protocol and host trust to the application's HTTP server. */
  getProtocol(request: IHttpRequest): string {
    return request.protocol || "http";
  }

  /** Uses the server-resolved host, including its port, without trusting forwarded headers itself. */
  getHost(request: IHttpRequest): string {
    return request.host || request.headers.host || request.hostname || "localhost";
  }

  getUrl(request: IHttpRequest): string {
    const protocol = this.getProtocol(request);
    const host = this.getHost(request);
    const path = request.originalUrl || request.url || "/";
    return `${protocol}://${host}${path}`;
  }
}
