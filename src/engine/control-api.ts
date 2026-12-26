export interface ManagementRoute {
  kind: "policies" | "services" | "environments";
  name: string;
  method: "GET" | "PUT" | "DELETE";
}
export interface ManagementBackend {
  authorize(route: ManagementRoute, authorization: string | null): Promise<boolean>;
  read(route: ManagementRoute): Promise<unknown>;
  write(route: ManagementRoute, document: Record<string, unknown>): Promise<void>;
  remove(route: ManagementRoute): Promise<void>;
}
export function controlApi(backend: ManagementBackend) {
  return async (request: Request) => {
    const match = /^\/v1\/(policies|services|environments)\/([a-zA-Z0-9_-]{1,128})$/.exec(
      new URL(request.url).pathname,
    );
    const empty = (status: number) =>
      new Response(null, { status, headers: { "cache-control": "no-store" } });
    if (!match) return empty(404);
    if (!["GET", "PUT", "DELETE"].includes(request.method)) return empty(405);
    const route = { kind: match[1], name: match[2], method: request.method } as ManagementRoute;
    try {
      if ((await backend.authorize(route, request.headers.get("authorization"))) !== true)
        return empty(403);
      if (route.method === "GET") {
        const data = await backend.read(route);
        return data === undefined
          ? empty(404)
          : Response.json(data, { headers: { "cache-control": "no-store" } });
      }
      if (route.method === "DELETE") await backend.remove(route);
      else {
        if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
          return empty(415);
        const reader = request.body?.getReader();
        if (!reader) return empty(400);
        const decoder = new TextDecoder("utf-8", { fatal: true });
        let raw = "",
          size = 0;
        try {
          while (true) {
            const chunk = await reader.read();
            if (chunk.done) break;
            size += chunk.value.byteLength;
            if (size > 1048576) {
              await reader.cancel();
              return empty(413);
            }
            raw += decoder.decode(chunk.value, { stream: true });
          }
          raw += decoder.decode();
        } catch {
          return empty(400);
        }
        let data;
        try {
          data = JSON.parse(raw);
        } catch {
          return empty(400);
        }
        if (!data || typeof data !== "object" || Array.isArray(data)) return empty(400);
        await backend.write(route, data);
      }
      return empty(204);
    } catch {
      return empty(500);
    }
  };
}
