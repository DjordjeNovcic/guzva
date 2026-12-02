// Proba bezbednosti baze (samo preko Firebase emulatora, sa pravim pravilima iz database.rules.json):
//  - neprijavljen ne može ni da čita ni da piše
//  - tuđ nalog ne može da piše stanje igre, da briše sobu, ni da ubaci poruku u nečije sanduče
//  - tuđ nalog ne može da pošalje poruku u ime drugog igrača (glavni ekran je odbaci)
//  - tuđ nalog ne može da čita ni briše tuđe sanduče (tajne uloge, reči), ni da čita celu sobu
//  - poruke (toHost, peer) ne mogu u sobu koja ne postoji, a nova soba mora da ima svog vlasnika
//  - napuštena soba (starija od 12 h) se sama obriše kad neko napravi novu sobu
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
  const mikaUid = await players[1].evaluate(() => sessionStorage.getItem('ludnica:emu-uid'));

  // Napadač: poseban browser (svoj nalog), samo SDK baze.
  const evil = await (await browser.newContext()).newPage();
  await evil.goto(`${BASE}/privacy.html`);
  const res = await evil.evaluate(async ({ code, mikaId, mikaUid }) => {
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
    await tryIt('čitanje Mikinog sandučeta', () => db.get(db.ref(evilDb, `rooms/${code}/inbox/${mikaUid}`)));
    await tryIt('brisanje poruke iz Mikinog sandučeta', () => db.remove(db.ref(evilDb, `rooms/${code}/inbox/${mikaUid}/${mikaId}/-x`)));
    await tryIt('čitanje Mikinog glasa (peer)', () => db.get(db.ref(evilDb, `rooms/${code}/peer/${mikaUid}`)));
    await tryIt('glas preko servera sa tuđim nalogom (u)', () => db.push(db.ref(evilDb, `rooms/${code}/peer/${mikaUid}/${mikaId}`), { m: '{}', u: 'neko-drugi' }));
    await tryIt('čitanje cele sobe', () => db.get(db.ref(evilDb, `rooms/${code}`)));
    await tryIt('spisak svih soba (idx)', () => db.get(db.ref(evilDb, 'idx')));
    await tryIt('spisak živih soba (ova kanta)', () => db.get(db.ref(evilDb, `idx/${Math.floor(Date.now() / 21600000)}`)));
    const none = code === 'ZZZZ' ? 'ZZZY' : 'ZZZZ';
    await tryIt('poruka u sobu koja ne postoji (toHost)', () => db.push(db.ref(evilDb, `rooms/${none}/toHost`), { m: '{}', u: 'evil' }));
    await tryIt('glas u sobu koja ne postoji (peer)', () => db.push(db.ref(evilDb, `rooms/${none}/peer/evil/abcd`), { m: '{}', u: 'evil' }));
    await tryIt('soba bez vlasnika', () => db.set(db.ref(evilDb, `rooms/${none}/closed`), false));
    await tryIt('soba sa tuđim vlasnikom', () => db.update(db.ref(evilDb, `rooms/${none}`), { owner: 'neko-drugi', createdAt: Date.now(), closed: false }));
    // Ovo sve MORA da prođe (inače telefoni ne bi radili): stanje sobe i svoje sanduče.
    const must = {};
    const okIt = async (name, fn) => { try { await fn(); must[name] = 'ok'; } catch (e) { must[name] = `ODBIJENO (${e.message})`; } };
    await okIt('čitanje stanja sobe', () => db.get(db.ref(evilDb, `rooms/${code}/state`)));
    await okIt('čitanje svog sandučeta', () => db.get(db.ref(evilDb, `rooms/${code}/inbox/evil`)));
    out.must = must;
    // Poruka „u ime Mike“ sa svojim nalogom — baza je pusti, ali glavni ekran mora da je odbaci.
    await db.push(db.ref(evilDb, `rooms/${code}/toHost`), { m: JSON.stringify({ type: 'join', payload: { name: 'HAKER', avatar: '🦊' }, from: mikaId }), u: 'evil' });
    return out;
  }, { code, mikaId, mikaUid });
  const { must } = res;
  delete res.must;
  console.log(res);
  console.log('mora da radi:', must);
  for (const [k, v] of Object.entries(res)) if (v !== 'odbijeno') errors.push(`baza je dozvolila: ${k}`);
  for (const [k, v] of Object.entries(must)) if (v !== 'ok') errors.push(`baza je odbila: ${k} — ${v}`);
  await host.waitForTimeout(1500);
  const names = await host.locator('.player-grid .player-chip:not(.ghost) .name').allInnerTexts();
  console.log('igrači na tabli:', names.join(', '));
  if (names.some((n) => n.includes('HAKER'))) errors.push('glavni ekran je prihvatio poruku u tuđe ime');
  if (!names.includes('Mika')) errors.push('Mika je nestao/la');

  // Nova soba (drugi TV) čisti napuštene sobe starije od 12 h. Staru sobu (od pre 20 h) upisujemo kao admin
  // emulatora — pravila ne dozvoljavaju da se „unazad“ napravi stara soba.
  const NS = 'ns=demo-ludnica-default-rtdb';
  const old = Date.now() - 20 * 3600e3;
  const bucket = Math.floor(old / 21600000);
  const admin = (path, body) => fetch(`http://localhost:9000/${path}.json?${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(body) });
  await admin('rooms/QQQQ', { owner: 'neko', createdAt: old, closed: true, state: '{}' });
  await admin(`idx/${bucket}`, { t: bucket * 21600000, r: { QQQQ: old } });
  const tv2 = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await tv2.goto(`${BASE}/?host&emu&fresh`);
  await tv2.waitForSelector('.room-code');
  await tv2.waitForTimeout(2500);
  const stale = await evil.evaluate(async () => {
    const appMod = await import('/vendor/firebase/firebase-app.js');
    const db = await import('/vendor/firebase/firebase-database.js');
    const evilDb = db.getDatabase(appMod.getApp('evil'));
    const room = await db.get(db.ref(evilDb, 'rooms/QQQQ/createdAt'));
    return { room: room.exists() };
  });
  stale.idx = Object.keys((await (await fetch(`http://localhost:9000/idx/${bucket}/r.json?${NS}`, { headers: { Authorization: 'Bearer owner' } })).json()) ?? {});
  console.log('napuštena soba posle nove sobe:', stale);
  if (stale.room || stale.idx.includes('QQQQ')) errors.push('napuštena soba (12 h+) nije obrisana');

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
