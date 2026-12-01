// Proba bezbednosti baze (samo preko Firebase emulatora, sa pravim pravilima iz database.rules.json):
//  - neprijavljen ne može ni da čita ni da piše
//  - tuđ nalog ne može da piše stanje igre, da briše sobu, ni da ubaci poruku u nečije sanduče
//  - tuđ nalog ne može da pošalje poruku u ime drugog igrača (glavni ekran je odbaci)
//   LUDNICA_NET=emu node tests/security.cjs [http://localhost:4180]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const host = await ctxA.newPage();
  await host.goto(`${BASE}/?host&emu&order=who&twist=off`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');
  const players = [];
  for (const name of ['Ana', 'Mika', 'Žika']) {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await c.newPage();
    await p.goto(`${BASE}/?room=${code}&emu`);
    await p.fill('input[name=name]', name);
    await p.click('button[type=submit]');
    await p.waitForSelector('.center-card');
    players.push(p);
  }
  const mikaId = await players[1].evaluate(() => sessionStorage.getItem('ludnica:id'));

  // Napadač: poseban browser (svoj nalog), samo SDK baze.
  const evil = await (await browser.newContext()).newPage();
  await evil.goto(`${BASE}/privacy.html`);
  const res = await evil.evaluate(async ({ code, mikaId }) => {
    const appMod = await import('/vendor/firebase/firebase-app.js');
    const db = await import('/vendor/firebase/firebase-database.js');
    const out = {};
    const tryIt = async (name, fn) => { try { await fn(); out[name] = 'DOZVOLJENO'; } catch (e) { out[name] = 'odbijeno'; } };
    // 1) bez prijave
    const anon = db.getDatabase(appMod.initializeApp({ projectId: 'demo-ludnica', databaseURL: 'https://demo-ludnica-default-rtdb.firebaseio.com' }, 'anon'));
    db.connectDatabaseEmulator(anon, location.hostname, 9000);
    await tryIt('čitanje bez prijave', () => db.get(db.ref(anon, `rooms/${code}/state`)));
    await tryIt('pisanje bez prijave', () => db.push(db.ref(anon, `rooms/${code}/toHost`), { m: '{}', u: 'x' }));
    // 2) prijavljen, ali tuđ nalog
    const evilDb = db.getDatabase(appMod.initializeApp({ projectId: 'demo-ludnica', databaseURL: 'https://demo-ludnica-default-rtdb.firebaseio.com' }, 'evil'));
    db.connectDatabaseEmulator(evilDb, location.hostname, 9000, { mockUserToken: { user_id: 'evil', sub: 'evil' } });
    await tryIt('pisanje stanja igre', () => db.set(db.ref(evilDb, `rooms/${code}/state`), '{"phase":"lobby","players":[]}'));
    await tryIt('brisanje sobe', () => db.remove(db.ref(evilDb, `rooms/${code}`)));
    await tryIt('preuzimanje sobe (owner)', () => db.set(db.ref(evilDb, `rooms/${code}/owner`), 'evil'));
    await tryIt('lažna poruka u Mikino sanduče', () => db.push(db.ref(evilDb, `rooms/${code}/inbox/${mikaId}`), JSON.stringify({ type: 'state', payload: {} })));
    await tryIt('poruka sa tuđim nalogom (u)', () => db.push(db.ref(evilDb, `rooms/${code}/toHost`), { m: '{}', u: 'neko-drugi' }));
    // Poruka „u ime Mike“ sa svojim nalogom — baza je pusti, ali glavni ekran mora da je odbaci.
    await db.push(db.ref(evilDb, `rooms/${code}/toHost`), { m: JSON.stringify({ type: 'join', payload: { name: 'HAKER', avatar: '🦊' }, from: mikaId }), u: 'evil' });
    return out;
  }, { code, mikaId });
  console.log(res);
  for (const [k, v] of Object.entries(res)) if (v !== 'odbijeno') errors.push(`baza je dozvolila: ${k}`);
  await host.waitForTimeout(1500);
  const names = await host.locator('.player-grid .player-chip:not(.ghost) .name').allInnerTexts();
  console.log('igrači na tabli:', names.join(', '));
  if (names.some((n) => n.includes('HAKER'))) errors.push('glavni ekran je prihvatio poruku u tuđe ime');
  if (!names.includes('Mika')) errors.push('Mika je nestao/la');

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
