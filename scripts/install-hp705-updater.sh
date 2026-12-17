#!/usr/bin/env bash
# One-time setup on HP705 (run as root in the pirstale Proxmox container).
# After this, HP705 can be updated directly from the Pirstale Admin Panel with one click.
set -euo pipefail

[[ $EUID = 0 ]] || { echo "Run as root in the pirstale container." >&2; exit 1; }
cd "$(dirname "$0")/.."
test -f scripts/update-hp705-from-github.sh
test -f /etc/pirstale/hosted-api.env

install -o root -g root -m 0755 scripts/update-hp705-from-github.sh /usr/local/sbin/pirstale-update-hp705

cat > /etc/systemd/system/pirstale-update.service <<'EOF'
[Unit]
Description=Update Pirstale hosted API on HP705 from GitHub main
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/pirstale-update-hp705
User=root
Group=root
EOF
chmod 644 /etc/systemd/system/pirstale-update.service

SUDOERS_TMP="$(mktemp)"
cat > "$SUDOERS_TMP" <<'EOF'
pirstale-api ALL=(root) NOPASSWD: /usr/bin/systemctl start --no-block pirstale-update.service
EOF
visudo -cf "$SUDOERS_TMP"
install -o root -g root -m 0440 "$SUDOERS_TMP" /etc/sudoers.d/pirstale-update
rm -f "$SUDOERS_TMP"

if ! grep -q '^PIRSTALE_UPDATER_UNIT=' /etc/pirstale/hosted-api.env; then
  printf '\nPIRSTALE_UPDATER_UNIT=pirstale-update.service\n' >> /etc/pirstale/hosted-api.env
  chmod 600 /etc/pirstale/hosted-api.env
fi

systemctl daemon-reload
# Perform an initial update right away so the running API gains /api/admin/server-update.
/usr/local/sbin/pirstale-update-hp705

echo "Valmis! Jatkossa HP705 päivittyy yhdellä napilla Admin-paneelin 'Palvelin (HP705)' -välilehdeltä."
