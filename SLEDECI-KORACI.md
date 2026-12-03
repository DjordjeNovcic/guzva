# Sledeći koraci (dogovoreno 2. 12. 2026)

1. **Spojiti PR #41** — glas preko releja (Cloudflare TURN) + iPhone aplikacija preko GitHub-a.
2. **Cloudflare (~10 min, browser):** TURN ključ → Worker `ludnica-turn` (kod `infra/turn-worker.js`) →
   tajne `TURN_KEY_ID` i `TURN_KEY_API_TOKEN` → domen `turn.ludnica.app` → provera. Uputstvo: `infra/README.md`.
   Usput: Billing → Notifications (obaveštenje ako se pojavi trošak).
3. **Apple (Developer nalog je aktivan):** u App Store Connect napraviti aplikaciju **Ludnica!**
   (Bundle ID `com.djordjenovcic.ludnica`, SKU `ludnica`) → API ključ (Admin) → Team ID →
   4 tajne na GitHub-u (`APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`). Uputstvo: `app/README.md`.
4. **Prvo pravljenje aplikacije:** GitHub → Actions → „iPhone aplikacija → TestFlight“ → Run workflow →
   proba na iPhone-u preko aplikacije TestFlight.
5. **Predaja na pregled:** tekst, slike, privatnost i napomena za ispitivača su spremni u `app/store/README.md`.
