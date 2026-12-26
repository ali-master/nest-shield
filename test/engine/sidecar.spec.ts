import { expect, it } from "vite-plus/test";
import { protectionSidecar } from "../../src/index.js";
it("cover sidecar behavior", async () => {
  const s = protectionSidecar(async (r) =>
    r.url === "/ok" ? { allow: true } : { allow: false, status: 429 },
  );
  await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok));
  try {
    const a = s.address();
    if (!a || typeof a === "string") throw new Error("Missing address");
    const base = `http://127.0.0.1:${a.port}`;
    expect((await fetch(`${base}/ok`)).status).toBe(204);
    expect((await fetch(`${base}/no`)).status).toBe(429);
  } finally {
    s.close();
  }
});
