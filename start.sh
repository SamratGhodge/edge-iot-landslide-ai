#!/usr/bin/env bash
# Installs what is missing, then starts the API, the simulator and the dashboard.
# Run it with: bash start.sh      Stop everything with Ctrl+C.
set -euo pipefail
cd "$(dirname "$0")"

fail() { echo "$1" >&2; exit 1; }

# 1. Find Python 3.10+. If there is none, download a private copy into .python/.
#    The Python versions already on this computer are never changed.
PYTHON=""
find_python() {
  local name
  for name in python3 python3.14 python3.13 python3.12 python3.11 python3.10 "$PWD"/.python/versions/*/bin/python3.13; do
    if command -v "$name" >/dev/null && "$name" -c 'import sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; then
      PYTHON="$name"
      return
    fi
  done
}
find_python
if [ -z "$PYTHON" ]; then
  command -v python3 >/dev/null || fail "Python is needed: https://www.python.org/downloads/"
  echo "Your Python is older than 3.10. Downloading a private copy for this project only..."
  python3 -m venv .python/tools
  .python/tools/bin/python -m pip install -q --disable-pip-version-check uv
  UV_PYTHON_INSTALL_DIR="$PWD/.python/versions" .python/tools/bin/uv python install --no-bin 3.13
  find_python
  [ -n "$PYTHON" ] || fail "The Python download did not work. Check your internet connection and try again."
fi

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
node_is_new_enough() {
  node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 20 || (a === 20 && b >= 9) ? 0 : 1)' 2>/dev/null
}
if ! node_is_new_enough; then
  # Same idea for Node.js: a private copy inside .venv, used only by this script
  if [ ! -x .venv/node/node ]; then
    echo "Node.js 20.9 or newer was not found. Downloading a private copy for this project only..."
    .venv/bin/python -m pip install -q --disable-pip-version-check "nodejs-wheel==22.*"
    mkdir -p .venv/node
    ln -sf "$(.venv/bin/python -c 'import nodejs_wheel; print(nodejs_wheel.__path__[0])')/bin/node" .venv/node/node
  fi
  export PATH="$PWD/.venv/node:$PWD/.venv/bin:$PATH"
  node_is_new_enough || fail "Node.js 20.9 or newer is needed: https://nodejs.org/"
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
