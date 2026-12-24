#!/usr/bin/env bash
# Installs what is missing, then starts the API, the simulator and the dashboard.
# Run it with: bash start.sh      Stop everything with Ctrl+C.
set -euo pipefail
cd "$(dirname "$0")"

fail() { echo "$1" >&2; exit 1; }

# 1. Find Python 3.10+ and Node 20.9+
PYTHON=""
for name in python3 python3.14 python3.13 python3.12 python3.11 python3.10; do
  if command -v "$name" >/dev/null && "$name" -c 'import sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; then
    PYTHON="$name"
    break
  fi
done
[ -n "$PYTHON" ] || fail "Python 3.10 or newer is needed: https://www.python.org/downloads/"
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 20 || (a === 20 && b >= 9) ? 0 : 1)' 2>/dev/null \
  || fail "Node.js 20.9 or newer is needed: https://nodejs.org/"

# 2. Make sure nothing else is using the two ports
for port in 8000 3000; do
  if "$PYTHON" -c "import socket, sys; sys.exit(socket.socket().connect_ex(('127.0.0.1', $port)))"; then
    fail "Port $port is already in use. Close the program that uses it (maybe an earlier run) and try again."
  fi
done

# 3. Install the first time, and again whenever the package lists change
if ! cmp -s requirements.txt .venv/installed.txt; then
  echo "Installing the API packages..."
  "$PYTHON" -m venv .venv
  .venv/bin/python -m pip install -q --disable-pip-version-check -r requirements.txt
  cp requirements.txt .venv/installed.txt
fi
if ! cmp -s frontend/package-lock.json frontend/node_modules/installed.json; then
  echo "Installing the dashboard packages..."
  npm --prefix frontend ci --no-fund --no-audit
  cp frontend/package-lock.json frontend/node_modules/installed.json
fi

# 4. Start all three; stopping this script stops them too
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT
trap 'exit 0' INT TERM
.venv/bin/python -m uvicorn ai_core.main:app --no-access-log &
.venv/bin/python -u -m simulation.sensor_sim &
(cd frontend && exec node_modules/.bin/next dev) &
echo "Dashboard: http://localhost:3000 (stop with Ctrl+C)"
wait
