#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
pnpm --dir apps/web-antd run typecheck
pnpm exec vitest run
pnpm --dir apps/web-antd run build
