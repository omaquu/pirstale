#!/usr/bin/env bash
# Run from a reviewed pinned release checkout, in the pirstale container as root.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
app=/opt/pirstale-hosted
db=/var/lib/pirstale-hosted/preview.sqlite
unit=pirstale-hosted
[[ $EUID = 0 && -f $app/server/hosted-api.mjs && -f $db && -f /etc/pirstale/hosted-api.env && ! -L $app ]]
[[ -f server/hourly-drop.mjs && -f server/twitch-chat.mjs && -f server/kick-chat.mjs ]]
resolve_node_bin() {
  if [[ -n "${PIRSTALE_NODE_BIN:-}" && -x "${PIRSTALE_NODE_BIN}" ]]; then
    printf '%s\n' "$PIRSTALE_NODE_BIN"
    return 0
  fi
  if command -v node >/dev/null 2>&1 && [[ "$(node --version 2>/dev/null || true)" == v24.* ]]; then
    command -v node
    return 0
  fi
  local pid exe svc_bin candidate
  pid="$(systemctl show -p MainPID --value "$unit.service" 2>/dev/null || true)"
  if [[ -n "$pid" && "$pid" != "0" && -r "/proc/$pid/exe" ]]; then
    exe="$(readlink -f "/proc/$pid/exe" 2>/dev/null || true)"
    if [[ -n "$exe" && -x "$exe" && "$("$exe" --version 2>/dev/null || true)" == v24.* ]]; then
      printf '%s\n' "$exe"
      return 0
    fi
  fi
  svc_bin="$(systemctl show -p ExecStart --value "$unit.service" 2>/dev/null | sed -n 's/.*path=\([^ ;]*\).*/\1/p' | head -n1 || true)"
  if [[ -n "$svc_bin" && -x "$svc_bin" && "$("$svc_bin" --version 2>/dev/null || true)" == v24.* ]]; then
    printf '%s\n' "$svc_bin"
    return 0
  fi
  for candidate in /usr/local/bin/node /opt/node*/bin/node /usr/local/node*/bin/node /root/.nvm/versions/node/v24*/bin/node /home/*/.nvm/versions/node/v24*/bin/node /usr/bin/node; do
    if [[ -x "$candidate" && "$("$candidate" --version 2>/dev/null || true)" == v24.* ]]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done
  return 1
}
NODE_BIN="$(resolve_node_bin)"
export PATH="$(dirname "$NODE_BIN"):$PATH"
[[ $("$NODE_BIN" --version) = v24.* ]]
systemctl is-active --quiet "$unit"
exec 9>/run/lock/pirstale-deploy.lock
flock -n 9 || exit 1
# The live app, database, environment and private auth state are separate. Never copy secrets from a checkout.
stage=$(mktemp -d /opt/pirstale-new.XXXXXXXX)
prev=$stage.previous
safe=$(mktemp -d /var/lib/pirstale-hosted/rollback.XXXXXXXX)
cp -R server worker src migrations scripts package.json "$stage/"
if [[ -n ${PIRSTALE_DEPLOYED_COMMIT:-} ]]; then
  printf '%s\n' "$PIRSTALE_DEPLOYED_COMMIT" > "$stage/DEPLOYED_COMMIT"
elif command -v git >/dev/null 2>&1 && git rev-parse HEAD >/dev/null 2>&1; then
  git rev-parse HEAD > "$stage/DEPLOYED_COMMIT"
fi
chown -R root:root "$stage"
chmod -R u=rwX,go=rX "$stage"
(cd "$stage" && "$NODE_BIN" --test server/launch-packs.test.mjs server/hourly-drop.test.mjs server/drop-host.test.mjs server/sqlite-d1.test.mjs server/server-update.test.mjs server/katko43.test.mjs server/unitRaid43.test.mjs)
# The owner-approved cutover is for the HP705 Admin release only. Manual
# installs stay staged unless the operator explicitly opts in. Keep an existing activation.
activate=0
if [[ -f "$app/KATKO43_ENABLED" || ${PIRSTALE_ACTIVATE_KATKO43:-} == 1 ]]; then
  activate=1
elif [[ ${PIRSTALE_DEPLOYED_COMMIT:-} =~ ^[0-9a-f]{40}$ ]]; then
  # Do not switch a running account server ahead of the matching browser release.
  curl -fsS --max-time 12 "https://pirstale.omaquu.com/version.json?release=$PIRSTALE_DEPLOYED_COMMIT" |
    "$NODE_BIN" --input-type=module -e 'let s=""; for await (const chunk of process.stdin) s+=chunk;
      if (JSON.parse(s).build !== process.env.PIRSTALE_DEPLOYED_COMMIT.slice(0,16)) throw Error("Wait for the matching Pages release before updating HP705.")'
  activate=1
fi
rollback() {
  trap - ERR INT TERM
  if [[ -d $prev ]]; then
    systemctl stop "$unit" || true
    # Never restart an older, lock-blind writer after Kätkö has been enabled.
    if [[ ! -f $prev/server/katko43/adapter.mjs && -f $app/server/katko43/migrate.mjs ]]; then
      if ! runuser -u pirstale-api -- "$NODE_BIN" "$app/server/katko43/migrate.mjs" "$db" --require-legacy; then
        printf 'Manual compatible rollback required. Service stopped. Backup: %s\n' "$safe" >&2
        exit 1
      fi
    fi
    if [[ -d $app ]]; then mv "$app" "$stage.failed"; fi
    mv "$prev" "$app"
  fi
  systemctl start "$unit"
  printf 'Update interrupted; previous code retained. Backup directory: %s\n' "$safe" >&2
  exit 1
}
trap rollback ERR INT TERM
systemctl stop "$unit"
"$NODE_BIN" scripts/hosted-backup.mjs "$db" "$safe/preview.sqlite"
# Claim logic reads player_bans; add the table only when the live DB is still on 0004.
runuser -u pirstale-api -- "$NODE_BIN" "$stage/scripts/ensure-player-bans.mjs" "$db" "$stage/migrations/0005_player_bans.sql"
# Add the Kätkö tables without changing any player's inventory or jobs.
runuser -u pirstale-api -- "$NODE_BIN" "$stage/server/katko43/migrate.mjs" "$db"
if [[ $activate == 1 ]]; then
  install -o root -g root -m 0644 /dev/null "$stage/KATKO43_ENABLED"
fi
mv "$app" "$prev"
mv "$stage" "$app"
systemctl start "$unit"
curl -fsS --retry 8 --retry-connrefused --retry-delay 1 --max-time 5 http://127.0.0.1:8788/api/drops -o /dev/null
katko_status=$(curl -fsS --max-time 5 http://127.0.0.1:8788/api/katko43/status)
printf 'Kätkö 0.43: %s\n' "$katko_status"
if [[ $activate == 1 && $katko_status != '{"enabled":true}' ]]; then
  printf 'Kätkö maintenance override active. Check PIRSTALE_KATKO43 in service settings.\n' >&2
fi
for provider in twitch kick; do
  curl -fsS --max-time 5 "http://127.0.0.1:8788/api/auth/player?provider=$provider" -o /dev/null
done
systemctl is-active --quiet "$unit"
trap - ERR INT TERM
printf 'Pirstale API OK. Previous code: %s  SQLite backup: %s\n' "$prev" "$safe/preview.sqlite"