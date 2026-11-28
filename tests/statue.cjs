// Automatska proba Statue: Mika drži prst savršeno mirno, Žika posle 2,5 s mrdne prstom,
// Đorđe igra SENZOROM (lažni devicemotion) i posle 4 s protrese telefon.
//   python3 -m http.server 4180 &
//   node tests/statue.cjs [http://localhost:4180] [folder-za-slike]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const SHOTS = process.argv[3] || null;
// Podrazumevano lokalno; GUZVA_NET=emu → preko Firebase emulatora
const FLAG = `&${process.env.GUZVA_NET || 'local'}`;

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));

  const host = await context.newPage();
  await host.setViewportSize({ width: 1440, height: 900 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=0.4`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');

  const bots = [
    { name: 'Đorđe', sensor: true, outAfter: 4000 },
    { name: 'Mika', outAfter: null },
    { name: 'Žika', outAfter: 2500 },
  ];
  for (const [i, bot] of bots.entries()) {
    bot.page = await context.newPage();
    await bot.page.setViewportSize({ width: 390, height: 844 });
    watch(bot.page, bot.name);
    await bot.page.goto(`${BASE}/?room=${code}${FLAG}`);
    await bot.page.fill('input[name=name]', bot.name);
    await bot.page.locator('.avatar-pick').nth(i + 12).click();
    await bot.page.click('button[type=submit]');
    await bot.page.waitForSelector('.center-card');
  }

  // Đorđev „telefon“: stalni tok senzorskih podataka sa sitnim drhtanjem; __shake = protresi.
  await bots[0].page.evaluate(() => {
    window.__shake = false;
    setInterval(() => {
      const s = window.__shake ? 6 : 0.03;
      const n = () => (Math.random() - 0.5) * s;
      window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        accelerationIncludingGravity: { x: n(), y: 9.8 + n(), z: n() },
        rotationRate: { alpha: 0, beta: 0, gamma: 0 },
        interval: 50,
      }));
    }, 50);
  });

  await host.click('[data-game=statue]');
  await bots[0].page.waitForSelector('.game-pick .btn.primary[data-game=statue]');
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
          if (!bot.sensor) { { const vs = p.viewportSize(); await p.mouse.move(vs.width / 2, vs.height * 0.75); await p.mouse.down(); } }
          await p.waitForSelector('.statue-phone:not(.ready)', { timeout: 30000 });
          if (round === 1 && SHOTS && bot.name === 'Mika') await p.screenshot({ path: `${SHOTS}/t2-telefon.png` });
          if (bot.outAfter != null) {
            await p.waitForTimeout(bot.outAfter);
            if (bot.sensor) {
              await p.evaluate(() => { window.__shake = true; });
              await p.waitForSelector('.done.out', { timeout: 10000 });
              await p.evaluate(() => { window.__shake = false; });
            } else {
              for (let i = 0; i < 30 && !(await p.locator('.done.out').count()); i++) await p.mouse.move(p.viewportSize().width / 2 + (i % 2 ? 25 : -25), p.viewportSize().height * 0.75);
            }
          }
          if (!bot.sensor) {
            await p.waitForSelector('.tap-zone.result', { timeout: 60000 });
            await p.mouse.up();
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
    await host.waitForTimeout(400);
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

  const podium = await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('postolje:', podium.join(' | '));
  const score = (name) => Number(podium.find((t) => t.includes(name))?.match(/(-?\d+) p/)?.[1]);
  // Po rundi: Mika izdrži (3 − 1 + 2 = 4), Đorđe nadživi Žiku (1), Žika 0.  × 3 runde
  if (score('Mika') !== 12) errors.push(`Mika: očekivano 12, dobijeno ${score('Mika')}`);
  if (score('Đorđe') !== 3) errors.push(`Đorđe: očekivano 3, dobijeno ${score('Đorđe')}`);
  if (score('Žika') !== 0) errors.push(`Žika: očekivano 0, dobijeno ${score('Žika')}`);
  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
