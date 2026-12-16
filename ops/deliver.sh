#!/usr/bin/env bash
# Manual promotion. CI can never contact the production server.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $# == 2 && "$1" == 'deploy' && "$2" =~ ^[a-zA-Z0-9][a-zA-Z0-9._-]+$ ]] || {
  echo 'Usage: ops/deliver.sh deploy CURRENT_RELEASE_DIRECTORY_NAME' >&2; exit 2;
}
git diff --quiet HEAD -- || { echo 'Commit tracked changes first.' >&2; exit 1; }
rev=$(git rev-parse HEAD)
tag="auto-${rev:0:12}-$(date +%s)"
dest="/opt/tradecity/releases/$tag"
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
mkdir "$stage/source" "$stage/payload"
git archive "$rev" | tar -xf - -C "$stage/source"
(
 cd "$stage/source"
 npm ci
 npm ci --prefix server
 npm ci --prefix commerce
 bash ops/verify.sh "$stage/payload/web"
 python3 -B -c 'from pathlib import Path; import sys; sys.path.insert(0,"ops"); from web import write_manifest; p=Path(sys.argv[1]); write_manifest(p/"web",p/"required.sha")' "$stage/payload"
)
# Only ship the Docker build inputs. Environment files and local uploads stay out.
git archive "$rev" ops/release.py ops/web.py server/Dockerfile server/Dockerfile.dockerignore server/package.json server/package-lock.json 'server/*.mjs' server/city-cover.json 'src/*.js' commerce/Dockerfile commerce/.dockerignore commerce/package.json commerce/package-lock.json commerce/src commerce/migrations commerce/scripts | tar -xf - -C "$stage/payload"
python3 "$stage/source/ops/pack_woo.py" "$stage/payload/commerce/src/tradecity-commerce.zip"
printf '%s\n' "$rev" > "$stage/payload/revision"
echo "Preparing $tag"
ssh onerun "set -eu; umask 077; mkdir '$dest'; cp '/opt/tradecity/releases/$2/required.sha' '$dest/previous.sha'"
COPYFILE_DISABLE=1 tar -C "$stage/payload" -czf - . | ssh onerun "set -eu; cd '$dest'; tar -xzf -"
ssh onerun "cd '$dest' && python3 -B ops/release.py deploy"
printf "Rollback with ssh onerun \"cd %s && python3 -B ops/release.py rollback\"\n" "$dest"
