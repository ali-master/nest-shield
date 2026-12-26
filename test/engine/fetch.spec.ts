import { it, expect } from "vite-plus/test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { once } from "node:events";
import { ConcurrencyLimit, WindowBudget, protectedFetch } from "../../src/index.js";
it("limits calls before dispatch, forwards request signals and aborts stalled connections", async () => {
  let calls = 0;
  const server = createServer((req, res) => {
    calls++;
    if (req.url === "/ok") res.end("ok");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const pool = new ConcurrencyLimit(1);
  const base = { pool, key: "catalog", timeoutMs: 2000 };
  try {
    const get = protectedFetch({
      ...base,
      budget: new WindowBudget({ windowMs: 60000, limit: 1 }, "calls"),
    });
    expect(await (await get(`${url}/ok`)).text()).toBe("ok");
    await expect(get(url)).rejects.toThrow("calls");
    expect(calls).toBe(1);
    const ctrl = new AbortController();
    ctrl.abort(new Error("stop"));
    await expect(get(new Request(url, { signal: ctrl.signal }))).rejects.toThrow("stop");
    await expect(protectedFetch({ ...base, timeoutMs: 30 })(url)).rejects.toMatchObject({
      name: "TimeoutError",
    });
    await expect.poll(() => pool.running).toBe(0);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
