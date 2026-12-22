#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export BROWSER=none
exec pnpm --dir apps/web-antd exec vite --mode development --host 127.0.0.1 --port 5666 --strictPort
