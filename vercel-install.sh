#!/usr/bin/env bash
set -euo pipefail

# Bootstrap de deploy direto da Vercel enquanto a integração GitHub da conta
# não está conectada. O commit contém o pacote fonte temporário do projeto.
SOURCE_COMMIT="1c5163d1179d315f51646201f9cb7966d81766cb"
SOURCE_OWNER="gustavosilvabr"
SOURCE_REPO="missao-s1-v2"
TEMP_DIR="/tmp/cesd-deploy"
mkdir -p "$TEMP_DIR"
: > "$TEMP_DIR/source.b64"

for part in 00 01 02 03 04 05 06 07 08 09; do
  curl --fail --silent --show-error --location \
    "https://raw.githubusercontent.com/$SOURCE_OWNER/$SOURCE_REPO/$SOURCE_COMMIT/source/part_${part}.b64" \
    >> "$TEMP_DIR/source.b64"
done

base64 --decode "$TEMP_DIR/source.b64" > "$TEMP_DIR/source.tar.xz"
tar -xJf "$TEMP_DIR/source.tar.xz" --strip-components=1 -C .
npm install --no-audit --no-fund
