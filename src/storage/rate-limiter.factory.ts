import { RateLimiterMemory, RateLimiterRedis, RateLimiterMemcache } from "rate-limiter-flexible";
import type { IRateLimiterOptions, RateLimiterAbstract } from "rate-limiter-flexible";
import type { IStorageAdapter, IStorageConfig } from "../interfaces/index.js";
import { ConfigurationException } from "../core/exceptions.js";

/** Uses atomic backend counters and the same namespace as the application's storage. */
export function createStorageRateLimiter(
  config: IStorageConfig | undefined,
  storage: IStorageAdapter,
  options: IRateLimiterOptions,
): RateLimiterAbstract {
  const opts = {
    ...options,
    keyPrefix: `${storage.getKeyPrefix?.() || "nest-shield"}:${options.keyPrefix}`,
  };
  if (!config || config.type === "memory") return new RateLimiterMemory(opts);
  if (config.type === "redis" && storage.getClient) {
    return new RateLimiterRedis({ ...opts, storeClient: storage.getClient() });
  }
  if (config.type === "memcached" && storage.getRateLimiterClient) {
    return new RateLimiterMemcache({ ...opts, storeClient: storage.getRateLimiterClient() });
  }
  throw new ConfigurationException(
    "Rate limiting and throttling require memory, Redis, or Memcached atomic counters",
  );
}
