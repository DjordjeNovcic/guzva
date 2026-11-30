// Proba Vodenog pištolja: troje igrača, 3 runde. Đorđe i Žika uvek okidaju, Mika jednom doda pa okida.
// Proveravamo: svaki okidač koji prođe nosi +1, +2, +3… redom u rundi, voda −3 i kraj runde,
// niko ne dodaje dvaput u rundi, i zbir poena se slaže sa događajima.
// Okidanje ima „klik… klik…“ pre ishoda. U 2. rundi Žika izađe baš kad je na potezu — mora da se preskoči.
//   node tests/squirt.cjs [http://localhost:4180]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const FLAG = '&local';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const host = await context.newPage();
  host.on('pageerror', (e) => errors.push(`host: ${e.message}`));
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=0.4`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');
  const tap = await context.newPage();
  await tap.goto(`${BASE}/?room=XXXX${FLAG}`);
  await tap.evaluate((room) => {
    window.events = []; window.players = []; window.clicks = 0;
    const ch = new BroadcastChannel(`ludnica:${room}`);
    let lastKey = '';
    ch.onmessage = (e) => {
      if (e.data?.type !== 'state') return;
      window.players = e.data.payload.players;
      const g = e.data.payload.game;
      if (g?.id === 'squirt' && g.step === 'click') window.clicks += 1;
      if (g?.id !== 'squirt' || !g.last) return;
      const key = `${g.round}:${g.pulls}:${g.turnIndex}:${g.last.move}:${g.last.id}`;
      if (key === lastKey) return;
      lastKey = key;
      window.events.push({ round: g.round, rounds: g.rounds, ...g.last, pulls: g.pulls });
    };
  }, code);

  const bots = [];
  for (const [i, name] of ['Đorđe', 'Mika', 'Žika'].entries()) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 360, height: 640 });
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    await page.goto(`${BASE}/?room=${code}${FLAG}`);
    await page.fill('input[name=name]', name);
    await page.locator('.avatar-pick').nth(i + 1).click();
    await page.click('button[type=submit]');
    await page.waitForSelector('.center-card');
    bots.push({ name, page });
  }
  await host.click('[data-game=squirt]');
  await host.click('[data-action=start]');

  let done = false;
  let left = false;
  const play = async ({ name, page }) => {
    while (!done && !page.isClosed()) {
      try {
        const pass = page.locator('[data-g=squirt][data-v=pass]:not([disabled])');
        const pull = page.locator('[data-g=squirt][data-v=pull]');
        if (await pull.count()) {
          const round = Number((await page.locator('.round-label').innerText()).match(/(\d+)\//)[1]);
          if (name === 'Žika' && round === 2 && !left) { left = true; await page.close({ runBeforeUnload: true }); return; }
          if (name === 'Mika' && (await pass.count())) await pass.click();
          else await pull.click();
        }
      } catch { /* ekran se promenio */ }
      await page.waitForTimeout(120);
    }
  };
  const running = bots.map(play);
  await host.waitForSelector('.final', { timeout: 240000 });
  done = true;
  await Promise.all(running);

  const events = await tap.evaluate(() => window.events);
  const players = await tap.evaluate(() => window.players);
  const name = (id) => players.find((p) => p.id === id)?.name;
  const expected = { 'Đorđe': 0, Mika: 0, 'Žika': 0 };
  const passes = {};
  const splashes = {};
  for (const e of events) {
    const n = name(e.id);
    if (e.move === 'pull') { expected[n] += e.pts; if (e.pts !== e.pulls) errors.push(`okidač nosi ${e.pts}, a bio je ${e.pulls}. u rundi`); }
    if (e.move === 'splash') { expected[n] -= 3; splashes[e.round] = (splashes[e.round] ?? 0) + 1; }
    if (e.move === 'pass') { const k = `${e.round}:${n}`; passes[k] = (passes[k] ?? 0) + 1; }
  }
  console.log('događaji:', events.map((e) => `${e.round}/${name(e.id)}:${e.move}${e.pts ? `+${e.pts}` : ''}`).join(' '));
  if (Object.values(passes).some((c) => c > 1)) errors.push('neko je dodao dvaput u istoj rundi');
  if (Object.values(splashes).some((c) => c !== 1)) errors.push('runda bez tačno jedne vode');
  if (Object.keys(splashes).length !== 3) errors.push(`očekivane 3 runde, bilo ${Object.keys(splashes).length}`);
  if (!(await tap.evaluate(() => window.clicks))) errors.push('nema „klik… klik…“ pre ishoda');
  const skip = events.find((e) => e.move === 'skip');
  if (!left) errors.push('Žika nije stigla da izađe');
  else if (!skip || name(skip.id) !== 'Žika') errors.push('Žika je izašla na svom potezu, a nije preskočena');
  if (events.some((e) => name(e.id) === 'Žika' && e.round >= 2 && e.move !== 'skip')) errors.push('posle izlaska Žika je i dalje igrala');
  const got = Object.fromEntries(players.map((p) => [p.name, p.score]));
  console.log('poeni:', JSON.stringify(got), 'iz događaja:', JSON.stringify(expected));
  for (const [n, v] of Object.entries(expected)) if (got[n] !== v) errors.push(`${n}: očekivano ${v}, dobijeno ${got[n]}`);

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
