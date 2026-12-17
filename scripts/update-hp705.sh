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
[[ $(node --version) = v24.* ]]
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
(cd "$stage" && node --test server/launch-packs.test.mjs server/hourly-drop.test.mjs server/drop-host.test.mjs server/sqlite-d1.test.mjs server/server-update.test.mjs)
rollback() {
  trap - ERR INT TERM
  if [[ -d $prev ]]; then
    systemctl stop "$unit" || true
    if [[ -d $app ]]; then mv "$app" "$stage.failed"; fi
    mv "$prev" "$app"
  fi
  systemctl start "$unit"
  printf 'Update interrupted; previous code retained. Backup directory: %s\n' "$safe" >&2
  exit 1
}
trap rollback ERR INT TERM
systemctl stop "$unit"
node scripts/hosted-backup.mjs "$db" "$safe/preview.sqlite"
# Claim logic reads player_bans; add the table only when the live DB is still on 0004.
runuser -u pirstale-api -- node "$stage/scripts/ensure-player-bans.mjs" "$db" "$stage/migrations/0005_player_bans.sql"
# Strip legacy non-Usvavala hero cards, starter Nyx/Lilith and unreleased packs from existing profiles.
runuser -u pirstale-api -- node "$stage/scripts/cleanup-non-usvavala.mjs" "$db"
mv "$app" "$prev"
mv "$stage" "$app"
systemctl start "$unit"
curl -fsS --retry 8 --retry-connrefused --retry-delay 1 --max-time 5 http://127.0.0.1:8788/api/drops -o /dev/null
for provider in twitch kick; do
  curl -fsS --max-time 5 "http://127.0.0.1:8788/api/auth/player?provider=$provider" -o /dev/null
done
systemctl is-active --quiet "$unit"
trap - ERR INT TERM
printf 'Pirstale API OK. Previous code: %s  SQLite backup: %s\n' "$prev" "$safe/preview.sqlite"
