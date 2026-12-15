#!/usr/bin/env bash
# Rehearse recovery without using production networking, storage or credentials.
set -euo pipefail
umask 077
[[ $# == 1 && "$1" =~ ^[0-9]{8}-[0-9]{6}-[0-9]{6}$ ]] || { echo 'Supply one completed backup timestamp.' >&2; exit 2; }
cd "/opt/tradecity/backups/$1"
sha256sum --strict -c SHA256SUMS
# PGDATA is explicitly inside the disposable in-memory mount. Only this
# container's ID is used in the cleanup handler.
box=$(docker run --rm --detach --network none --memory 768m --cpus 1 --pids-limit 128 \
  --tmpfs /var/lib/postgresql:rw,noexec,nosuid,size=512m \
  --tmpfs /media:rw,noexec,nosuid,size=128m,mode=1777 \
  -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=drill -e PGDATA=/var/lib/postgresql/drill \
  "$(docker inspect --format '{{.Image}}' tradecity-preview-db-1)" -c listen_addresses='')
trap 'docker stop -t 5 "$box" >/dev/null' EXIT
for attempt in {1..30}; do
  if docker exec "$box" sh -c 'test "$(cat /proc/1/comm)" = postgres && pg_isready -U postgres -d drill' >/dev/null; then break; fi
  sleep 1
done
docker exec -i "$box" pg_restore -U postgres --exit-on-error --no-owner --no-acl -d drill < database.dump
docker exec -i --user postgres "$box" tar -xf - -C /media < uploads.tar
docker exec -i "$box" psql -X -U postgres -d drill -v ON_ERROR_STOP=1 -At <<'SQL'
begin read only;
select 'Migrations',count(*) from schema_migrations;
select 'Orders',count(*) from orders;
select 'Visits',count(*) from city_visits;
commit;
SQL
docker exec "$box" sh -ec 'psql -X -U postgres -d drill -v ON_ERROR_STOP=1 -Atc "select id from media" >/tmp/media-ids
while read -r file; do test -s "/media/$file"; done </tmp/media-ids
echo "Verified media files $(wc -l </tmp/media-ids)"'
