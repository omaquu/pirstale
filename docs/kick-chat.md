# Kick-chat tuntiarvontaan (Node 24)

1. Luo kanavan omistajana [Kickin Developer-asetuksissa](https://kick.com/settings/developer) **erillinen sovellus**. Älä muuta pelaajakirjautumista. Aseta sekä **Redirect URL** että **Webhook URL** osoitteeseen `https://pirstale-api.omaquu.com/api/chat/kick`. Kytke **Enable Webhooks** päälle. [Kickin ohje](https://github.com/KickEngineering/KickDevDocs/blob/main/events/introduction.md)
2. Aseta [HP705:n palvelinympäristöön](pirstale-palvelin.md) (`/etc/pirstale/hosted-api.env`, root, `0600`) seuraavat arvot. Käytä omistajan numeerista Kick-käyttäjätunnistetta, ei nimimerkkiä eikä kanavan tunnistetta. Puutteellisilla asetuksilla yhteys ei käynnisty.

   ```dotenv
   PIRSTALE_DROP_PROVIDER=kick
   KICK_CHAT_CLIENT_ID=...
   KICK_CHAT_CLIENT_SECRET=...
   KICK_CHAT_BROADCASTER_ID=...
   KICK_CHAT_REDIRECT_URI=https://pirstale-api.omaquu.com/api/chat/kick
   ```

3. **Jokaisen palvelun käynnistyksen jälkeen** avaa omistajan selaimessa `https://pirstale-api.omaquu.com/api/chat/kick?connect=1`. Hyväksy viidessä minuutissa [oikeudet](https://github.com/KickEngineering/KickDevDocs/blob/main/scopes/scopes.md) `user:read channel:read chat:write events:subscribe`. Saat kuittauksen, kun palvelin on tarkistanut tilin, hakenut allekirjoitusavaimen ja varmistanut chat-tilauksen. Valtuutus ei lähetä testiviestiä. Arvontaviestit lähtevät **omistajan nimissä**.

[OAuth-avaimet](https://github.com/KickEngineering/KickDevDocs/blob/main/getting-started/generating-tokens-oauth2-flow.md) uusiutuvat käytön aikana ja jäävät vain palveluprosessin muistiin. Älä lokita paluuosoitteen kyselyä, evästeitä tai tunnuksia. Jos valtuutus raukeaa, toista vaihe 3. HTTP 403: tarkista tili, evästeet ja aikaraja. HTTP 502: tarkista sovelluksen asetukset ja webhook. Poista yhteys käytöstä poistamalla chat-asetukset, käynnistämällä palvelu uudelleen ja peruuttamalla sovelluksen valtuutus sekä webhook Kickissä.

Palvelin tarkistaa lähetyksen tilan ja tilauksen ennen arvontaa. Vain oman kanavan [allekirjoitettu](https://github.com/KickEngineering/KickDevDocs/blob/main/events/webhook-security.md) `chat.message.sent` v1 kelpaa. Kirjoita täsmälleen `!claim` ilman välilyöntejä. Peli tunnistaa lähettäjän numerosta, ei nimestä. [Kickin julkisesta API:sta](https://github.com/KickEngineering/KickDevDocs/blob/main/SUMMARY.md) ei löytynyt hiljaisten katsojien nimilistaa. Arvonnan läsnäolo perustuu peliin Kickillä kirjautuneisiin, ei koko yleisöön.

Paikallinen testi ilman Kick-liikennettä: `node --test server/kick-chat.test.mjs`.
