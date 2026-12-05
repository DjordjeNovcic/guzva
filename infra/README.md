# Infrastruktura (van GitHub Pages)

## 🛰️ TURN relej za glas — Cloudflare (jednom, ~10 minuta, sve iz browsera)

Zašto: telefoni na različitim mrežama (naročito na mobilnim podacima) često ne mogu da se povežu direktno.
Bez releja glas tada ide rezervnim putem preko baze (voki-toki kvalitet). Sa relejem — pun kvalitet, kao poziv.
Cloudflare: **prvih 1.000 GB mesečno besplatno** (hiljade sati pričanja), posle $0.05/GB.

1. **TURN ključ:** Cloudflare dashboard → levo **Realtime** (ili *Calls*) → **TURN Server** → **Create**
   (ime npr. `ludnica`). Zapiši **Turn Token ID** i **API Token** (token se vidi samo jednom!).
2. **Worker:** **Workers & Pages** → **Create** → **Create Worker** → ime `ludnica-turn` → **Deploy** →
   **Edit code** → obriši sve → nalepi ceo `infra/turn-worker.js` → **Deploy**.
3. **Tajne:** Worker → **Settings → Variables and Secrets** → **Add**:
   - `TURN_KEY_ID` (Type: Text) = Turn Token ID iz koraka 1
   - `TURN_KEY_API_TOKEN` (Type: **Secret**) = API Token iz koraka 1
   → **Deploy**.
4. **Adresa:** Worker → **Settings → Domains & Routes** → **Add → Custom domain** → `turn.ludnica.app` → **Add**.
5. **Provera:** otvori `https://turn.ludnica.app/` u browseru — treba da piše `{"error":"forbidden"}`
   (to je dobro: relej daje podatke samo igri, ne svakome).

Igra adresu čita iz `js/turn-config.js`. Ako relej ne radi ili nije podešen, glas i dalje radi — direktno ili preko baze.

Probe: `?noturn` u adresi isključuje relej, `?relayonly` tera rezervni put preko baze.

### Ažuriranje Worker-a (kad se promeni `infra/turn-worker.js`)

Worker → **Edit code** → obriši sve → nalepi novi `infra/turn-worker.js` → **Deploy**. Tajne ostaju iste.

Od decembra 2026 Worker daje relej samo **prijavljenom igraču** (Firebase token u zaglavlju `Authorization`),
pa ga niko van igre ne može koristiti. Starije verzije aplikacije token ne šalju — kod njih glas i dalje
radi (direktno ili preko baze), samo bez releja. Zato novi Worker nalepi tek kad je u App Store-u verzija
aplikacije sa ovom promenom.
