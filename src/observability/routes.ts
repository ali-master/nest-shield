import type { INestApplication } from "@nestjs/common";
import { RequestMethod } from "@nestjs/common";
import {
  METHOD_METADATA,
  MODULE_PATH,
  PATH_METADATA,
  VERSION_METADATA,
} from "@nestjs/common/constants.js";
import { ApplicationConfig, MetadataScanner, ModulesContainer } from "@nestjs/core";
import { RoutePathFactory } from "@nestjs/core/router/route-path-factory.js";
import { DI_TOKENS } from "../core/di-tokens.js";
import {
  excludedPath,
  protectionEnabled,
  protectionMetadata,
  trustedBypassPaths,
} from "../core/protection-metadata.js";
import type { Protection } from "../core/protection-metadata.js";
import type { IShieldConfig } from "../interfaces/index.js";

const mechanisms: Protection[] = ["rateLimit", "throttle", "overload", "circuitBreaker"];

interface ShieldRoute {
  method: string;
  path: string;
  handler: string;
  protections: Protection[];
  shadow: boolean;
  bypass: boolean;
  excluded: boolean;
  disabled: boolean;
  conditional: boolean;
}

export function shieldRoutes(app: INestApplication) {
  const config = app.get<IShieldConfig>(DI_TOKENS.SHIELD_MODULE_OPTIONS);
  const modules = app.get(ModulesContainer);
  const nest = app.get(ApplicationConfig);
  const paths = new RoutePathFactory(nest);
  const scanner = new MetadataScanner();
  const versioningOptions = nest.getVersioning();
  const routes: ShieldRoute[] = [];
  for (const module of modules.values()) {
    const modulePath =
      Reflect.getMetadata(MODULE_PATH + modules.applicationId, module.metatype) ??
      Reflect.getMetadata(MODULE_PATH, module.metatype);
    for (const { metatype: controller } of module.controllers.values()) {
      if (!controller?.prototype) continue;
      for (const name of scanner.getAllMethodNames(controller.prototype)) {
        const handler = controller.prototype[name];
        const method: RequestMethod | undefined = Reflect.getMetadata(METHOD_METADATA, handler);
        if (method === undefined) continue;
        const metadata = protectionMetadata(controller, handler);
        const protections = mechanisms.filter((type) => protectionEnabled(type, metadata, config));
        const shadow =
          protections.includes("rateLimit") &&
          (metadata.rateLimit?.mode ?? config.rateLimit?.mode) === "shadow";
        const routePaths = paths.create(
          {
            modulePath,
            ctrlPath: Reflect.getMetadata(PATH_METADATA, controller),
            methodPath: Reflect.getMetadata(PATH_METADATA, handler),
            controllerVersion:
              Reflect.getMetadata(VERSION_METADATA, controller) ??
              versioningOptions?.defaultVersion,
            methodVersion: Reflect.getMetadata(VERSION_METADATA, handler),
            versioningOptions,
            globalPrefix: nest.getGlobalPrefix(),
          },
          method,
        );
        for (const path of routePaths) {
          const dynamicFilter =
            /[:*{]/.test(path) &&
            !!(config.global?.includePaths?.length || config.global?.excludePaths?.length);
          const bypass = !!metadata.bypass || metadata.shield?.enabled === false;
          const excluded = !dynamicFilter && excludedPath(path, config.global);
          routes.push({
            method: RequestMethod[method],
            path,
            handler: `${controller.name}.${name}`,
            protections,
            shadow,
            bypass,
            excluded,
            disabled: !config.global?.enabled,
            conditional: dynamicFilter || trustedBypassPaths.includes(path),
          });
        }
      }
    }
  }
  return routes;
}

function coverageStatus(route: ShieldRoute) {
  if (route.bypass) return "bypassed";
  if (route.disabled) return "disabled";
  if (route.excluded) return "excluded";
  if (!route.protections.length) return "unprotected";
  if (route.shadow && route.protections.length === 1) return "shadow";
  return route.conditional ? "conditional" : "protected";
}

/** Inspect configured Nest HTTP routes without running handlers or policy callbacks. */
export function getShieldCoverage(app: INestApplication) {
  const summary = {
    total: 0,
    protected: 0,
    conditional: 0,
    shadow: 0,
    unprotected: 0,
    bypassed: 0,
    excluded: 0,
    disabled: 0,
  };
  const routes = shieldRoutes(app).map((route) => {
    const status = coverageStatus(route);
    summary.total++;
    summary[status]++;
    return { ...route, status } as const;
  });
  return { summary, routes };
}
