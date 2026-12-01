#!/usr/bin/env bash
set -euo pipefail

# O repositório é público; o build direto baixa a versão atual da branch main.
TEMP_DIR="/tmp/cesd-deploy"
mkdir -p "$TEMP_DIR"

curl --fail --silent --show-error --location \
  "https://codeload.github.com/gustavosilvabr/missao-s1-v2/tar.gz/refs/heads/main" \
  --output "$TEMP_DIR/source.tar.gz"

tar -xzf "$TEMP_DIR/source.tar.gz" --strip-components=1 -C .
npm install --no-audit --no-fund
