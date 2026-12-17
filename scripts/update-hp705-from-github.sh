#!/usr/bin/env bash
# Triggered by pirstale-update.service (root) from the Admin Panel.
# Downloads the latest main commit of omaquu/pirstale, verifies it, and runs scripts/update-hp705.sh.
set -Eeuo pipefail
umask 022

REPO="${PIRSTALE_UPDATE_REPO:-omaquu/pirstale}"
STATUS_FILE="${PIRSTALE_UPDATE_STATUS_FILE:-/var/lib/pirstale-hosted/update-status.json}"
LOG_FILE="/var/lib/pirstale-hosted/update-last.log"
STARTED_AT="$(date +%s000)"
COMMIT=""
WORK=""

write_status() {
  local state="$1"
  local message="$2"
  local finished="${3:-null}"
  node --input-type=module -e "
    import { writeFileSync, renameSync, readFileSync } from 'node:fs';
    const [file, state, message, startedAt, finishedAt, commit, logFile] = process.argv.slice(1);
    let log = '';
    try { log = readFileSync(logFile, 'utf8').slice(-4000); } catch {}
    const payload = {
      state,
      message,
      commit: commit || null,
      startedAt: Number(startedAt),
      finishedAt: finishedAt === 'null' ? null : Number(finishedAt),
      log,
    };
    const tmp = file + '.tmp';
    writeFileSync(tmp, JSON.stringify(payload, null, 2) + '\n', { mode: 0o644 });
    renameSync(tmp, file);
  " "$STATUS_FILE" "$state" "$message" "$STARTED_AT" "$finished" "$COMMIT" "$LOG_FILE" || true
}

cleanup() {
  if [[ -n "$WORK" && -d "$WORK" ]]; then
    rm -rf -- "$WORK"
  fi
}
trap cleanup EXIT

on_error() {
  local code=$?
  trap - ERR
  write_status "failed" "Päivitys epäonnistui (koodi $code). Edellinen versio säilytettiin." "$(date +%s000)"
  exit "$code"
}
trap on_error ERR

mkdir -p "$(dirname "$STATUS_FILE")"
: > "$LOG_FILE"
chmod 644 "$LOG_FILE"
exec > >(tee -a "$LOG_FILE") 2>&1

write_status "running" "Haetaan uusinta versiota GitHubista ($REPO)…" "null"

COMMIT="$(curl -fsSL -H 'Accept: application/vnd.github+json' -H 'User-Agent: pirstale-hp705-updater' \
  "https://api.github.com/repos/$REPO/commits/main" | \
  node --input-type=module -e "let s=''; for await (const c of process.stdin) s += c; const sha = JSON.parse(s).sha; if (!/^[0-9a-f]{40}$/i.test(sha)) process.exit(1); console.log(sha)")"

echo "Downloading $REPO@$COMMIT"
write_status "running" "Ladataan ja testataan versiota ${COMMIT:0:7}…" "null"

WORK="$(mktemp -d "/tmp/pirstale-update-${COMMIT:0:12}.XXXXXXXX")"
curl -fsSL "https://codeload.github.com/$REPO/tar.gz/$COMMIT" | tar -xz -C "$WORK" --strip-components=1
test -f "$WORK/scripts/update-hp705.sh"

echo "Running update-hp705.sh for $COMMIT"
write_status "running" "Asennetaan versiota ${COMMIT:0:7} ja käynnistetään API uudelleen…" "null"
PIRSTALE_DEPLOYED_COMMIT="$COMMIT" bash "$WORK/scripts/update-hp705.sh"

printf '%s\n' "$COMMIT" > /opt/pirstale-hosted/DEPLOYED_COMMIT
chmod 644 /opt/pirstale-hosted/DEPLOYED_COMMIT

write_status "succeeded" "HP705 päivitetty versioon ${COMMIT:0:7}." "$(date +%s000)"
echo "Update complete: $COMMIT"
