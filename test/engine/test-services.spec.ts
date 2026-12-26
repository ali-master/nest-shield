import { expect, it } from "vite-plus/test";
import { startTestService } from "../../src/index.js";
it("cover test services behavior", async () => {
  let stopped = false;
  class Container {
    withEnvironment() {
      return this;
    }
    withExposedPorts() {
      return this;
    }
    async start() {
      return {
        getHost: () => "local",
        getMappedPort: (p: number) => p,
        stop: async () => {
          stopped = true;
        },
      };
    }
  }
  const pg = await startTestService(Container, "postgres");
  expect(pg.port).toBe(5432);
  expect(pg.password).toBeTruthy();
  await pg.stop();
  expect(stopped).toBe(true);
});
