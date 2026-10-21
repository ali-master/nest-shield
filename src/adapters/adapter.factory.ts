import type { Type } from "@nestjs/common";
import type { HttpAdapterHost } from "@nestjs/core";
import type { IHttpAdapter, IAdapterConfig } from "../interfaces/index.js";
import { AdapterType } from "../core/constants.js";
import { ConfigurationException } from "../core/exceptions.js";
import { ExpressAdapter } from "./express.adapter.js";
import { FastifyAdapter } from "./fastify.adapter.js";
import type { BaseHttpAdapter } from "./base-http.adapter.js";

/** Selects Shield's request handling contract from the application's Nest HTTP adapter. */
export class AdapterFactory {
  /** Honors custom adapters and reports explicit platform mismatches before serving requests. */
  static create(config: IAdapterConfig, httpAdapterHost?: HttpAdapterHost): IHttpAdapter {
    if (config.customAdapter) {
      return config.customAdapter;
    }

    const actualType = httpAdapterHost?.httpAdapter?.getType();
    if (config.type !== AdapterType.AUTO && actualType && config.type !== actualType) {
      throw new ConfigurationException(
        `Shield adapter '${config.type}' does not match Nest HTTP adapter '${actualType}'. Use adapters.type: 'auto'.`,
      );
    }

    switch (config.type) {
      case AdapterType.EXPRESS:
        return new ExpressAdapter();

      case AdapterType.FASTIFY:
        return new FastifyAdapter();

      case AdapterType.AUTO:
        return AdapterFactory.detectAdapter(httpAdapterHost);

      default:
        throw new ConfigurationException(
          `Unknown adapter type: ${config.type}. Valid types are: ${Object.values(AdapterType).join(", ")}`,
        );
    }
  }

  /** Uses Nest's public adapter identity so wrappers and plugins cannot alter detection. */
  private static detectAdapter(httpAdapterHost?: HttpAdapterHost): IHttpAdapter {
    if (!httpAdapterHost) {
      throw new ConfigurationException(
        "HttpAdapterHost not available. Please specify adapter type explicitly or provide a custom adapter.",
      );
    }

    const httpAdapter = httpAdapterHost.httpAdapter;

    if (!httpAdapter) {
      throw new ConfigurationException("No HTTP adapter found");
    }

    if (httpAdapter.getType() === AdapterType.EXPRESS) {
      return new ExpressAdapter();
    }

    if (httpAdapter.getType() === AdapterType.FASTIFY) {
      return new FastifyAdapter();
    }

    throw new ConfigurationException(
      "Unable to detect HTTP adapter type. Please specify adapter type explicitly or provide a custom adapter.",
    );
  }

  /** Retains explicit adapter creation for integrations outside a Nest HTTP application. */
  static createAdapter(type: AdapterType | Type<BaseHttpAdapter>): IHttpAdapter {
    if (typeof type === "string") {
      switch (type) {
        case AdapterType.EXPRESS:
          return new ExpressAdapter();
        case AdapterType.FASTIFY:
          return new FastifyAdapter();
        default:
          throw new ConfigurationException(`Unknown adapter type: ${type}`);
      }
    }

    const Adapter = type as new () => IHttpAdapter;
    return new Adapter();
  }
}
