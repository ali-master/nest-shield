import { Module } from "@nestjs/common";
import type { DynamicModule } from "@nestjs/common";
import { OptionalMonitoringModule } from "./optional-monitoring.module.js";

/** Enables monitoring with the same shared providers as the configurable monitoring module. */
@Module({})
export class MonitoringModule {
  /** Registers HTTP, scheduling and WebSocket monitoring alongside ShieldModule. */
  static forRoot(): DynamicModule {
    return { ...OptionalMonitoringModule.forRoot(), module: MonitoringModule };
  }

  /** Resolves monitoring options through the existing async configuration contract. */
  static forRootAsync(
    options: Parameters<typeof OptionalMonitoringModule.forRootAsync>[0],
  ): DynamicModule {
    return { ...OptionalMonitoringModule.forRootAsync(options), module: MonitoringModule };
  }
}
