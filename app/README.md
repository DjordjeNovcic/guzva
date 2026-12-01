# Ludnica! — aplikacija za iPhone

Aplikacija je ista igra kao na sajtu, upakovana za App Store (Capacitor). Dodaje ono što browser na iPhone-u nema:
prava vibracija, deljenje pozivnice kroz meni telefona, ekran koji se ne gasi tokom igre, ikona i uvodni ekran,
a pozivnice uvek vode na sajt (da uđu i oni bez aplikacije). Kod igre je u `../js`, `../css`… — ovde je samo „ambalaža“.

## Jednom na Mac-u

1. **Xcode** iz Mac App Store-a (otvori ga jednom da završi instalaciju).
2. **Node.js** (LTS) sa nodejs.org.
3. Kloniraj repo i uđi u folder aplikacije:
   ```bash
   git clone https://github.com/DjordjeNovcic/ludnica.git
   cd ludnica/app
   npm install
   ```

## Pokretanje na tvom iPhone-u

```bash
npm run ios        # prekopira igru u aplikaciju i otvori Xcode
```

U Xcode-u:
1. Levo klikni **App** (plava ikonica) → kartica **Signing & Capabilities** → **Team**: izaberi svoj nalog (Dorde Novcic).
2. Uključi iPhone kablom u Mac, gore izaberi svoj telefon i klikni ▶︎ (Run).
3. Prvi put na telefonu: Settings → General → VPN & Device Management → dozvoli svoj developer nalog.

## Slanje na TestFlight / App Store

1. U [App Store Connect](https://appstoreconnect.apple.com) → **Apps** → **+** → New App:
   iOS · ime **Ludnica!** · jezik Serbian (ili English) · Bundle ID **com.djordjenovcic.ludnica** · SKU `ludnica`.
2. U Xcode-u gore izaberi **Any iOS Device (arm64)** → meni **Product → Archive**.
3. Kad se otvori Organizer: **Distribute App → App Store Connect → Upload**.
4. Posle 10–30 min verzija se pojavi u App Store Connect → **TestFlight** — dodaj sebe kao testera i probaj.
5. Za objavu: popuni stranicu aplikacije (opis, slike, privatnost `https://djordjenovcic.github.io/ludnica/privacy.html`, podrška), izaberi build → **Submit for Review**.

Svaka nova verzija: u Xcode-u povećaj **Build** (General → Identity), pa ponovo Archive.

## Kad se igra promeni

Posle izmena u igri samo ponovo `npm run ios` (kopira najnoviju igru u aplikaciju), pa Archive.

## Šta je gde

- `capacitor.config.json` — ime, ID aplikacije, boje.
- `copy-web.cjs` — kopira igru u `www/` (isti fajlovi kao na sajtu).
- `ios/App/App/Info.plist` — objašnjenja za dozvole (mikrofon za glas, pokret za igre sa senzorima), samo uspravno.
- Ikona i uvodni ekran: `../scripts/make-icons.py` i `../scripts/make-splash.cjs`.
- Most igre i telefona: `../js/native.js`.
