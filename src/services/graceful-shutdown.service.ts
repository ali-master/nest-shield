import type { BeforeApplicationShutdown, OnApplicationShutdown } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import {
  InjectShieldLogger,
  InjectShieldConfig,
  InjectOverload,
} from "../core/injection.decorators.js";
import type { IGracefulShutdownConfig } from "../interfaces/index.js";
import type { ShieldLoggerService } from "./shield-logger.service.js";
import type { OverloadService } from "./overload.service.js";

/** Drains admitted work through Nest's lifecycle without changing process-wide signal handlers. */
@Injectable()
export class GracefulShutdownService implements BeforeApplicationShutdown, OnApplicationShutdown {
  private readonly config: IGracefulShutdownConfig;
  private shuttingDown = false;
  private shutdownPromise?: Promise<void>;

  constructor(
    @InjectShieldConfig() options: any,
    @InjectShieldLogger() private readonly logger: ShieldLoggerService,
    @InjectOverload() private readonly overload: OverloadService,
  ) {
    this.config = options.advanced?.gracefulShutdown || { enabled: false, timeout: 30000 };
  }

  /** Stops admission before Nest closes its HTTP server, allowing active requests to drain. */
  async beforeApplicationShutdown(): Promise<void> {
    if (!this.config.enabled) return;
    this.shuttingDown = true;
    this.shutdownPromise ||= this.drain();
    await this.shutdownPromise;
  }

  /** Preserves the public shutdown hook for applications that invoke it directly. */
  async onApplicationShutdown(): Promise<void> {
    await this.beforeApplicationShutdown();
  }

  /** Runs application callbacks within the configured shutdown budget without exiting the host. */
  private async drain(): Promise<void> {
    const deadline = Date.now() + this.config.timeout;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        (async () => {
          await this.config.beforeShutdown?.();
          while (this.overload.getStatus().currentRequests > 0 && Date.now() < deadline) {
            await new Promise((resolve) => setTimeout(resolve, 25));
          }
          await this.config.onShutdown?.();
        })(),
        new Promise<void>((resolve) => {
          timer = setTimeout(() => {
            this.logger.shutdownWarn("Shutdown drain deadline reached");
            resolve();
          }, this.config.timeout);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /** Lets admission reject new work while shutdown is draining existing requests. */
  isShutdownInProgress(): boolean {
    return this.shuttingDown;
  }

  /** Reports actual admission counters for the application's shutdown health check. */
  getShutdownStatus(): { isShuttingDown: boolean; activeRequests: number; queueLength: number } {
    const status = this.overload.getStatus();
    return {
      isShuttingDown: this.shuttingDown,
      activeRequests: status.currentRequests,
      queueLength: status.queueLength,
    };
  }
}
