#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.."
scratch="$(mktemp -d)"
trap 'python3 -c "import shutil, sys; shutil.rmtree(sys.argv[1])" "$scratch"' EXIT

version="${1:-0.1.0-alpha.1}"
pnpm run package:cli "$version"
archive="$PWD/dist/release/hookguard-cli-$version.tgz"
cp "$archive" "$scratch/first.tgz"
pnpm run package:cli "$version"
cmp "$scratch/first.tgz" "$archive"

npm install --prefix "$scratch" --ignore-scripts --no-audit --no-fund "$archive"
cli="$scratch/node_modules/.bin/hookguard"
test "$("$cli" --version)" = "$version"
"$cli" init "$scratch/example"
"$cli" validate --config "$scratch/example/hookguard.yaml"
python3 scripts/phase5/verify_demo.py --cli "$scratch/node_modules/@hookguard/cli/dist/index.js"
pnpm audit
shasum -a 256 "$archive"
