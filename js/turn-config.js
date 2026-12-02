// 🛰️ Relej za glas (TURN) preko Cloudflare-a. Bez njega se telefoni na različitim mrežama (naročito
// na mobilnim podacima) često ne mogu direktno povezati — tada glas ide rezervnim putem preko baze
// (voki-toki kvalitet). Sa relejem glas skoro uvek ide punim kvalitetom, kao pravi poziv.
//
// Šifra za TURN ne sme da stoji u sajtu, pa kratkotrajne pristupne podatke izdaje mali Cloudflare
// Worker (kod: infra/turn-worker.js, uputstvo: infra/README.md). Ovde je samo njegova adresa;
// prazno = bez releja (glas i dalje radi, direktno ili preko baze).
export const turnConfig = {
  url: 'https://turn.ludnica.app/',
};
