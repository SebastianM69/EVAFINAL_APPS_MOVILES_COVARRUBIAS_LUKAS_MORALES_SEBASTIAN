#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

: "${GITHUB_ACTIONS:?G01 runs only on GitHub Actions}"
: "${RUNNER_TEMP:?RUNNER_TEMP is required}"
: "${GITHUB_WORKSPACE:?GITHUB_WORKSPACE is required}"
: "${GITHUB_RUN_ID:?GITHUB_RUN_ID is required}"
[[ "$GITHUB_ACTIONS" == "true" ]] || { printf 'G01 requires a GitHub-hosted runner.\n' >&2; exit 2; }
[[ "${H04_GATE:-G01}" == "G01" ]] || { printf 'Only G01 is enabled in this preflight.\n' >&2; exit 2; }

export DEVELOPER_DIR="/Applications/Xcode_27.2.app/Contents/Developer"
export SUPABASE_EXPERIMENTAL_STACK_ENABLED=1
export MAESTRO_VERSION=2.13.0
export MAESTRO_DIR="$RUNNER_TEMP/maestro"
MAESTRO_SHA256='ccc536679ed35e3a84b7e9e5c364f2371204c291fb331fec8c00e3e496dda5ff'
MAESTRO_DOWNLOAD_DIR="$RUNNER_TEMP/maestro-install-$GITHUB_RUN_ID"

ROOT="$GITHUB_WORKSPACE"
REPORT_DIR="$RUNNER_TEMP/h04-g01"
LOG_DIR="$REPORT_DIR/private-logs"
WORKDIR="$REPORT_DIR/project"
EVIDENCE="$REPORT_DIR/evidence.txt"
SUPABASE="$ROOT/node_modules/.bin/supabase"
STACK_NAME="agenda-h04-ci-$GITHUB_RUN_ID"
API_URL="http://127.0.0.1:55441"
SIMULATOR_UDID=""
STACK_MAYBE_STARTED=0

mkdir -p "$LOG_DIR" "$WORKDIR/supabase"
: > "$EVIDENCE"
record() { printf '%s\n' "$*" >> "$EVIDENCE"; }
fail() {
  record "G01 status: FAIL"
  printf 'G01 failed: %s\n' "$1" >&2
  exit 1
}
free_kib() { df -Pk "$RUNNER_TEMP" | awk 'NR == 2 { print $4 }'; }
free_gib() { awk -v kib="$1" 'BEGIN { printf "%.1f", kib / 1048576 }'; }
require_free_space() {
  local available_kib="$1" minimum_gib="$2" stage="$3"
  [[ "$available_kib" =~ ^[0-9]+$ ]] || fail "cannot measure free disk at $stage"
  record "disk_free_${stage}_gib=$(free_gib "$available_kib")"
  (( available_kib >= minimum_gib * 1024 * 1024 )) || fail "less than ${minimum_gib} GiB free at $stage; no app build started"
}
cleanup() {
  local exit_code=$?
  trap - EXIT
  if [[ -n "$SIMULATOR_UDID" ]]; then
    xcrun simctl shutdown "$SIMULATOR_UDID" >"$LOG_DIR/simulator-stop.log" 2>&1 || true
  fi
  if (( STACK_MAYBE_STARTED )); then
    "$SUPABASE" --workdir "$WORKDIR" stack stop --stack "$STACK_NAME" >"$LOG_DIR/stack-stop.log" 2>&1 || true
  fi
  rm -rf "$MAESTRO_DOWNLOAD_DIR"
  if (( exit_code == 0 )); then
    record "cleanup: H04 native stack stopped; the single simulator shut down"
  else
    record "cleanup: stop attempted for H04 stack and selected simulator"
  fi
  exit "$exit_code"
}
trap cleanup EXIT

record "gate: G01 native iOS/runtime and loopback preflight"
record "runner_label: xcode-27 (standard public runner)"
record "stack: generated H04-only native config; copied migrations only; loopback only; no H01/H03 config or volume"
record "app_build: not run"
require_free_space "$(free_kib)" 8 before_install

[[ -d "$DEVELOPER_DIR" ]] || fail "stable Xcode 27.2 is not installed at the expected runner path"
XCODE_INFO="$(xcodebuild -version)"
XCODE_VERSION="$(printf '%s\n' "$XCODE_INFO" | awk '/^Xcode / { print $2; exit }')"
[[ "$XCODE_VERSION" == "27.2" ]] || fail "expected stable Xcode 27.2; found ${XCODE_VERSION:-unknown}"
SDK_VERSION="$(xcrun --sdk iphonesimulator --show-sdk-version)"
[[ "$SDK_VERSION" == "27.2" ]] || fail "expected iOS Simulator SDK 27.2; found $SDK_VERSION"
record "xcode: $XCODE_VERSION ($(printf '%s\n' "$XCODE_INFO" | awk '/^Build version / { print $3; exit }'))"
record "ios_simulator_sdk: $SDK_VERSION"
record "cpu_count: $(sysctl -n hw.ncpu)"
record "memory_gib: $(awk -v bytes="$(sysctl -n hw.memsize)" 'BEGIN { printf "%.1f", bytes / 1073741824 }')"

