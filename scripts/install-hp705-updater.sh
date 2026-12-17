#!/usr/bin/env bash
# One-time setup on HP705 (run as root in the pirstale Proxmox container).
# Uses systemd.path trigger file (no sudo needed; preserves NoNewPrivileges=yes on pirstale-hosted).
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

cat > /etc/systemd/system/pirstale-update.path <<'EOF'
[Unit]
Description=Watch for Pirstale Admin Panel HP705 update trigger

[Path]
PathExists=/var/lib/pirstale-hosted/update-trigger
Unit=pirstale-update.service

[Install]
WantedBy=multi-user.target
EOF
chmod 644 /etc/systemd/system/pirstale-update.path

# Remove old sudoers file if present (NoNewPrivileges blocks sudo anyway).
rm -f /etc/sudoers.d/pirstale-update
rm -f /var/lib/pirstale-hosted/update-trigger

if ! grep -q '^PIRSTALE_UPDATE_TRIGGER_FILE=' /etc/pirstale/hosted-api.env; then
  printf '\nPIRSTALE_UPDATE_TRIGGER_FILE=/var/lib/pirstale-hosted/update-trigger\n' >> /etc/pirstale/hosted-api.env
  chmod 600 /etc/pirstale/hosted-api.env
fi

systemctl daemon-reload
systemctl enable --now pirstale-update.path

# Perform an initial update right away so the running API reloads with the trigger file env.
/usr/local/sbin/pirstale-update-hp705

echo "Valmis! Jatkossa HP705 päivittyy yhdellä napilla Admin-paneelin 'Palvelin (HP705)' -välilehdeltä (systemd.path ilman sudoa)."
