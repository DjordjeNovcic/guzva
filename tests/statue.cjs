// Automatska proba Statue (lažni devicemotion): Mika drži telefon mirno (u ruci — sitno drhtanje),
// Žika ga protrese posle 2,5 s, Đorđe posle 4,5 s, Pera ga spusti na sto (savršeno miran → curi),
// a Lazin telefon posle 9 s prestane da šalje senzore (zaključan ekran) → „nestao“.
//   python3 -m http.server 4180 &
//   node tests/statue.cjs [http://localhost:4180] [folder-za-slike]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const SHOTS = process.argv[3] || null;
// Podrazumevano lokalno; LUDNICA_NET=emu → preko Firebase emulatora
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));

  const host = await context.newPage();
  await host.setViewportSize({ width: 1440, height: 900 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&twist=off&speed=0.4`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');

  const bots = [
    { name: 'Đorđe', outAfter: 4500 },
    { name: 'Mika', outAfter: null },
    { name: 'Žika', outAfter: 2500 },
    { name: 'Pera', outAfter: null, table: true },
    { name: 'Laza', outAfter: null, lockAfter: 9000 },
  ];
  for (const [i, bot] of bots.entries()) {
    bot.page = await context.newPage();
    await bot.page.setViewportSize({ width: 390, height: 844 });
    watch(bot.page, bot.name);
    await bot.page.goto(`${BASE}/?room=${code}${FLAG}`);
    await bot.page.fill('input[name=name]', bot.name);
    await bot.page.locator('.avatar-pick').nth(i + 10).click();
    await bot.page.click('button[type=submit]');
    await bot.page.waitForSelector('.center-card');
  }

  // „Telefoni“: stalni tok senzorskih podataka sa sitnim drhtanjem; __shake = protresi.
  // Ruka uvek malo drhti (ubrzanje ±0,15 m/s², okretanje ±1,5 °/s); telefon na stolu ne drhti nimalo.
  for (const bot of bots) {
    await bot.page.evaluate((table) => {
      window.__shake = false;
      window.__table = table;
      window.__locked = false;
      setInterval(() => {
        if (window.__locked) return;
        const s = window.__shake ? 6 : window.__table ? 0 : 0.3;
        const r = window.__table ? 0 : 3;
        const n = () => (Math.random() - 0.5) * s;
        const w = () => (Math.random() - 0.5) * r;
        window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
          accelerationIncludingGravity: { x: n(), y: 9.8 + n(), z: n() },
          rotationRate: { alpha: w(), beta: w(), gamma: w() },
          interval: 50,
        }));
      }, 50);
    }, !!bot.table);
  }

  await host.click('[data-game=statue]');
  await bots[0].page.click('[data-action=games]');
  await bots[0].page.waitForSelector('.game-chip.on[data-game=statue]');
  await bots[0].page.click('[data-action=start]');

  let finished = false;
  const run = async (bot) => {
    const p = bot.page;
    let round = 0;
    while (!finished) {
      try {
        const label = await p.locator('.statue-phone .round-label').innerText({ timeout: 200 }).catch(() => '');
        const m = label.match(/runda (\d)/i);
        if (m && Number(m[1]) !== round) {
          round = Number(m[1]);
          await p.waitForSelector('.statue-phone:not(.ready)', { timeout: 30000 });
          if (round === 1 && SHOTS && bot.name === 'Mika') await p.screenshot({ path: `${SHOTS}/t2-telefon.png` });
          if (bot.table) {
            await p.waitForSelector('.statue-phone.too-still', { timeout: 15000 });
            if (SHOTS && round === 1) await p.screenshot({ path: `${SHOTS}/t2-telefon-sto.png` });
            await p.waitForSelector('.done.out', { timeout: 15000 });
          }
          if (bot.lockAfter != null) {
            await p.waitForTimeout(bot.lockAfter);
            await p.evaluate(() => { window.__locked = true; });
            await p.waitForSelector('.done.out', { timeout: 15000 });
            await p.evaluate(() => { window.__locked = false; });
          }
          if (bot.outAfter != null) {
            await p.waitForTimeout(bot.outAfter);
            await p.evaluate(() => { window.__shake = true; });
            await p.waitForSelector('.done.out', { timeout: 10000 });
            await p.evaluate(() => { window.__shake = false; });
          }
        }
      } catch (e) { /* ekran se promenio */ }
      await p.waitForTimeout(80);
    }
  };
  const running = bots.map(run);

  if (SHOTS) {
    await host.waitForSelector('.statue-grid');
    await host.waitForSelector('.command.show', { timeout: 30000 });
    await host.waitForSelector('.statue-card.out', { timeout: 30000 });
    await host.waitForTimeout(300);
    await host.screenshot({ path: `${SHOTS}/t1-statua.png` });
    await bots[2].page.screenshot({ path: `${SHOTS}/t3-telefon-prosuo.png` });
    await host.waitForSelector('.game-result', { timeout: 60000 });
    await host.waitForTimeout(1200);
    await host.screenshot({ path: `${SHOTS}/t4-rezultat.png` });
  }

  await host.waitForSelector('.final', { timeout: 180000 });
  finished = true;
  await Promise.all(running);
  await host.waitForTimeout(1200);

  const podium = await host.locator('.podium-spot, .rest li').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('postolje:', podium.join(' | '));
  const score = (name) => Number(podium.find((t) => t.includes(name))?.match(/(-?\d+) p/)?.[1]);
  // Po rundi: Mika izdrži (+3), Laza nadživi troje (najviše +2), Pera dvoje (+2), Đorđe Žiku (+1), Žika 0.  × 3 runde
  const want = { Mika: 9, Laza: 6, Pera: 6, 'Đorđe': 3, 'Žika': 0 };
  for (const [name, pts] of Object.entries(want)) if (score(name) !== pts) errors.push(`${name}: očekivano ${pts}, dobijeno ${score(name)}`);
  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