NODE_VERSION="$(node --version)"
[[ "$NODE_VERSION" == "v22.24.0" ]] || fail "expected Node.js 22.24.0; found $NODE_VERSION"
record "node: $NODE_VERSION"
record "npm: $(npm --version)"
record "java: $(java -version 2>&1 | sed -n '1p')"
record "cocoapods: $(pod --version)"
command -v curl >/dev/null 2>&1 || fail "curl is required to fetch the pinned Maestro release"
command -v unzip >/dev/null 2>&1 || fail "unzip is required to extract the pinned Maestro release"
command -v shasum >/dev/null 2>&1 || fail "shasum is required to verify the pinned Maestro release"

npm ci --no-audit --no-fund
require_free_space "$(free_kib)" 7 after_npm_ci
[[ -x "$SUPABASE" ]] || fail "Supabase CLI binary missing after npm ci"
SUPABASE_VERSION="$("$SUPABASE" --version 2>/dev/null)"
[[ "$SUPABASE_VERSION" == *"3.7.0"* ]] || fail "expected Supabase CLI 3.7.0"
record "supabase_cli: $SUPABASE_VERSION"

MAESTRO_ARCHIVE="$MAESTRO_DOWNLOAD_DIR/maestro.zip"
MAESTRO_URL="https://github.com/mobile-dev-inc/Maestro/releases/download/cli-$MAESTRO_VERSION/maestro.zip"
mkdir -p "$MAESTRO_DOWNLOAD_DIR/unpack"
curl --fail --silent --show-error --location "$MAESTRO_URL" --output "$MAESTRO_ARCHIVE" \
  || fail "failed to download pinned Maestro $MAESTRO_VERSION archive"
if ! printf '%s  %s\n' "$MAESTRO_SHA256" "$MAESTRO_ARCHIVE" | shasum -a 256 -c - >"$LOG_DIR/maestro-checksum.log" 2>&1; then
  fail "Maestro $MAESTRO_VERSION archive checksum mismatch"
fi
record "maestro_release: cli-$MAESTRO_VERSION sha256=$MAESTRO_SHA256"
unzip -tq "$MAESTRO_ARCHIVE" >"$LOG_DIR/maestro-archive-test.log" 2>&1 \
  || fail "pinned Maestro archive is corrupt"
unzip -q "$MAESTRO_ARCHIVE" -d "$MAESTRO_DOWNLOAD_DIR/unpack" \
  || fail "failed to extract pinned Maestro archive"
[[ -x "$MAESTRO_DOWNLOAD_DIR/unpack/maestro/bin/maestro" ]] \
  || fail "pinned Maestro archive has no executable bin/maestro"
mkdir -p "$MAESTRO_DIR"
cp -R "$MAESTRO_DOWNLOAD_DIR/unpack/maestro/." "$MAESTRO_DIR/"
export PATH="$MAESTRO_DIR/bin:$PATH"
printf '%s\n' "$MAESTRO_DIR/bin" >> "$GITHUB_PATH"
if MAESTRO_VERSION_OUTPUT="$(maestro --version 2>&1)"; then
  :
else
  MAESTRO_VERSION_EXIT=$?
  printf 'Failed command: maestro --version\nExit code: %s\nOriginal output: %s\n' "$MAESTRO_VERSION_EXIT" "$MAESTRO_VERSION_OUTPUT" >&2
  fail "Maestro CLI version command failed"
fi
if [[ "$MAESTRO_VERSION_OUTPUT" != *"$MAESTRO_VERSION"* ]]; then
  printf 'Command output: %s\n' "$MAESTRO_VERSION_OUTPUT" >&2
  fail "Maestro $MAESTRO_VERSION installation/version check failed"
fi
record "maestro: $MAESTRO_VERSION_OUTPUT"

