#!/usr/bin/env bash
# Serve the owner's test pages: the ready-made files in build-web/web/ of the main checkout (not in git).
# Usage: tools/web_serve.sh PORT BIND_ADDRESS
# It listens ONLY on the address given. It refuses to start without one and refuses "every interface"
# (0.0.0.0, ::), so it cannot be exposed by accident. Never use a public tunnel (Funnel) for this.
set -euo pipefail
cd "$(dirname "$0")/.."

PORT=${1:-}
ADDR=${2:-}
if [ -z "$ADDR" ]; then
    echo "usage: tools/web_serve.sh PORT BIND_ADDRESS   (an address is required: say which network interface to listen on)" >&2
    exit 2
fi
case "$ADDR" in
    0.0.0.0|0|::|::0|"[::]"|\*)
        echo "refusing to listen on every interface ($ADDR): give the one address to bind (a LAN or tailnet address, or 127.0.0.1)" >&2
        exit 2 ;;
esac
if ! [[ "$PORT" =~ ^[0-9]+$ ]] || ! [[ "$ADDR" =~ ^[0-9A-Za-z.:-]+$ ]]; then
    echo "bad port or address (port: digits; address: an IP or host name)" >&2
    exit 2
fi
if [ ! -f build-web/web/index.html ]; then
    echo "nothing to serve: build-web/web/ is not here (it lives only in the main checkout)" >&2
    exit 1
fi
echo "serving build-web/web at http://$ADDR:$PORT/ (Ctrl-C to stop)"
exec python3 -m http.server "$PORT" --bind "$ADDR" --directory build-web/web
