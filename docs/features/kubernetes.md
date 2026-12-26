# Cloud native and Kubernetes

Medium priority.

## Kubernetes Operator

Build the library first, then run `docker build -f deploy/Dockerfile -t shield-operator:local .`. The in-cluster operator polls ShieldPolicy objects in its namespace every ten seconds. It validates each document and writes policy.json in shield-NAME with an owner reference. Mount that ConfigMap into the application and reload it on change. Invalid or foreign objects are skipped and logged. Deleting the owner delegates cleanup to Kubernetes garbage collection.

## Custom Resource Definitions

Apply `deploy/chart/crds/policies.yaml` once with cluster-level permission. Apply `deploy/example.yaml` in the operator namespace. Generate manifests with `shieldResource("orders", policy)`. Admission validates the structural schema and the controller checks rule conflicts. Review CRD changes separately on chart upgrades.

## HPA Metrics Integration

Serve `scalingMetrics(active, capacity, backlog)` as Prometheus text from application pods. Configure the metrics adapter to map shield_saturation to the corresponding pod and namespace in custom.metrics.k8s.io. Apply the manifest returned by `shieldHpa("orders", 2, 10, 75)` for a 0.75 average utilization target. Use consistent pod capacities.

## KEDA Integration

With KEDA installed, apply `shieldScaledObject("orders", "shop", "https://prom.example", 50, 20)`. Set job and namespace scrape labels to the deployment name and namespace. Report local backlog once per partition to avoid double counting. Sum backlog targets 50 per replica and average saturation targets 0.8. Use one autoscaler per workload.

## Helm Chart

Build and push the operator image to your private registry or load it into a local cluster. Run `helm upgrade --install shield deploy/chart -n shop --create-namespace --set image=registry.example/shield:1`. The chart creates a namespaced account, role, binding and deployment. Use a dedicated namespace since the role can write ConfigMaps there. Check rollout and inspect shield-orders after applying the sample. Helm uninstall keeps the CRD.
