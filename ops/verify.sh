#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node --test --test-concurrency=2 server/*.test.mjs tools/*.test.mjs
(cd commerce && npm run typecheck && npm test)
python3 -B -m unittest discover -s ops -p 'test_*.py'
VITE_PREVIEW_MULTIPLAYER=1 npm run build -- --outDir "${1:-dist}"
