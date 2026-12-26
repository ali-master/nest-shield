import { validatePolicy } from "./policies.js";
import { identity } from "./window.js";
export interface PolicyResource {
  metadata: { name: string; namespace: string; uid: string };
  spec: unknown;
}
interface CurrentMap {
  metadata: { resourceVersion: string; ownerReferences?: { uid: string; controller?: boolean }[] };
  data?: Record<string, string>;
}
export async function reconcileResource(
  resource: PolicyResource,
  client: {
    read: (name: string) => Promise<CurrentMap | undefined>;
    write: (body: unknown, replace: boolean) => Promise<void>;
  },
) {
  const { name, namespace, uid } = resource.metadata;
  identity(uid);
  identity(namespace);
  if (!/^[a-z0-9][a-z0-9.-]{0,243}$/.test(name)) throw new Error("Invalid resource name");
  const target = `shield-${name}`;
  const data = { "policy.json": JSON.stringify(validatePolicy(resource.spec)) };
  const current = await client.read(target);
  if (current) {
    if (!current.metadata.ownerReferences?.some((ref) => ref.uid === uid && ref.controller))
      throw new Error("Foreign ConfigMap");
    if (current.data?.["policy.json"] === data["policy.json"]) return false;
  }
  await client.write(
    {
      apiVersion: "v1",
      kind: "ConfigMap",
      metadata: {
        name: target,
        namespace,
        resourceVersion: current?.metadata.resourceVersion,
        ownerReferences: [
          {
            name,
            uid,
            kind: "ShieldPolicy",
            apiVersion: "shield.usex.dev/v1alpha1",
            controller: true,
          },
        ],
      },
      data,
    },
    !!current,
  );
  return true;
}
