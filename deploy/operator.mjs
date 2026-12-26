import { readFileSync } from "node:fs";
import { request } from "node:https";
import { setTimeout as delay } from "node:timers/promises";
import { reconcileResource } from "./engine/operator.js";
const read = (name) =>
  readFileSync(`/var/run/secrets/kubernetes.io/serviceaccount/${name}`, "utf8").trim();
const ns = read("namespace");
const maps = `/api/v1/namespaces/${ns}/configmaps`;
function api(path, method = "GET", body) {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        hostname: "kubernetes.default.svc",
        path,
        method,
        ca: read("ca.crt"),
        headers: { authorization: `Bearer ${read("token")}`, "content-type": "application/json" },
        signal: AbortSignal.timeout(10000),
      },
      (res) => {
        let raw = "";
        res.setEncoding("utf8");
        res.on("error", reject);
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", () => {
          if (res.statusCode === 404 && method === "GET") return resolve(undefined);
          if (res.statusCode >= 300) return reject(Error(`API status ${res.statusCode}`));
          try {
            resolve(JSON.parse(raw));
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
}
for (;;) {
  try {
    const list = await api(`/apis/shield.usex.dev/v1alpha1/namespaces/${ns}/shieldpolicies`);
    for (const item of list.items) {
      try {
        await reconcileResource(item, {
          read: (name) => api(`${maps}/${name}`),
          write: (body, replace) =>
            api(replace ? `${maps}/${body.metadata.name}` : maps, replace ? "PUT" : "POST", body),
        });
      } catch {
        console.error("Reconciliation failed", item.metadata.name);
      }
    }
  } catch {
    console.error("Policy list unavailable");
  }
  await delay(10000);
}
