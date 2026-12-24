#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
mkdir -p worker
node src/build.mjs
echo "Built worker/index.js"
