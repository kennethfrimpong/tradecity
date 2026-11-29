#!/bin/sh
# Starts (or restarts) the TradeCity room server. TradeCity gets priority on this box:
# up to 3.5 of the 4 cores, cpu-shares 4096 (everything else runs at 0/512/1024, so under
# contention TradeCity wins), 768 MB, three worker processes. Bound to 127.0.0.1 only.
set -e
cd /opt/tradecity-rooms
docker build -q -t tradecity-rooms:1 . >/dev/null
docker rm -f tradecity-rooms >/dev/null 2>&1 || true
docker run -d --name tradecity-rooms --network tradecity -p 127.0.0.1:2567:2567 \
  -e WORKERS=3 --init \
  --cpus 3.5 --cpu-shares 4096 --memory 768m --memory-swap 768m --pids-limit 128 \
  --read-only --cap-drop ALL --security-opt no-new-privileges \
  --restart unless-stopped --log-opt max-size=5m --log-opt max-file=2 tradecity-rooms:1
