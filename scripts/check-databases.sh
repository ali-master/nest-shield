#!/usr/bin/env bash
set -eu
root=$(pwd)
dir=$(mktemp -d)
cleanup() {
  test -z "${pg:-}" || docker stop "$pg" >/dev/null
  test -z "${mongo:-}" || docker stop "$mongo" >/dev/null
  rm -rf "$dir"
}
trap cleanup EXIT
npm run build:test
cp scripts/check-databases.mjs "$dir/"
cd "$dir"
npm install --prefix . --ignore-scripts --no-audit --no-fund pg@8.23.1 mongoose@9.13.6 mongodb@8.0.0 sequelize@6.37.8 drizzle-orm@0.45.4
pg=$(docker run --rm -d -e POSTGRES_PASSWORD=temporary -p 127.0.0.1::5432 postgres:16.9-alpine)
mongo=$(docker run --rm -d -p 127.0.0.1::27017 mongo:8)
for i in {1..30}; do
  if docker exec "$pg" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
node check-databases.mjs "$root/.test-dist/src/engine/index.js" "$(docker port "$pg" 5432|cut -d: -f2)" "$(docker port "$mongo" 27017|cut -d: -f2)"
