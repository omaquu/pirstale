# Pirstale Card Raid — Julkaisu- ja Twitch Extension -ohje

Tämä ohje kertoo vaihe vaiheelta, miten julkaiset **Cloudflare Worker** -taustapalvelimen (tietokanta + taistelumoottori), **Twitch Extension** -laajennuksen sekä **OBS 3D-overlayn**.

---

## 1. Projektikansio

Aja kaikki PowerShell-komennot tässä kansiossa:

```powershell
cd "C:\Users\kuron\Documents\Codex\2026-12-02\new-chat\e-girl-card-raid"
```

---

## 2. Julkaise Cloudflare Worker (tietokanta + API)

Tietokanta toimii Cloudflaren **Durable Object** -tallennuksena — **pelaajien tiedot tai salaisuudet eivät tallennu koskaan GitHubiin**.

1. Kirjaudu Cloudflare-tilillesi (kerran):
   ```powershell
   npx wrangler login
   ```
2. Julkaise Worker:
   ```powershell
   npx wrangler deploy
   ```
3. Ota talteen tulostunut Worker-osoite, esim.:
   `https://pirstale-raid.<oma-tunnus>.workers.dev`

---

## 3. Luo Twitch Extension Twitch Developer Consolessa

1. Mene osoitteeseen [https://dev.twitch.tv/console/extensions](https://dev.twitch.tv/console/extensions) ja kirjaudu sisään.
2. Klikkaa **Create Extension**:
   - **Name:** `Pirstale Card Raid`
   - **Extension Types:** valitse **Panel** (halutessasi myös **Mobile** ja **Video - Fullscreen Overlay**).
3. **Privacy Policy URL** (pakollinen julkaisuun):
   ```
   https://omaquu.github.io/pirstale/privacy.html
   ```
4. **Asset Hosting → Extension Files:**
   - **Panel Viewer Path:** `panel.html`
   - **Mobile Viewer Path:** `mobile.html`
   - **Config Path:** `config.html`
   - *(Jos video overlay päällä)* **Video Overlay Path:** `video_overlay.html`
5. **Extension Capabilities → Allowlist for URL Fetching Domains:**
   - Lisää oma Cloudflare Worker -osoitteesi (ilman polkua), esim.:
     - `https://pirstale-raid.<oma-tunnus>.workers.dev`
     - `wss://pirstale-raid.<oma-tunnus>.workers.dev`

---

## 4. Aseta Twitch Extension Secret Cloudflareen (älä laita GitHubiin!)

1. Kopioi Twitch Developer Consolesta:
   **Settings → Extension Client Configuration → Shared Secret** (Base64-avain).
2. Aja projektikansiossa:
   ```powershell
   npx wrangler secret put TWITCH_EXT_SECRET
   ```
3. Liitä avain pyydettäessä ja paina Enter.
   - Tämän jälkeen Cloudflare Worker varmistaa automaattisesti jokaisen katsojan Twitch JWT -tokenin.

---

## 5. Rakenna ja pakkaa Twitch Extension -zip

Aja projektikansiossa (korvaa oma Worker-URL):

```powershell
$env:VITE_API_BASE = "https://pirstale-raid.<oma-tunnus>.workers.dev"
npm run build:twitch
Compress-Archive -Path "dist-twitch\*" -DestinationPath "pirstale-twitch-ext.zip" -Force
```

1. Mene Twitch Developer Consolessa **Files** → **Upload** → lataa `pirstale-twitch-ext.zip`.
2. Klikkaa **Status → Move to Hosted Test**.
3. Klikkaa **View on Twitch and Install** → aktivoi omalle kanavallesi **Panel**-paikkaan ja testaa kanavallasi!
4. Kun kaikki toimii, klikkaa **Submit for Review** virallista julkaisua varten.

---

## 6. OBS Studio — 3D-Pelipöytä (Browser Source)

Lisää OBS:ään **Browser Source**:
- **URL:**
  `https://omaquu.github.io/pirstale/overlay?api=https://pirstale-raid.<oma-tunnus>.workers.dev`
- **Width / Height:** `1920 × 1080`
- **Custom CSS:** jätä tyhjäksi (tausta on valmiiksi läpinäkyvä).
- **Admin- ja asetuspaneeli:** `https://omaquu.github.io/pirstale/admin?api=https://pirstale-raid.<oma-tunnus>.workers.dev`

---

## 7. Miten päivitykset päivittyvät GitHub-pushin jälkeen?

| Kohde | Päivittyykö automaattisesti? | Mitä tehdään? |
|---|---|---|
| **GitHub Pages** (OBS-overlay, web-korttipaja, `privacy.html`) | **Kyllä (automaattisesti ~1 min)** | Ei vaadi toimenpiteitä `git push`:n jälkeen. |
| **Cloudflare Worker** (bossit, dropit, kestävyys, taistelulogiikka) | Manuaalisesti (`npx wrangler deploy`) tai Cloudflare Git-integraatiolla | Aja `npx wrangler deploy` projektikansiossa. |
| **Twitch Extension -paneeli** (`panel.html`) | Manuaalisesti (Twitchin sääntö: koodi hostataan Twitchin CDN:ssä) | Aja vaiheen 5 `npm run build:twitch` + zip ja lataa uutena versiona Twitch Consoleen vain silloin, kun **paneelin käyttöliittymä** muuttuu. Pelkät taustapalvelimen muutokset toimivat heti ilman Twitch-päivitystä. |