node - "$WORKDIR/supabase/config.jsonc" "$GITHUB_RUN_ID" <<'NODE'
const fs = require('node:fs');
const [targetPath, runId] = process.argv.slice(2);
const config = {
  $schema: 'https://supabase.com/schemas/config/v1.json',
  project_id: `agenda-h04-ci-${String(runId).replace(/[^a-z0-9-]/gi, '').toLowerCase()}`,
  api: {
    enabled: true,
    port: 55441,
    schemas: ['public'],
    extra_search_path: ['public', 'extensions'],
    auto_expose_new_tables: false,
  },
  db: { port: 55442, major_version: 17, seed: { enabled: false } },
  auth: {
    enabled: true,
    site_url: 'http://127.0.0.1:8081',
    enable_signup: true,
    enable_anonymous_sign_ins: false,
    minimum_password_length: 8,
    email: { enable_confirmations: false, otp_length: 6, otp_expiry: 600 },
  },
  local: { listen_address: '127.0.0.1' },
  realtime: { enabled: false },
  studio: { enabled: false },
  storage: { enabled: false },
  analytics: { enabled: false },
  edge_runtime: { enabled: false },
};
fs.writeFileSync(targetPath, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
NODE
cp -R "$ROOT/supabase/migrations" "$WORKDIR/supabase/"

for port in 55441 55442; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    fail "isolated H04 port $port is already in use"
  fi
done

if ! "$SUPABASE" --workdir "$WORKDIR" stack install --runtime native --stack "$STACK_NAME" >"$LOG_DIR/stack-install.log" 2>&1; then
  fail "Supabase native runtime install failed; private runner log withheld"
fi
STACK_MAYBE_STARTED=1
if ! "$SUPABASE" --workdir "$WORKDIR" stack start --stack "$STACK_NAME" --runtime native --exclude realtime,storage,functions,studio,mail,analytics,pooler --eager >"$LOG_DIR/stack-start.log" 2>&1; then
  fail "Supabase H04 native stack start failed; private runner log withheld"
fi
record "supabase_runtime: native"
record "api_bind: 127.0.0.1:55441"

HEALTH_FILE="$REPORT_DIR/auth-health.json"
HTTP_STATUS=""
for attempt in $(seq 1 90); do
  if HTTP_STATUS="$(curl --silent --output "$HEALTH_FILE" --write-out '%{http_code}' --connect-timeout 2 --max-time 5 "$API_URL/auth/v1/health" 2>/dev/null)" && [[ "$HTTP_STATUS" == "200" ]]; then
    break
  fi
  sleep 1
done
[[ "$HTTP_STATUS" == "200" ]] || fail "host loopback Auth health did not return HTTP 200"
node - "$HEALTH_FILE" <<'NODE'
const fs = require('node:fs');
const health = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (health.name !== 'GoTrue') process.exit(1);
NODE
record "host_api_health: HTTP $HTTP_STATUS; GoTrue"

BOOTED_COUNT="$(xcrun simctl list devices booted | grep -c '(Booted)' || true)"
BOOTED_COUNT="${BOOTED_COUNT//[[:space:]]/}"
[[ "$BOOTED_COUNT" == "0" ]] || fail "runner already has a booted simulator; refusing to start a second"
SIMULATOR_UDID="$(node <<'NODE'
const { execFileSync } = require('node:child_process');
const list = JSON.parse(execFileSync('xcrun', ['simctl', 'list', 'devices', 'available', '--json'], { encoding: 'utf8' }));
const devices = Object.entries(list.devices)
  .filter(([runtime]) => runtime.endsWith('iOS-27-2'))
  .flatMap(([, entries]) => entries)
  .filter(device => device.name === 'iPhone 17' && device.isAvailable);
if (devices.length !== 1) process.exit(2);
process.stdout.write(devices[0].udid);
NODE
)" || fail "iPhone 17 / iOS 27.2 simulator is unavailable"
xcrun simctl boot "$SIMULATOR_UDID" >"$LOG_DIR/simulator-boot.log" 2>&1
xcrun simctl bootstatus "$SIMULATOR_UDID" -b >"$LOG_DIR/simulator-bootstatus.log" 2>&1
BOOTED_COUNT="$(xcrun simctl list devices booted | grep -c '(Booted)' || true)"
BOOTED_COUNT="${BOOTED_COUNT//[[:space:]]/}"
[[ "$BOOTED_COUNT" == "1" ]] || fail "expected exactly one booted simulator; found $BOOTED_COUNT"
record "simulator: iPhone 17 / iOS 27.2; exactly one booted"

if ! maestro test --device "$SIMULATOR_UDID" "$ROOT/maestro/h04/preflight-api.yaml" >"$LOG_DIR/maestro-preflight.log" 2>&1; then
  tail -n 30 "$LOG_DIR/maestro-preflight.log" >&2 || true
  fail "Safari on the iOS simulator could not observe the native API loopback health response"
fi
record "simulator_api_probe: Maestro 2.13.0 Safari observed GoTrue over 127.0.0.1:55441"

require_free_space "$(free_kib)" 5 after_runtime_probe
record "G01 status: PASS"
printf 'G01 PASS: stable Xcode/iOS SDK, pinned Node/Maestro/Supabase CLI, native loopback API, and one iPhone 17 simulator. No app build ran.\n'
