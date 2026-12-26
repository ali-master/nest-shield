# Cloud native and Kubernetes

Medium priority.

## Kubernetes Operator

Build the library first, then run `docker build -f deploy/Dockerfile -t shield-operator:local .`. The in-cluster operator polls ShieldPolicy objects in its namespace every ten seconds. It validates each document and writes policy.json in shield-NAME with an owner reference. Mount that ConfigMap into the application and reload it on change. Invalid or foreign objects are skipped and logged. Deleting the owner delegates cleanup to Kubernetes garbage collection.
