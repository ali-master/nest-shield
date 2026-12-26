#!/usr/bin/env bash
set -eu
npm run build:test
dir=$(mktemp -d)
net="shield-brokers-$$"
docker network create --internal "$net" >/dev/null
cleanup() {
  for service in client nats rabbit kafka; do
    docker stop --time 2 "$net-$service" >/dev/null 2>&1 || true
  done
  docker network rm "$net" >/dev/null
  rm -rf "$dir"
}
trap cleanup EXIT
cp scripts/check-brokers.mjs "$dir/"
cp .test-dist/src/engine/{kafka-lag,prefetch,jetstream,concurrency,producer,bucket,window,algorithm}.js "$dir/"
cd "$dir"
printf '%s' '{"type":"module","private":true}' >package.json
npm install --prefix . --ignore-scripts --no-fund --no-audit amqplib@2.4.5 kafkajs@2.2.4 nats@2.29.3
start() {
  local name=$1
  shift
  docker run --rm -d --name "$net-$name" --network "$net" --network-alias "$name" "$@" >/dev/null
}
start nats nats:2.11-alpine -js
start rabbit -e RABBITMQ_DEFAULT_USER=lab -e RABBITMQ_DEFAULT_PASS=lab rabbitmq:4-alpine
start kafka --hostname kafka \
  -e KAFKA_NODE_ID=1 -e KAFKA_PROCESS_ROLES=broker,controller \
  -e KAFKA_LISTENERS=PLAINTEXT://:9092,CONTROLLER://:9093 \
  -e KAFKA_ADVERTISED_LISTENERS=PLAINTEXT://kafka:9092 \
  -e KAFKA_CONTROLLER_LISTENER_NAMES=CONTROLLER \
  -e KAFKA_CONTROLLER_QUORUM_VOTERS=1@kafka:9093 \
  -e KAFKA_LISTENER_SECURITY_PROTOCOL_MAP=CONTROLLER:PLAINTEXT,PLAINTEXT:PLAINTEXT \
  -e KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR=1 -e KAFKA_GROUP_INITIAL_REBALANCE_DELAY_MS=0 \
  apache/kafka:4.1.1
docker run --rm --name "$net-client" --network "$net" -v "$dir:/lab:ro" -w /lab node:24-alpine node check-brokers.mjs
