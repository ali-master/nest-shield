import type { Type, Provider, DynamicModule } from "@nestjs/common";
import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import type { IShieldConfig } from "../interfaces/index.js";
import { DEFAULT_CONFIG } from "../core/constants.js";
import { DI_TOKENS } from "../core/di-tokens.js";
import { providerFactory, createConfigProvider } from "../core/providers.factory.js";
import { MetricsModule } from "../metrics/index.js";
import {
  CircuitBreakerService,
  RateLimitService,
  ThrottleService,
  OverloadService,
  MetricsService,
  GracefulShutdownService,
  DistributedSyncService,
  PriorityManagerService,
  AnomalyDetectionService,
  ShieldLoggerService,
  ShieldAuditService,
} from "../services/index.js";

export interface ShieldModuleOptions extends IShieldConfig {}

export interface ShieldModuleAsyncOptions {
  imports?: (Type | DynamicModule)[];
  useFactory?: (...args: unknown[]) => Promise<ShieldModuleOptions> | ShieldModuleOptions;
  inject?: (string | symbol | Type)[];
  useClass?: Type<ShieldOptionsFactory>;
  useExisting?: Type<ShieldOptionsFactory>;
}

export interface ShieldOptionsFactory {
  createShieldOptions: () => Promise<ShieldModuleOptions> | ShieldModuleOptions;
}

@Module({})
export class ShieldModule {
  /** Registers one shared protection configuration and its request lifecycle providers. */
  static forRoot(options: ShieldModuleOptions = {}): DynamicModule {
    const mergedOptions = this.mergeWithDefaults(options);

    return {
      global: true,
      module: ShieldModule,
      imports: [MetricsModule.forRoot(mergedOptions.metrics || DEFAULT_CONFIG.metrics)],
      providers: [
        createConfigProvider(DI_TOKENS.SHIELD_MODULE_OPTIONS, mergedOptions),
        ...providerFactory.createCoreProviders(),
        // Explicitly register the guard as a global guard
        {
          provide: APP_GUARD,
          useExisting: DI_TOKENS.SHIELD_GUARD,
        },
      ],
      exports: [
        CircuitBreakerService,
        RateLimitService,
        ThrottleService,
        OverloadService,
        MetricsService,
        GracefulShutdownService,
        DistributedSyncService,
        PriorityManagerService,
        AnomalyDetectionService,
        ShieldLoggerService,
        ShieldAuditService,
        DI_TOKENS.SHIELD_AUDIT_SERVICE,
        DI_TOKENS.SHIELD_STORAGE,
        DI_TOKENS.SHIELD_LOGGER_SERVICE,
        DI_TOKENS.SHIELD_MODULE_OPTIONS,
        DI_TOKENS.CIRCUIT_BREAKER_SERVICE,
        DI_TOKENS.RATE_LIMIT_SERVICE,
        DI_TOKENS.THROTTLE_SERVICE,
        DI_TOKENS.OVERLOAD_SERVICE,
        DI_TOKENS.METRICS_SERVICE,
        DI_TOKENS.GRACEFUL_SHUTDOWN_SERVICE,
        DI_TOKENS.DISTRIBUTED_SYNC_SERVICE,
        DI_TOKENS.PRIORITY_MANAGER_SERVICE,
        DI_TOKENS.ANOMALY_DETECTION_SERVICE,
      ],
    };
  }

  /** Resolves configuration once, including dependencies supplied by imported modules. */
  static forRootAsync(options: ShieldModuleAsyncOptions): DynamicModule {
    return {
      global: true,
      module: ShieldModule,
      imports: [
        MetricsModule.forRootAsync({
          useFactory: (config: IShieldConfig) => config.metrics || DEFAULT_CONFIG.metrics,
          inject: [DI_TOKENS.SHIELD_MODULE_OPTIONS],
        }),
        ...(options.imports || []),
      ],
      providers: [
        ...this.createAsyncProviders(options),
        ...providerFactory.createCoreProviders(),
        // Explicitly register the guard as a global guard
        {
          provide: APP_GUARD,
          useExisting: DI_TOKENS.SHIELD_GUARD,
        },
      ],
      exports: [
        CircuitBreakerService,
        RateLimitService,
        ThrottleService,
        OverloadService,
        MetricsService,
        GracefulShutdownService,
        DistributedSyncService,
        PriorityManagerService,
        AnomalyDetectionService,
        ShieldLoggerService,
        ShieldAuditService,
        DI_TOKENS.SHIELD_AUDIT_SERVICE,
        DI_TOKENS.SHIELD_STORAGE,
        DI_TOKENS.SHIELD_LOGGER_SERVICE,
        DI_TOKENS.SHIELD_MODULE_OPTIONS,
        DI_TOKENS.CIRCUIT_BREAKER_SERVICE,
        DI_TOKENS.RATE_LIMIT_SERVICE,
        DI_TOKENS.THROTTLE_SERVICE,
        DI_TOKENS.OVERLOAD_SERVICE,
        DI_TOKENS.METRICS_SERVICE,
        DI_TOKENS.GRACEFUL_SHUTDOWN_SERVICE,
        DI_TOKENS.DISTRIBUTED_SYNC_SERVICE,
        DI_TOKENS.PRIORITY_MANAGER_SERVICE,
        DI_TOKENS.ANOMALY_DETECTION_SERVICE,
      ],
    };
  }

