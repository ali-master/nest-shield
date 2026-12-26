import type { IShieldConfig } from "../interfaces/index.js";
import { SHIELD_DECORATORS } from "./constants.js";

export type Protection = "rateLimit" | "throttle" | "overload" | "circuitBreaker";
export type IProtectionMetadata = {
  [K in Protection]?: Partial<NonNullable<IShieldConfig[K]>>;
} & {
  priority?: number;
  bypass?: boolean;
  shield?: { enabled?: boolean; protection?: string[]; priority?: number };
};

export function protectionMetadata(controller: object, handler: object): IProtectionMetadata {
  const read = (key: string) =>
    Reflect.getMetadata(key, handler) ?? Reflect.getMetadata(key, controller);
  return {
    shield: read(SHIELD_DECORATORS.SHIELD),
    circuitBreaker: read(SHIELD_DECORATORS.CIRCUIT_BREAKER),
    rateLimit: read(SHIELD_DECORATORS.RATE_LIMIT),
    throttle: read(SHIELD_DECORATORS.THROTTLE),
    overload: read(SHIELD_DECORATORS.OVERLOAD),
    priority: read(SHIELD_DECORATORS.PRIORITY),
    bypass: read(SHIELD_DECORATORS.BYPASS),
  };
}

export function protectionEnabled(
  name: Protection,
  metadata: IProtectionMetadata,
  config: IShieldConfig,
): boolean {
  return (
    (metadata[name]?.enabled ?? config[name]?.enabled ?? false) &&
    metadata.shield?.protection?.includes(name) !== false
  );
}

export const trustedBypassPaths = ["/health", "/metrics", "/status"];

export function excludedPath(path: string, global: IShieldConfig["global"]): boolean {
  const matches = (pattern: string | RegExp) => {
    if (typeof pattern === "string") return path === pattern;
    pattern.lastIndex = 0;
    return pattern.test(path);
  };
  return (
    !!global?.excludePaths?.some(matches) ||
    (!!global?.includePaths?.length && !global.includePaths.some(matches))
  );
}
