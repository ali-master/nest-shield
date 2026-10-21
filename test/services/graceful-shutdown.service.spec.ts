import { expect, it, vi as jest } from "vite-plus/test";
import { GracefulShutdownService } from "../../src/services/graceful-shutdown.service.js";
import { OverloadService } from "../../src/services/overload.service.js";
import { ShieldLoggerService } from "../../src/services/shield-logger.service.js";
import { MockMetricsCollector, createMockProtectionContext } from "../../src/test-utils/mocks.js";

it("drains admitted requests and invokes shutdown callbacks only once", async () => {
  const beforeShutdown = jest.fn();
  const onShutdown = jest.fn();
  const config = {
    overload: { enabled: true, maxConcurrentRequests: 1, maxQueueSize: 0 },
    advanced: { gracefulShutdown: { enabled: true, timeout: 200, beforeShutdown, onShutdown } },
  };
  const overload = new OverloadService(config, new MockMetricsCollector());
  const service = new GracefulShutdownService(config, new ShieldLoggerService(), overload);
  await overload.acquire(createMockProtectionContext());
  const shutdown = service.beforeApplicationShutdown();
  expect(service.isShutdownInProgress()).toBe(true);
  expect(onShutdown).not.toHaveBeenCalled();
  overload.release();
  await shutdown;
  await service.onApplicationShutdown();
  expect(beforeShutdown).toHaveBeenCalledTimes(1);
  expect(onShutdown).toHaveBeenCalledTimes(1);
  expect(service.getShutdownStatus().activeRequests).toBe(0);
  overload.onModuleDestroy();
});

it("honors the drain deadline without terminating the host process", async () => {
  const config = {
    overload: { enabled: true },
    advanced: { gracefulShutdown: { enabled: true, timeout: 40 } },
  };
  const overload = new OverloadService(config, new MockMetricsCollector());
  const service = new GracefulShutdownService(config, new ShieldLoggerService(), overload);
  await overload.acquire(createMockProtectionContext());
  const start = performance.now();
  await service.beforeApplicationShutdown();
  expect(performance.now() - start).toBeLessThan(300);
  expect(service.getShutdownStatus().activeRequests).toBe(1);
  overload.release();
  overload.onModuleDestroy();
});
