import { Injectable } from "@nestjs/common";
import * as memjs from "memjs";
import { BaseStorageAdapter } from "./base-storage.adapter.js";

export interface MemcachedStorageOptions {
  servers?: string | string[];
  username?: string;
  password?: string;
  expires?: number;
  retries?: number;
  retry_delay?: number;
  failover?: boolean;
  timeout?: number;
  keepAlive?: boolean;
  keyPrefix?: string;
}

@Injectable()
export class MemcachedStorageAdapter extends BaseStorageAdapter {
  private client: memjs.Client;
  private defaultTTL: number;

  constructor(options?: MemcachedStorageOptions) {
    super("MemcachedStorageAdapter", options?.keyPrefix ?? "shield");

    const servers = options?.servers || "localhost:11211";
    const serverString = Array.isArray(servers) ? servers.join(",") : servers;

    this.client = memjs.Client.create(serverString, {
      username: options?.username,
      password: options?.password,
      expires: options?.expires || 0,
      retries: options?.retries || 2,
      retry_delay: options?.retry_delay || 0.2,
      failover: options?.failover ?? true,
      timeout: options?.timeout || 0.5,
      keepAlive: options?.keepAlive ?? true,
    });

    this.defaultTTL = options?.expires || 0;
  }

  /** Adapts memjs atomic commands to the counter library without read-modify-write fallbacks. */
  getRateLimiterClient() {
    return {
      get: (key: string, callback: (error: Error | null, value?: number | false | null) => void) =>
        this.client.get(key, (error, value) =>
          callback(error, value ? Number(value.toString()) : false),
        ),
      set: (
        key: string,
        value: number,
        ttl: number,
        callback: (error: Error | null, success?: boolean | null) => void,
      ) => this.client.set(key, String(value), { expires: ttl }, callback),
      add: (
        key: string,
        value: number,
        ttl: number,
        callback: (error: Error | null, success?: boolean | null) => void,
      ) => this.client.add(key, String(value), { expires: ttl }, callback),
      incr: (
        key: string,
        value: number,
        callback: (error: Error | null, value?: number | false | null) => void,
      ) =>
        this.client.increment(key, value, { expires: 0xffffffff }, (error, success, result) =>
          callback(error, success ? result : false),
        ),
      del: (key: string, callback: (error: Error | null, success?: boolean | null) => void) =>
        this.client.delete(key, callback),
    };
  }

  async get(key: string): Promise<any> {
    try {
      const fullKey = this.getKey(key);
      const result = await new Promise<{ value: Buffer | null }>((resolve, reject) => {
        this.client.get(fullKey, (err, value) => {
          if (err) reject(err);
          else resolve({ value });
        });
      });

      if (!result.value) return null;

      try {
        return JSON.parse(result.value.toString());
      } catch {
        return result.value.toString();
      }
    } catch (error) {
      this.handleError(error as Error, "get");
    }
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const fullKey = this.getKey(key);
      const serialized = JSON.stringify(value);
      const expiration = ttl ?? this.defaultTTL;

      await new Promise<void>((resolve, reject) => {
        this.client.set(fullKey, serialized, { expires: expiration }, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    } catch (error) {
      this.handleError(error as Error, "set");
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const fullKey = this.getKey(key);
      await new Promise<void>((resolve, reject) => {
        this.client.delete(fullKey, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    } catch (error) {
      this.handleError(error as Error, "delete");
    }
  }

  /** Atomically adds to a counter, initializing a missing counter without a read/write race. */
  async increment(key: string, value: number = 1): Promise<number> {
    return await new Promise<number>((resolve, reject) => {
      this.client.increment(
        this.getKey(key),
        value,
        { initial: value, expires: this.defaultTTL },
        (error, success, result) => {
          if (error) reject(error);
          else if (!success) reject(new Error("Memcached increment failed"));
          else resolve(result ?? 0);
        },
      );
    });
  }

  /** Atomically decreases a counter; Memcached floors negative results at zero. */
  async decrement(key: string, value: number = 1): Promise<number> {
    return await new Promise<number>((resolve, reject) => {
      this.client.decrement(
        this.getKey(key),
        value,
        { initial: 0, expires: this.defaultTTL },
        (error, success, result) => {
          if (error) reject(error);
          else if (!success) reject(new Error("Memcached decrement failed"));
          else resolve(result ?? 0);
        },
      );
    });
  }

  async exists(key: string): Promise<boolean> {
    try {
      const value = await this.get(key);
      return value !== null;
    } catch {
      return false;
    }
  }

  async expire(key: string, ttl: number): Promise<void> {
    try {
      const fullKey = this.getKey(key);
      await new Promise<void>((resolve, reject) => {
        this.client.touch(fullKey, ttl, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    } catch {
      const value = await this.get(key);
      if (value !== null) {
        await this.set(key, value, ttl);
      }
    }
  }

  async ttl(_key: string): Promise<number> {
    return -1;
  }

  /** Refuses a server-wide flush because Memcached cannot enumerate this application's keys. */
  async clear(): Promise<void> {
    throw new Error(
      "Memcached cannot safely clear a namespace; delete known keys or let them expire",
    );
  }

  async mget(keys: string[]): Promise<any[]> {
    // Use parallel processing for better performance
    return await Promise.all(keys.map((key) => this.get(key)));
  }

  async mset(entries: Array<[string, any]>, ttl?: number): Promise<void> {
    await Promise.all(entries.map(([key, value]) => this.set(key, value, ttl)));
  }

  /** Closes pooled sockets when Nest disposes the adapter. */
  async onModuleDestroy(): Promise<void> {
    await this.disconnect();
  }

  async disconnect(): Promise<void> {
    await new Promise<void>((resolve) => {
      this.client.close();
      resolve();
    });
  }

  /** Checks the server response instead of treating callback registration as a healthy connection. */
  async isConnected(): Promise<boolean> {
    return new Promise((resolve) => this.client.stats((error) => resolve(!error)));
  }

  async stats(): Promise<Record<string, any>> {
    return new Promise((resolve, reject) => {
      this.client.stats((err, server, stats) => {
        if (err) reject(err);
        else resolve({ [server]: stats });
      });
    });
  }
}
