import { Injectable } from "@nestjs/common";
import type { RedisOptions } from "ioredis";
import { Redis } from "ioredis";
import { BaseStorageAdapter } from "./base-storage.adapter.js";

export interface RedisStorageOptions extends RedisOptions {
  keyPrefix?: string;
}

@Injectable()
export class RedisStorageAdapter extends BaseStorageAdapter {
  private client: Redis;
  private readonly ownsClient: boolean;
  private readonly onError = (error: Error): void => {
    this.logger.error("Redis client error", error);
  };

  constructor(options?: RedisStorageOptions | Redis) {
    // Pass keyPrefix to base class constructor if provided
    const redisOptions = options && !("get" in options) ? options : undefined;
    super("RedisStorageAdapter", redisOptions?.keyPrefix ?? "shield");

    this.ownsClient = !(options && "get" in options && "set" in options);
    if (options && "get" in options && "set" in options) {
      this.client = options;
    } else {
      const redisOpts = (options as RedisStorageOptions) || {};
      this.client = new Redis({
        host: "localhost",
        port: 6379,
        // High-performance optimizations
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        lazyConnect: true,
        // Connection optimizations
        family: 4,
        keepAlive: 30000,
        connectTimeout: 10000,
        commandTimeout: 5000,
        db: 0,
        ...redisOpts,
        keyPrefix: undefined,
      });
    }

    this.client.on("error", this.onError);
  }

  async get(key: string): Promise<any> {
    try {
      const fullKey = this.getKey(key);
      const value = await this.client.get(fullKey);
      if (!value) return null;

      return this.safeJsonParse(value);
    } catch (error) {
      this.handleError(error as Error, "get");
      return null;
    }
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const fullKey = this.getKey(key);
      const serialized = JSON.stringify(value);

      if (ttl && ttl > 0) {
        await this.client.setex(fullKey, ttl, serialized);
      } else {
        await this.client.set(fullKey, serialized);
      }
    } catch (error) {
      this.handleError(error as Error, "set");
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const fullKey = this.getKey(key);
      await this.client.del(fullKey);
    } catch (error) {
      this.handleError(error as Error, "delete");
    }
  }

  async increment(key: string, value: number = 1): Promise<number> {
    try {
      const fullKey = this.getKey(key);
      return await this.client.incrby(fullKey, value);
    } catch (error) {
      this.handleError(error as Error, "increment");
      return 0;
    }
  }

  async decrement(key: string, value: number = 1): Promise<number> {
    try {
      const fullKey = this.getKey(key);
      return await this.client.decrby(fullKey, value);
    } catch (error) {
      this.handleError(error as Error, "decrement");
      return 0;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const fullKey = this.getKey(key);
      const exists = await this.client.exists(fullKey);
      return exists === 1;
    } catch (error) {
      this.handleError(error as Error, "exists");
      return false;
    }
  }

  async expire(key: string, ttl: number): Promise<void> {
    try {
      const fullKey = this.getKey(key);
      await this.client.expire(fullKey, ttl);
    } catch (error) {
      this.handleError(error as Error, "expire");
    }
  }

  async ttl(key: string): Promise<number> {
    try {
      const fullKey = this.getKey(key);
      return await this.client.ttl(fullKey);
    } catch (error) {
      this.handleError(error as Error, "ttl");
      return -1;
    }
  }

  async clear(): Promise<void> {
    try {
      if (!this.keyPrefix) throw new Error("Refusing to clear Redis without a key prefix");
      const pattern = `${this.keyPrefix.replace(/[\\*?[\]]/g, "\\$&")}:*`;
      const stream = this.client.scanStream({ match: pattern, count: 100 });
      for await (const keys of stream) {
        if (keys.length) await this.client.del(...keys);
      }
    } catch (error) {
      this.handleError(error as Error, "clear");
    }
  }

  async mget(keys: string[]): Promise<any[]> {
    try {
      const fullKeys = keys.map((key) => this.getKey(key));
      if (!fullKeys.length) return [];
      const values = await this.client.mget(...fullKeys);
      return values.map((value) => (value ? this.safeJsonParse(value) : null));
    } catch (error) {
      this.handleError(error as Error, "mget");
      return [];
    }
  }

  async mset(entries: Array<[string, any]>, ttl?: number): Promise<void> {
    try {
      if (entries.length === 0) return;

      const pipeline = this.client.pipeline();

      // Batch operations for better performance
      for (const [key, value] of entries) {
        const fullKey = this.getKey(key);
        const serialized = JSON.stringify(value);

        if (ttl && ttl > 0) {
          pipeline.setex(fullKey, ttl, serialized);
        } else {
          pipeline.set(fullKey, serialized);
        }
      }

      const results = await pipeline.exec();

      // Check for errors in batch execution
      if (results) {
        for (const [error] of results) {
          if (error) {
            throw error;
          }
        }
      }
    } catch (error) {
      this.handleError(error as Error, "mset");
    }
  }

  /** Releases the connection opened by this adapter on application shutdown. */
  async onModuleDestroy(): Promise<void> {
    this.client.off("error", this.onError);
    if (this.ownsClient) await this.disconnect();
  }

  async disconnect(): Promise<void> {
    if (this.client.status !== "end") await this.client.quit();
  }

  getClient(): Redis {
    return this.client;
  }

  async ping(): Promise<string> {
    return await this.client.ping();
  }

  async scan(pattern: string, count: number = 100): Promise<string[]> {
    const prefix = this.keyPrefix.replace(/[\\*?[\]]/g, "\\$&");
    const fullPattern = prefix ? `${prefix}:${pattern}` : pattern;
    const keys: string[] = [];
    const stream = this.client.scanStream({
      match: fullPattern,
      count,
    });

    return new Promise((resolve, reject) => {
      stream.on("data", (resultKeys) => {
        keys.push(...resultKeys);
      });
      stream.on("end", () => {
        resolve(keys.map((key) => key.slice(this.keyPrefix ? this.keyPrefix.length + 1 : 0)));
      });
      stream.on("error", reject);
    });
  }

  /**
   * Safely parse JSON data to prevent deserialization attacks
   */
  private safeJsonParse(value: string): any {
    try {
      const parsed = JSON.parse(value);

      // Validate the parsed object structure to prevent prototype pollution
      if (this.isValidDataStructure(parsed)) {
        return parsed;
      }

      throw new Error("Invalid or potentially malicious data structure detected");
    } catch (error) {
      throw new Error(`Failed to parse JSON data safely: ${error}`);
    }
  }

  /**
   * Validate data structure to prevent prototype pollution attacks
   */
  private isValidDataStructure(obj: any): boolean {
    if (obj === null || typeof obj !== "object") {
      return true; // Primitive values are safe
    }

    // Check for prototype pollution attempts
    const dangerousKeys = ["__proto__", "constructor", "prototype"];

    for (const key of dangerousKeys) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        return false;
      }
    }

    // Recursively check nested objects
    if (Array.isArray(obj)) {
      return obj.every((item) => this.isValidDataStructure(item));
    }

    // Check object properties
    return Object.values(obj).every((value) => this.isValidDataStructure(value));
  }

  async isConnected(): Promise<boolean> {
    try {
      await this.client.ping();
      return true;
    } catch {
      return false;
    }
  }
}
