import { it, expect } from "vite-plus/test";
import { HttpService } from "@nestjs/axios";
import { firstValueFrom } from "rxjs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { once } from "node:events";
import { shieldHttp, ConcurrencyLimit, WindowBudget } from "../../src/index.js";
it("guards cold HttpService observables on each subscription and releases on timeout", async () => {
  const server = createServer((req, res) => {
    if (req.url === "/ok") res.end("ok");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const client = new HttpService();
  const pool = new ConcurrencyLimit(1);
  const shared = { pool, key: "inventory", timeoutMs: 2000 };
  try {
    const source = client
      .get<string>(`${url}/ok`, { proxy: false })
      .pipe(
        shieldHttp({ ...shared, budget: new WindowBudget({ limit: 1, windowMs: 60000 }, "calls") }),
      );
    expect(pool.running).toBe(0);
    expect((await firstValueFrom(source)).data).toBe("ok");
    await expect(firstValueFrom(source)).rejects.toThrow("calls");
    await expect(
      firstValueFrom(
        client.get(url, { proxy: false }).pipe(shieldHttp({ ...shared, timeoutMs: 30 })),
      ),
    ).rejects.toThrow(/timeout/i);
    expect(pool.running).toBe(0);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