  private static createAsyncProviders(options: ShieldModuleAsyncOptions): Provider[] {
    if (options.useFactory) {
      return [
        {
          provide: DI_TOKENS.SHIELD_MODULE_OPTIONS,
          useFactory: async (...args: unknown[]) => {
            const config = await options.useFactory!(...args);
            return this.mergeWithDefaults(config);
          },
          inject: options.inject || [],
        },
      ];
    }

    const useClass = options.useClass || options.useExisting;
    if (!useClass) {
      throw new Error("Invalid ShieldModule async options");
    }

    return [
      {
        provide: DI_TOKENS.SHIELD_MODULE_OPTIONS,
        useFactory: async (optionsFactory: ShieldOptionsFactory) => {
          const config = await optionsFactory.createShieldOptions();
          return this.mergeWithDefaults(config);
        },
        inject: [useClass],
      },
      ...(options.useClass ? [{ provide: options.useClass, useClass: options.useClass }] : []),
    ];
  }

  private static mergeWithDefaults(options: ShieldModuleOptions): IShieldConfig {
    const config: IShieldConfig = {
      global: { ...DEFAULT_CONFIG.global, ...options.global },
      storage: { ...DEFAULT_CONFIG.storage, ...options.storage },
      circuitBreaker: { ...DEFAULT_CONFIG.circuitBreaker, ...options.circuitBreaker },
      rateLimit: { ...DEFAULT_CONFIG.rateLimit, ...options.rateLimit },
      throttle: { ...DEFAULT_CONFIG.throttle, ...options.throttle },
      overload: { ...DEFAULT_CONFIG.overload, ...options.overload },
      metrics: { ...DEFAULT_CONFIG.metrics, ...options.metrics },
      adapters: { ...DEFAULT_CONFIG.adapters, ...options.adapters },
      advanced: {
        gracefulShutdown: {
          ...DEFAULT_CONFIG.advanced.gracefulShutdown,
          ...options.advanced?.gracefulShutdown,
        },
        requestPriority: {
          ...DEFAULT_CONFIG.advanced.requestPriority,
          ...options.advanced?.requestPriority,
        },
        adaptiveProtection: {
          ...DEFAULT_CONFIG.advanced.adaptiveProtection,
          ...options.advanced?.adaptiveProtection,
        },
        distributedSync: {
          ...DEFAULT_CONFIG.advanced.distributedSync,
          ...options.advanced?.distributedSync,
        },
      },
    };
    for (const [name, value, minimum] of [
      ["rateLimit.points", config.rateLimit!.points, 0],
      ["rateLimit.duration", config.rateLimit!.duration, 0.001],
      ["throttle.limit", config.throttle!.limit, 0],
      ["throttle.ttl", config.throttle!.ttl, 0.001],
      ["overload.maxConcurrentRequests", config.overload!.maxConcurrentRequests, 0],
      ["overload.maxQueueSize", config.overload!.maxQueueSize, 0],
      ["overload.queueTimeout", config.overload!.queueTimeout, 1],
      ["advanced.gracefulShutdown.timeout", config.advanced!.gracefulShutdown!.timeout, 1],
    ] as const) {
      if (!Number.isFinite(value) || value! < minimum)
        throw new Error(`Invalid Shield configuration: ${name}`);
    }
    return config;
  }

  /**
   * Creates a storage provider for external use
   * @deprecated Use providerFactory.createStorageProvider() instead
   */
  static getStorageProvider(_options: IShieldConfig): Provider {
    return providerFactory.createStorageProvider();
  }
}
