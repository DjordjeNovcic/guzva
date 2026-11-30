// Proba Penala: troje igrača, svako uvek bira istu stranu (Đorđe levo, Mika sredina, Žika levo).
// Proveravamo svaki penal: gol = strane se razlikuju, strelac/golman +2, navijač koji pogodi +1.
// Preokreti: treći argument (npr. „wind,nomid,six,wide“) se nameće redom po penalima; bez njega ?twist=off.
// Kad omiljene strane nema (bez sredine, šest polja), bot uzme prvo dugme.
//   node tests/penalty.cjs [http://localhost:4180] [folder-za-slike|-] [preokreti]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const SHOTS = process.argv[3] && process.argv[3] !== '-' ? process.argv[3] : null;
const TWIST = process.argv[4] || 'off';
const SIDES = { six: ['tl', 'tm', 'tr', 'bl', 'bm', 'br'], nomid: ['left', 'right'] };
const sidesOf = (twist) => SIDES[twist] ?? ['left', 'mid', 'right'];
const pickOf = (name, twist) => (sidesOf(twist).includes(SIDE[name]) ? SIDE[name] : sidesOf(twist)[0]);
const FLAG = '&local';
const SIDE = { 'Đorđe': 'left', Mika: 'mid', 'Žika': 'left' }; // Đorđe i Žika isto → ima i odbrana i pogodaka navijača

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const host = await context.newPage();
  await host.setViewportSize({ width: 1280, height: 720 });
  host.on('pageerror', (e) => errors.push(`host: ${e.message}`));
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=0.3&twist=${TWIST}`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');
  // Slušamo stanje glavnog ekrana (rezultat svakog penala).
  const tap = await context.newPage();
  await tap.goto(`${BASE}/?room=XXXX${FLAG}`);
  await tap.evaluate((room) => {
    window.reveals = {};
    const ch = new BroadcastChannel(`ludnica:${room}`);
    ch.onmessage = (e) => {
      const g = e.data?.type === 'state' && e.data.payload.game;
      if (g?.id === 'penalty' && g.step === 'reveal') window.reveals[g.round] = { shooter: g.shooter, keeper: g.keeper, result: g.result, rounds: g.rounds, twist: g.twist, wind: g.wind };
      if (e.data?.type === 'state') window.players = e.data.payload.players;
    };
  }, code);

  const bots = [];
  for (const [i, name] of Object.keys(SIDE).entries()) {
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
  await host.click('[data-game=penalty]');
  await host.click('[data-action=start]');

  let done = false;
  const shot = {};
  const play = async ({ name, page }) => {
    while (!done) {
      try {
        const btn = (await page.locator(`.pen-btn[data-v=${SIDE[name]}]`).count()) ? page.locator(`.pen-btn[data-v=${SIDE[name]}]`) : page.locator('.pen-btn').first();
        if (await btn.count()) {
          if (SHOTS) {
            const role = (await page.locator('.pen-phone').getAttribute('class')).match(/role-(\w+)/)[1];
            if (!shot[role]) { shot[role] = 1; await page.screenshot({ path: `${SHOTS}/pen-telefon-${role}.png` }); }
          }
          await btn.click();
        }
      } catch { /* ekran se promenio */ }
      await page.waitForTimeout(150);
    }
  };
  const running = bots.map(play);
  if (SHOTS) {
    await host.waitForSelector('.pen-live');
    await host.screenshot({ path: `${SHOTS}/pen-tv-bira.png` });
    await host.waitForSelector('.pen-verdict');
    await host.waitForTimeout(900);
    await host.screenshot({ path: `${SHOTS}/pen-tv-otkriveno.png` });
    await host.waitForFunction(() => document.querySelector('.pen-history'), null, { timeout: 30000, polling: 30 });
    await host.screenshot({ path: `${SHOTS}/pen-tv-istorija.png` });
    await host.waitForFunction(() => document.querySelector('.pen-runup'), null, { timeout: 30000, polling: 30 });
    await host.screenshot({ path: `${SHOTS}/pen-tv-zalet.png` });
  }
  await host.waitForSelector('.final', { timeout: 180000 });
  done = true;
  await Promise.all(running);

  const reveals = await tap.evaluate(() => window.reveals);
  const players = await tap.evaluate(() => window.players);
  const name = (id) => players.find((p) => p.id === id)?.name;
  const expected = { 'Đorđe': 0, Mika: 0, 'Žika': 0 };
  const rounds = Object.keys(reveals).length;
  console.log(`penala: ${rounds} (očekivano ${Object.values(reveals)[0]?.rounds})`);
  if (rounds !== 6) errors.push(`sa troje treba 6 penala, bilo ${rounds}`);
  const shooters = {};
  for (const [n, r] of Object.entries(reveals)) {
    const s = name(r.shooter); const k = name(r.keeper);
    shooters[s] = (shooters[s] ?? 0) + 1;
    const tw = r.twist;
    const pick = (p) => pickOf(p, tw);
    for (const p of Object.keys(SIDE)) if (r.result.picks[players.find((x) => x.name === p).id] !== pick(p)) errors.push(`penal ${n}: ${p} nije izabrao ${pick(p)}`);
    // Vetar: šut skreće jedno polje (ne preko ivice). Široki golman: bira stranu koju ostavlja praznu.
    const cols = ['left', 'mid', 'right'];
    const shot = tw === 'wind' ? cols[Math.max(0, Math.min(2, cols.indexOf(pick(s)) + r.wind))] : pick(s);
    const goal = tw === 'wide' ? shot === pick(k) : shot !== pick(k);
    const [gp, sp] = tw === 'six' ? [2, 3] : tw === 'wide' ? [3, 1] : [2, 2];
    if (r.result.goal !== goal || r.result.shot !== shot) errors.push(`penal ${n}: pogrešan ishod (${tw})`);
    if (s === k) errors.push(`penal ${n}: isti strelac i golman`);
    if (goal) expected[s] += gp; else expected[k] += sp;
    for (const p of Object.keys(SIDE)) if (p !== s && p !== k && pick(p) === shot) expected[p] += 1;
    console.log(`  ${n}. [${tw}${tw === 'wind' ? ` ${r.wind > 0 ? '→' : '←'}` : ''}] ${s} (${pick(s)}${shot !== pick(s) ? `→${shot}` : ''}) → ${k} (${pick(k)}): ${r.result.goal ? 'GOL' : 'odbrana'}`);
  }
  if (Object.values(shooters).some((c) => c !== 2)) errors.push(`svako treba da šutira 2 puta: ${JSON.stringify(shooters)}`);
  const got = Object.fromEntries(players.map((p) => [p.name, p.score]));
  console.log('poeni:', JSON.stringify(got), 'očekivano:', JSON.stringify(expected));
  for (const [p, v] of Object.entries(expected)) if (got[p] !== v) errors.push(`${p}: očekivano ${v}, dobijeno ${got[p]}`);

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
