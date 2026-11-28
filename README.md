# Gužva!

Party igre za društvo. Laptop ili TV je **glavni ekran**, a telefoni su **kontroleri**: uđeš preko QR koda ili šifre sobe i ne instaliraš ništa.

## Šta radi

- **Soba**: glavni ekran otvori sobu sa šifrom od 4 slova i QR kodom. Mogu da uđu najviše 10 igrača, svaki sa imenom i likom.
- **Prvi igrač** (👑) može sa telefona da pokrene igru i da je pokrene ponovo.
- **⚡ Refleks**: telefon je mračan, a kad pozeleni i piše **SAD!**, tapni što brže.
  - Poeni: prvi 3, drugi 2, treći 1.
  - Ako tapneš prerano ili na lažni signal (PUŽ!, SAT!, SAĐ!…), dobijaš −1 i ispadaš iz runde.
  - Igra ima 5 rundi, a zamki je sve više. U poslednjoj rundi postoji i zelena zamka „STOJ!“ 😈
  - Vreme reakcije meri sam telefon, pa kašnjenje mreže ne utiče na rezultat.
- **Kraj igre**: postolje sa poenima, pa nova partija ili povratak u sobu.

## Pokretanje

```bash
python3 -m http.server 4180
```

Otvori http://localhost:4180 i klikni **📺 Napravi sobu**. Zatim klikni **➕ Otvori igrača u novoj kartici** dva ili više puta.

> Za sada je ovo **lokalni režim**: igrači se povezuju preko `BroadcastChannel`-a, pa moraju biti kartice istog browsera. Telefoni preko QR koda proradiće kad povežemo Firebase.

## Automatska proba

Proba igra celu partiju sa tri igrača. Jedan od njih namerno tapne prerano.

```bash
python3 -m http.server 4180 &
node tests/play.cjs http://localhost:4180 [folder-za-slike]
```

`?host&speed=0.5` ubrzava sve tajmere upola (korisno za probe).

## Struktura

```
index.html          jedna stranica, sama prepozna da li je glavni ekran ili telefon
js/main.js          početna stranica i usmeravanje (?host / ?room=ABCD)
js/net.js           mrežni sloj (lokalni sada, Firebase sledeće — isti interfejs)
js/host.js          glavni ekran: soba, igrači, poeni, kraj igre, zvuk
js/player.js        telefon: ulazak u sobu, prikaz, dodiri
js/games/reflex.js  ⚡ Refleks (logika za glavni ekran + prikaz za telefon)
vendor/qrcode.js    qrcode-generator 1.4.4 (MIT)
```

Nova igra je novi fajl u `js/games/` sa istim funkcijama: `start`, `onMessage`, `renderHost`, `renderPlayer` i `playerTap`.

## Sledeće

1. Firebase Realtime Database, da telefoni stvarno mogu da uđu preko QR koda.
2. Hosting na GitHub Pages.
3. Nove igre: 💣 Bomba, 🐔 Kukavica, ⏱️ Unutrašnji sat, 🤠 Dvoboj, 🗿 Statua, 🕵️ Sabotër, 🪢 Konopac…
4. 🎡 Točak kazne između igara.
