import { Server } from "socket.io";
import { io } from "socket.io-client";
import type { Socket } from "socket.io-client";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createServer } from "node:http";
import { it, expect } from "vite-plus/test";
import { WebSocketProtection } from "../../src/index.js";

function connected(socket: Socket) {
  return new Promise<void>((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("connect_error", reject);
  });
}
function denied(socket: Socket) {
  return new Promise<Error>((resolve, reject) => {
    socket.once("connect_error", resolve);
    socket.once("connect", () => reject(new Error("Unexpected connection")));
  });
}
it("bounds concurrent connections and shares packet budgets across reconnects", async () => {
  const http = createServer();
  const server = new Server(http);
  const clients: Socket[] = [];
  const errors: string[] = [];
  const accepted: string[] = [];
  const shield = new WebSocketProtection(
    {
      connections: 1,
      messages: { limit: 3, windowMs: 60000 },
      events: { write: { limit: 1, windowMs: 60000 } },
    },
    (socket) => socket.data.user,
  );
  server.use((s, next) => {
    s.data.user = s.handshake.auth.id;
    next();
  });
  server.use(shield.middleware);
  server.on("connection", (s) => {
    s.on("error", (e) => errors.push(e.message));
    for (const event of ["write", "read"]) s.on(event, () => accepted.push(event));
  });
  http.listen(0, "127.0.0.1");
  await once(http, "listening");
  const open = (id: string) => {
    const c = io(`http://127.0.0.1:${(http.address() as AddressInfo).port}`, {
      auth: { id },
      transports: ["websocket"],
      reconnection: false,
      forceNew: true,
    });
    clients.push(c);
    return c;
  };
  try {
    const first = open("a");
    await connected(first);
    expect((await denied(open("a"))).message).toContain("connections");
    expect((await denied(open(""))).message).toContain("identity");
    first.emit("write");
    first.emit("write");
    first.emit("read");
    await expect.poll(() => errors).toEqual(["Budget exceeded: event"]);
    await expect.poll(() => accepted).toEqual(["write", "read"]);
    const closed = once([...server.sockets.sockets.values()][0], "disconnect");
    first.disconnect();
    await closed;
    const again = open("a");
    await connected(again);
    again.emit("read");
    await expect.poll(() => errors[1]).toContain("messages");
    const second = open("b");
    await connected(second);
    second.emit("write");
    await expect.poll(() => accepted).toEqual(["write", "read", "write"]);
  } finally {
    for (const c of clients) c.close();
    await server.close();
  }
});
