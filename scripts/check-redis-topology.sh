set -eu
npm run build
box=$(docker run --network none --rm -d redis:7.4-alpine redis-server --save '' --repl-diskless-sync-delay 0)
trap 'docker stop "$box" >/dev/null' EXIT
docker exec -i "$box" sh <<'SH'
set -eu
redis-server --port 6380 --replicaof 127.0.0.1 6379 --daemonize yes --save ''
printf 'port 26379\nsentinel monitor shield 127.0.0.1 6379 1\nsentinel down-after-milliseconds shield 1500\n' >/tmp/sentinel.conf
redis-server /tmp/sentinel.conf --sentinel --daemonize yes
for p in 7000 7001 7002 7003 7004 7005; do
 redis-server --port "$p" --cluster-enabled yes --cluster-config-file "/tmp/$p.conf" --cluster-announce-ip 127.0.0.1 --cluster-node-timeout 2000 --daemonize yes --repl-diskless-sync-delay 0 --save ''
done
sleep 1
redis-cli --cluster create 127.0.0.1:7000 127.0.0.1:7001 127.0.0.1:7002 127.0.0.1:7003 127.0.0.1:7004 127.0.0.1:7005 --cluster-replicas 1 --cluster-yes
sleep 5
SH
docker run --rm --network "container:$box" -v "$PWD/node_modules:/work/node_modules:ro" -v "$PWD/dist:/work/dist:ro" -v "$PWD/scripts:/work/scripts:ro" -w /work oven/bun:1.5.0-alpine bun scripts/check-redis-topology.mjs
