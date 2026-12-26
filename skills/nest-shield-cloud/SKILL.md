---
name: nest-shield-cloud
description: "Integrate NestShield with Kubernetes ShieldPolicy resources, Helm, HPA, KEDA, Envoy, Istio, Gateway API, Terraform or OpenFeature. Use for platform rollout boundaries, proxy decisions and autoscaler behavior."
---

# NestShield Cloud and Mesh

## Trace a policy to the workload

Read the deployed API group, schema, namespace, selector, controller version and workload. Identify the actor that reconciles or evaluates each object. Compare the installed package's exports with the target cluster before using a generated resource.

Start with [Reconciliation and network boundaries](references/cloud.md). Review rendered manifests and permissions. If a live deployment is in scope, use the authorized context and namespace and confirm rollback before mutation. Manifest generation alone only proves the object was constructed.

For a policy, verify reconciliation, application reload and a changed request decision. For scaling, verify the metrics adapter, label mapping and scaling response. For mesh authorization exercise allow, explicit denial and provider outage. Report which checks used local fixtures.

## Check the contract

```ts
import assert from "node:assert/strict"
import { shieldResource } from "@usex/nest-shield/standalone"

const resource = shieldResource("orders", {
  rules: [{ id: "read", by: ["tenant"], limit: 50, period: 60000 }]
})
assert.equal(resource.apiVersion, "shield.usex.dev/v1alpha1")
assert.equal(resource.spec.rules[0]!.id, "read")
```

[Evaluation scenarios](evals/evals.json) cover selection and failure paths.
