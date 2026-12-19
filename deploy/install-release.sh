#!/usr/bin/env bash
set -euo pipefail
umask 077
release="$(cd "$(dirname "$0")/.." && pwd)"
base="$(cd "$release/../.." && pwd)"
case "$release" in "$HOME"/nodejs-book/releases/*) ;; *) echo 'Expected a release under ~/nodejs-book/releases' >&2; exit 1;; esac
command -v docker >/dev/null
docker info >/dev/null
mkdir -p "$base/shared" "$base/data/postgres" "$base/data/redis" "$base/data/kafka"
# Apache Kafka runs as uid 1000. Change ownership only for this project's new empty Kafka directory.
docker run --rm -v "$base/data/kafka:/data" alpine:3.22 sh -c 'if [ -z "$(ls -A /data)" ]; then chown 1000:1000 /data; fi'
cd "$release"
ln -sfn "$base/shared/root.env" .env
for service in account auth transaction; do ln -sfn "$base/shared/$service.env" "$service/.env"; done
docker run --rm --user "$(id -u):$(id -g)" -v "$base:$base" -w "$release" node:24-bookworm-slim node deploy/init-server-env.cjs
export BOOK_DATA_DIR="$base/data"
docker compose --env-file .env -f deploy/compose.server.yaml config --quiet
docker compose --env-file .env -f deploy/compose.server.yaml up --build -d
for n in $(seq 1 120); do if curl --fail --silent http://127.0.0.1:8080/health >/dev/null; then
 for service in account auth transaction; do curl --fail --silent "http://127.0.0.1:8080/api/$service/health" >/dev/null; done
 ln -sfn "$release" "$base/current"
 echo 'Deployment is ready on server loopback port 8080.'; exit 0
 fi; sleep 3; done
echo 'Deployment readiness timeout' >&2
docker compose --env-file .env -f deploy/compose.server.yaml ps
exit 1
