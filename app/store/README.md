# App Store — sve za predaju

Sve što App Store Connect traži, spremno za kopiranje. Slike su u `screenshots/` (1320×2868, iPhone 6.9"; Apple ih sam umanji za manje telefone).

## Osnovno (App Information)

| Polje | Vrednost |
|---|---|
| Name | **Ludnica!** |
| Subtitle (sr) | Igre za žurku — telefon je dugme |
| Subtitle (en) | Party games for phones & TV |
| Bundle ID | `com.djordjenovcic.ludnica` |
| SKU | `ludnica` |
| Primary category | Games → **Family** |
| Secondary category | Games → **Casual** (ili Trivia) |
| Content rights | Ne sadrži tuđi sadržaj (No) |
| Age rating | Popuni upitnik: sve **None**, osim „Mild Cartoon or Fantasy Violence“ → **Infrequent/Mild** (bomba, vodeni pištolj) → izlazi **9+** |
| Price | **Free** |
| Support URL | `https://ludnica.app/` |
| Marketing URL | `https://ludnica.app/` |
| Privacy Policy URL | `https://ludnica.app/privacy.html` |
| Copyright | `2026 Dorde Novcic` |
| Contact e-mail | `ludnica.igra@gmail.com` |

## Opis (sr)

**Promotional text**
27 ludih igara za žurku! Telefon je dugme, TV je tabla — ili svako sa svog telefona, i na daljinu.

**Description**
Ludnica! je žurka u džepu: 27 brzih, ludih igara za društvo, od 2 do 10 igrača.

Kako se igra:
• Jedan telefon ili laptop napravi sobu, ostali uđu QR kodom ili šifrom od 4 slova — drugari mogu da uđu i bez aplikacije, iz browsera.
• Igrajte na TV-u (svi u istoj sobi) ili samo telefonima, i na daljinu uz glas.
• Igre idu jedna za drugom, a na kraju poslednjeg čeka 🎡 Točak kazne.

Neke od igara:
💣 Bomba — reši zadatak i baci je dalje pre nego što pukne
🐔 Kukavica — izađi pre nego što balon pukne… ili rizikuj
🤠 Dvoboj — ko prvi izvuče telefon na PUC!
🍾 Šampanjac — mućkaj telefon dok ne izleti čep
🪑 Muzičke stolice, ⚽ Penali, 🔨 Krtica, 🎨 Nacrtaj, 🤥 Lažov, 🕵️ Saboter i još mnogo toga

Svaka runda je drugačija — preokreti menjaju pravila, pa igru niko ne može da nauči napamet.

Bez naloga, bez reklama, bez praćenja.

**Keywords** (sr, max 100 znakova)
`žurka,društvo,igre,kviz,tv,telefon,ekipa,zabava,kafana,izazov,refleks,bomba,crtanje,lažov,party`

## Description (en)

**Promotional text**
27 crazy party games! Your phone is the button, the TV is the board — or everyone on their own phone, even far apart.

**Description**
Ludnica! is a party in your pocket: 27 quick, crazy games for 2 to 10 friends.

How it works:
• One phone or laptop creates a room, everyone else joins with a QR code or a 4-letter code — friends can join without the app, right from the browser.
• Play on a TV (all in one room) or phones only, even remotely with voice chat.
• Games follow one after another, and the 🎡 Forfeit Wheel waits for whoever comes last.

Some of the games:
💣 Bomb — solve the task and pass it on before it blows
🐔 Chicken — cash out before the balloon pops… or push your luck
🤠 Duel — first to draw the phone on BANG! wins
🍾 Champagne — shake your phone until the cork flies
🪑 Musical Chairs, ⚽ Penalties, 🔨 Whack-a-Mole, 🎨 Draw It, 🤥 Liar, 🕵️ Saboteur and more

Every round is different — twists change the rules, so nobody can learn the game by heart.

No accounts, no ads, no tracking.

**Keywords** (en)
`party,friends,games,group,tv,phone,drinking,fun,quiz,reflex,bomb,drawing,jackbox,couch,family`

## App Privacy (upitnik „Data Collection“)

- **Do you or your third-party partners collect data from this app?** → **Yes**
- Tipovi podataka:
  - **Identifiers → User ID** (anonimni Firebase nalog) — *App Functionality*, **Not linked to identity**, **No tracking**.
  - **User Content → Other User Content** (ime/nadimak u sobi, odgovori u igrama, crteži) — *App Functionality*, **Not linked to identity**, **No tracking**.
  - **Audio Data** — samo ako se uključi „Glas“; prolazi kroz server i odmah se briše, ne čuva se — *App Functionality*, **Not linked**, **No tracking**.
- Sve ostalo: **No**.
- Napomena: sobe (ime, odgovori, kazne) se brišu automatski — najkasnije oko dan posle igre (vidi privacy.html). U sobi onaj ko vodi igru može da izbaci igrača (✕), a imena i kazne prolaze kroz filter ružnih reči (smernica 1.2, sadržaj korisnika).

## Napomena za Apple-ovog ispitivača (App Review Information → Notes)

```
Ludnica! is a local multiplayer party game. It needs at least 2 devices in the same room.

How to test with ONE iPhone:
1. Open the app → "New game" → "Phones only".
   A room with a 4-letter code and a QR code appears.
2. On a Mac/PC browser open https://ludnica.app/ → "Join a game",
   type the 4-letter code and a name. (Or scan the QR code with a second phone.)
3. Back on the iPhone tap "Start the party", then "Ready" on both screens.

Alternatively: "New game" → "On a TV or laptop" → "Or use this phone as the board",
and join from the browser the same way (the iPhone then shows the game board).

No login is required. Microphone is used only if the player taps "Voice" in an online room.
Motion sensors are used by some games (Duel, Statue, Rodeo, Champagne); they also have tap fallbacks.
Contact: ludnica.igra@gmail.com
```

**Od verzije koja ima „Probaj sam“ (sledeća posle 1.0)** dodaj na sam vrh napomene i ovo — ispitivaču tada ne treba drugi uređaj:

```
Quickest way to see the game: on the home screen tap "Try it solo".
You play a short party against two robots — no second device, no login, no network needed.
```

- Sign-in required: **No**
- Contact: Dorde Novcic · ludnica.igra@gmail.com · tvoj telefon

## Slike

`screenshots/sr-1…6.png` (srpski) i `screenshots/en-1…6.png` (engleski). U App Store Connect → verzija → **iPhone 6.9" Display** → prevuci svih 6.
Pravljeno Playwright-om iz prave igre (27 igara, bez lavirinta).
