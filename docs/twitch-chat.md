# Twitch-chatin käyttöönotto HP705:llä

Arvonta käyttää **kanavan omistajan** valtuutusta. Pelaajien kirjautuminen ei muutu. Vie API:n mukana myös `server/twitch-chat.mjs` ja `scripts/twitch-chat-setup.mjs`. Käytä Node 24:ää ja yhtä palveluprosessia.

1. Avaa [Twitch Developer Console](https://dev.twitch.tv/console/apps) → nykyinen Pirstalen **Confidential**-sovellus → **Manage**. Lisää **OAuth Redirect URLs** -listaan `http://localhost:8799/api/chat/twitch` ilman loppuviivaa ja tallenna. **Säilytä** `https://omaquu.github.io/pirstale/play/`. Älä vaihda sovelluksen salaisuutta tai `PLAYER_REDIRECT_URI`-arvoa.
2. Avaa `pirstale`-kontin root-konsolissa `/etc/pirstale/hosted-api.env` editorilla (root, 0600). Säilytä olemassa olevat `TWITCH_CLIENT_ID` ja `TWITCH_CLIENT_SECRET`. Lisää nämä rivit. Korvaa `kanavatunnus` kanavan Twitch-osoitteen viimeisellä osalla pienin kirjaimin, ilman @-merkkiä.

   ```dotenv
   PIRSTALE_DROP_PROVIDER=twitch
   TWITCH_CHAT_ENABLED=1
   TWITCH_CHAT_BROADCASTER_LOGIN=kanavatunnus
   ```

3. Avaa **selainkoneella** SSH-tunneli suoraan `pirstale`-konttiin. Korvaa kohde omalla SSH-tunnuksella ja kontin osoitteella. Jätä ikkuna auki. Älä julkaise porttia verkkoon.

   ```sh
   ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:8799:127.0.0.1:8799 kayttaja@kontin-osoite
   ```

4. Käynnistä **kontin root-konsolissa** kertakäyttöinen valtuutus. Systemd lukee asetukset ja ajaa ohjelman palvelutunnuksella. Tietokannan polku määrää vain tallennushakemiston.

   ```sh
   systemd-run --wait --collect --pty -p User=pirstale-api \
     -p EnvironmentFile=/etc/pirstale/hosted-api.env \
     --setenv=PIRSTALE_SQLITE_PATH=/var/lib/pirstale-hosted/preview.sqlite \
     "$(command -v node)" /opt/pirstale-hosted/scripts/twitch-chat-setup.mjs
   ```

5. Avaa **viidessä minuutissa** [http://localhost:8799/start](http://localhost:8799/start) selainkoneen yksityisessä ikkunassa. Kirjaudu kanavan omistajana ja hyväksy `moderator:read:chatters`, `user:read:chat` ja `user:write:chat`. Älä jaa paluuosoitetta tai kuvakaappausta. Odota konsolista **Valtuutus tallennettu.** Sulje yksityinen ikkuna ja tunneli (Ctrl+C). Virhetilanteessa tarkista tili, osoite ja tunneli ja toista vaiheet 3–5.
6. Käynnistä kontissa palvelu uudelleen ja tarkista tilaus:

   ```sh
   systemctl restart pirstale-hosted
   journalctl -u pirstale-hosted --since '1 minute ago' -f -g '^twitch_chat_connected$'
   ```

   `twitch_chat_connected` tarkoittaa hyväksyttyä EventSub-tilausta. Lopeta seuranta Ctrl+C:llä. Ilman tilausta tai suoraa lähetystä arvonta ei käynnisty. Vain oman kanavan täsmällinen `!claim` kelpaa. Twitchin chattiin yhdistyneiden lista päivittyy viiveellä, eikä se ole katsojalista. Jaetussa chatissa lähtevät viestit voivat näkyä myös muilla kanavilla.

**Ylläpito.** Tunnisteet päivittyvät automaattisesti. Säilytä `/var/lib/pirstale-hosted/twitch-chat/` (0700) ja `tokens.json` (0600) vain palvelimella, omistajana `pirstale-api`. Älä tulosta sisältöä. Peruuntuneen valtuutuksen jälkeen toista vaiheet 3–6. Käytä poiskytkentään `TWITCH_CHAT_ENABLED=0` ja käynnistä palvelu uudelleen. Paluuosoite toimii vain SSH-tunnelissa, ei julkisessa API:ssa.

Twitchin rajapinnat: [OAuth ja PKCE](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/), [tarkistus](https://dev.twitch.tv/docs/authentication/validate-tokens/), [uusiminen](https://dev.twitch.tv/docs/authentication/refresh-tokens/), [EventSub WebSocket](https://dev.twitch.tv/docs/eventsub/handling-websocket-events/), [chat-tilaus](https://dev.twitch.tv/docs/eventsub/reference/chat#channel-chat-message), [chatin lukeminen ja lähetys](https://dev.twitch.tv/docs/api/reference/chat), [lähetyksen tila](https://dev.twitch.tv/docs/api/reference/streams#get-streams).
