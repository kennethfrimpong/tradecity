#!/bin/sh
# Starts (or restarts) the TradeCity room server. TradeCity gets priority on this box:
# up to 3.5 of the 4 cores, cpu-shares 4096 (everything else runs at 0/512/1024, so under
# contention TradeCity wins), 768 MB, three worker processes. Bound to 127.0.0.1 only.
set -e
cd /opt/tradecity-rooms
if [ ! -s room-ops.env ]; then
  (umask 077; printf 'ROOMS_OPS_KEY=%s\n' "$(openssl rand -hex 32)" > room-ops.env)
fi
set -- --env-file room-ops.env
if [ -s voice-pilot.env ]; then
  set -- "$@" --env-file voice-pilot.env
fi
if [ -s room-features.env ]; then
  set -- "$@" --env-file room-features.env
fi
if [ -s room-boutique.env ]; then
  set -- "$@" --env-file room-boutique.env
fi
if [ -s room-region.env ]; then
  set -- "$@" --env-file room-region.env
fi
docker build -q -t tradecity-rooms:1 -f server/Dockerfile . >/dev/null
docker rm -f tradecity-rooms >/dev/null 2>&1 || true
docker run -d --name tradecity-rooms --network tradecity -p 127.0.0.1:2567:2567 -p 127.0.0.1:2568:2568 \
  "$@" --mount type=volume,source=tradecity-room-ops,target=/ops \
  -e WORKERS=3 -e ROOMS_AUDIT_PATH=/ops/moderation.jsonl -e MAZE_SCORES_PATH=/ops/accra-maze.json --init \
  --cpus 3.5 --cpu-shares 4096 --memory 768m --memory-swap 768m --pids-limit 128 \
  --read-only --cap-drop ALL --security-opt no-new-privileges \
  --restart unless-stopped --log-opt max-size=5m --log-opt max-file=2 tradecity-rooms:1
