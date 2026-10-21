import { Module, Logger } from "@nestjs/common";
import type { DynamicModule, Provider } from "@nestjs/common";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ScheduleModule, SchedulerRegistry } from "@nestjs/schedule";
import { MonitoringService } from "../services/monitoring.service.js";
import { ConfigurationService } from "../services/configuration.service.js";
import { MonitoringController } from "../controllers/monitoring.controller.js";
import { ConfigurationController } from "../controllers/configuration.controller.js";
import { MonitoringGateway } from "../gateways/monitoring.gateway.js";
import { DI_TOKENS, STORAGE_ADAPTER } from "../core/di-tokens.js";

/**
 * Optional Monitoring Module that loads monitoring features on demand
 * Registers monitoring features only when explicitly imported alongside ShieldModule.
 */
@Module({})
export class OptionalMonitoringModule {
  private static readonly logger = new Logger("OptionalMonitoringModule");

  /**
   * Synchronous module registration with feature detection
   */
  static forRoot(
    options: {
      enableWebSocket?: boolean;
      enableScheduler?: boolean;
      enableSwagger?: boolean;
    } = {},
  ): DynamicModule {
    const { enableWebSocket = true, enableScheduler = true, enableSwagger = true } = options;

    return {
      module: OptionalMonitoringModule,
      imports: this.getConditionalImports({ enableWebSocket, enableScheduler }),
      controllers: this.getConditionalControllers({ enableSwagger }),
      providers: this.getConditionalProviders({ enableWebSocket, enableScheduler }),
      exports: this.getConditionalExports({ enableWebSocket }),
    };
  }

  /**
   * Asynchronous module registration with dynamic loading
   */
  static forRootAsync(
    options: {
      imports?: any[];
      useFactory?: (...args: any[]) => any | Promise<any>;
      inject?: any[];
      enableWebSocket?: boolean;
      enableScheduler?: boolean;
      enableSwagger?: boolean;
    } = {},
  ): DynamicModule {
    const {
      imports: userImports = [],
      useFactory,
      inject = [],
      enableWebSocket = true,
      enableScheduler = true,
      enableSwagger = true,
    } = options;

    return {
      module: OptionalMonitoringModule,
      imports: [
        ...this.getConditionalImports({ enableWebSocket, enableScheduler }),
        ...userImports,
      ],
      controllers: this.getConditionalControllers({ enableSwagger }),
      providers: [
        ...this.getConditionalProviders({ enableWebSocket, enableScheduler }),
        ...(useFactory
          ? [
              {
                provide: "MONITORING_CONFIG",
                useFactory,
                inject,
              },
            ]
          : []),
      ],
      exports: this.getConditionalExports({ enableWebSocket }),
    };
  }

  /**
   * Load monitoring module lazily when needed
   */
  static async loadLazy(
    options: {
      enableWebSocket?: boolean;
      enableScheduler?: boolean;
      enableSwagger?: boolean;
    } = {},
  ): Promise<DynamicModule> {
    this.logger.log("Loading monitoring module lazily...");

    // Check for optional dependencies
    const capabilities = await this.detectCapabilities();

    const finalOptions = {
      enableWebSocket: (options.enableWebSocket ?? true) && capabilities.hasWebSocket,
      enableScheduler: (options.enableScheduler ?? true) && capabilities.hasScheduler,
      enableSwagger: (options.enableSwagger ?? true) && capabilities.hasSwagger,
    };

    this.logger.log(`Monitoring capabilities detected: ${JSON.stringify(capabilities)}`);
    this.logger.log(`Enabling features: ${JSON.stringify(finalOptions)}`);

    return this.forRoot(finalOptions);
  }

  /** Supplies event delivery independently of whether scheduled sampling is enabled. */
  private static getConditionalImports(options: {
    enableWebSocket: boolean;
    enableScheduler: boolean;
  }): DynamicModule[] {
    return [
      EventEmitterModule.forRoot(),
      ...(options.enableScheduler ? [ScheduleModule.forRoot()] : []),
    ];
  }

  /** Returns complete controller metadata before Nest begins module registration. */
  private static getConditionalControllers(_options: { enableSwagger: boolean }) {
    return [MonitoringController, ConfigurationController];
  }

  /** Reuses Shield's live storage and metrics rather than constructing another protection state. */
  private static getConditionalProviders(options: {
    enableWebSocket: boolean;
    enableScheduler: boolean;
  }): Provider[] {
    return [
      MonitoringService,
      ConfigurationService,
      { provide: STORAGE_ADAPTER, useExisting: DI_TOKENS.SHIELD_STORAGE },
      ...(!options.enableScheduler ? [SchedulerRegistry] : []),
      ...(options.enableWebSocket ? [MonitoringGateway] : []),
    ];
  }

  /** Exports only providers that were actually registered. */
  private static getConditionalExports(options: { enableWebSocket: boolean }) {
    return [
      MonitoringService,
      ConfigurationService,
      ...(options.enableWebSocket ? [MonitoringGateway] : []),
    ];
  }

  /**
   * Detect available optional dependencies
   */
  private static async detectCapabilities(): Promise<{
    hasWebSocket: boolean;
    hasScheduler: boolean;
    hasSwagger: boolean;
  }> {
    const capabilities = {
      hasWebSocket: false,
      hasScheduler: false,
      hasSwagger: false,
    };

    // Check for WebSocket dependencies
    try {
      await import("@nestjs/websockets");
      await import("socket.io");
      capabilities.hasWebSocket = true;
    } catch {
      // WebSocket not available
    }

    // Check for Scheduler dependencies
    try {
      await import("@nestjs/event-emitter");
      await import("@nestjs/schedule");
      capabilities.hasScheduler = true;
    } catch {
      // Scheduler not available
    }

    // Check for Swagger dependencies
    try {
      await import("@nestjs/swagger");
      capabilities.hasSwagger = true;
    } catch {
      // Swagger not available
    }

    return capabilities;
  }

  /**
   * Get information about available monitoring features
   */
  static async getFeatureInfo(): Promise<{
    available: string[];
    missing: string[];
    recommendations: string[];
  }> {
    const capabilities = await this.detectCapabilities();
    const available: string[] = [];
    const missing: string[] = [];
    const recommendations: string[] = [];

    if (capabilities.hasWebSocket) {
      available.push("Real-time WebSocket communication");
    } else {
      missing.push("WebSocket support");
      recommendations.push("Install @nestjs/websockets and socket.io for real-time features");
    }

    if (capabilities.hasScheduler) {
      available.push("Scheduled monitoring tasks");
    } else {
      missing.push("Scheduler support");
      recommendations.push(
        "Install @nestjs/event-emitter and @nestjs/schedule for automated monitoring",
      );
    }

    if (capabilities.hasSwagger) {
      available.push("API documentation");
    } else {
      missing.push("API documentation");
      recommendations.push("Install @nestjs/swagger for automatic API documentation");
    }

    return { available, missing, recommendations };
  }
}
