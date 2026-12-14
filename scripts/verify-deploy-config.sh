#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

fail() { echo "FAIL: $1" >&2; exit 1; }

grep -q 'bun-v1.4.5' nixpacks.toml || fail "Nixpacks must install Bun 1.4.5"
grep -q 'BUN_INSTALL=/usr' nixpacks.toml || fail "Nixpacks must install Bun on the system PATH"
grep -q -- '--frozen-lockfile' nixpacks.toml || fail "Nixpacks must use frozen lockfile"
! grep -q '^cmds = \["bun install"\]' nixpacks.toml || fail "Nixpacks must not use bare bun install"
! grep -q '"buildCommand": "bun install' railway.json || fail "Railway must not install twice"
grep -q '"buildCommand": "bun run build"' railway.json || fail "Railway build command missing"
! grep -q '\.bun/bin' nixpacks.toml railway.json || fail "Bun must not rely on a shell-local PATH"
grep -q 'bun x medusa db:migrate' railway.json || fail "Railway migration command missing"

node -e '
const { createRequire } = require("module");
const path = require("path");
const root = process.cwd();
const candidates = [
  "node_modules/.bun/@rushstack+node-core-library@5.13.0+178e511e62867ab4/node_modules/@rushstack/node-core-library",
  "node_modules/.bun/@rushstack+node-core-library@5.13.0+6896990797d7a805/node_modules/@rushstack/node-core-library",
];
let ok = false;
for (const base of candidates) {
  try {
    const r = createRequire(path.join(root, base, "package.json"));
    const ajv = r.resolve("ajv-draft-04");
    const core = require("module").createRequire(require("path").join(ajv, "package.json"))("ajv/dist/core");
    console.log("AJV resolution OK:", core);
    ok = true;
    break;
  } catch (_) {}
}
if (!ok) {
  console.error("FAIL: ajv-draft-04 cannot resolve its ajv peer in this install layout");
  process.exit(1);
}
'

echo "Deployment config and dependency resolution checks passed."
