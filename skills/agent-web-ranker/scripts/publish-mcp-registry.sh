#!/usr/bin/env bash
# macOS OpenSSL 3/4-safe helper for registering a Streamable-HTTP MCP server
# in the Official Model Context Protocol Registry via HTTP domain proof
# (https://<domain>/.well-known/mcp-registry-auth, zero DNS edits required).
#
# Usage:
#   Step 1 (generate keypair outside git & print proof line):
#     ./publish-mcp-registry.sh init <domain> <key_dir>
#   Step 2 (after deploying /.well-known/mcp-registry-auth, validate & publish):
#     ./publish-mcp-registry.sh publish <domain> <key_dir> <server.json>
set -euo pipefail

CMD="${1:-}"
DOMAIN="${2:-}"
KEY_DIR="${3:-}"
SERVER_JSON="${4:-}"

if [ -z "$CMD" ] || [ -z "$DOMAIN" ] || [ -z "$KEY_DIR" ]; then
  echo "Usage:"
  echo "  $0 init <domain> <key_dir>"
  echo "  $0 publish <domain> <key_dir> <server.json>"
  exit 2
fi

if ! command -v mcp-publisher >/dev/null 2>&1; then
  echo "mcp-publisher not found. Install with: brew install mcp-publisher"
  exit 1
fi

case "$CMD" in
  init)
    mkdir -p "$KEY_DIR"
    umask 077
    if [ ! -f "$KEY_DIR/key.pem" ]; then
      openssl genpkey -algorithm Ed25519 -out "$KEY_DIR/key.pem"
      chmod 600 "$KEY_DIR/key.pem"
    fi
    # DER-based extraction works identically on OpenSSL 3.x and 4.x (unlike grep -A3 text parsing)
    openssl pkey -in "$KEY_DIR/key.pem" -outform DER | tail -c 32 | xxd -p -c 64 > "$KEY_DIR/key.hex"
    chmod 600 "$KEY_DIR/key.hex"
    PUB_B64="$(openssl pkey -in "$KEY_DIR/key.pem" -pubout -outform DER | tail -c 32 | base64)"
    PROOF="v=MCPv1; k=ed25519; p=${PUB_B64}"
    echo "Keys saved (0600) in: $KEY_DIR (keep OUTSIDE git!)"
    echo ""
    echo "Deploy this exact plain-text line (HTTP 200, text/plain, no redirect) at:"
    echo "  https://${DOMAIN}/.well-known/mcp-registry-auth"
    echo ""
    echo "$PROOF"
    ;;
  publish)
    if [ -z "$SERVER_JSON" ] || [ ! -f "$SERVER_JSON" ]; then
      echo "Missing server.json path"
      exit 2
    fi
    if [ ! -f "$KEY_DIR/key.hex" ]; then
      umask 077
      openssl pkey -in "$KEY_DIR/key.pem" -outform DER | tail -c 32 | xxd -p -c 64 > "$KEY_DIR/key.hex"
      chmod 600 "$KEY_DIR/key.hex"
    fi
    echo "Verifying https://${DOMAIN}/.well-known/mcp-registry-auth ..."
    curl -fsS -A "mcp-registry/1.0" "https://${DOMAIN}/.well-known/mcp-registry-auth"
    echo ""
    mcp-publisher login http --domain "$DOMAIN" --private-key-file "$KEY_DIR/key.hex"
    mcp-publisher validate --online "$SERVER_JSON"
    mcp-publisher publish "$SERVER_JSON"
    ;;
  *)
    echo "Unknown command: $CMD (expected init or publish)"
    exit 2
    ;;
esac
