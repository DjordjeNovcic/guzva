// Automatska proba Kukavice: Đorđe izlazi rano, Mika kasnije, Žika nikad (uvek pukne kod njega).
//   python3 -m http.server 4180 &
//   node tests/chicken.cjs [http://localhost:4180] [folder-za-slike]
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
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&twist=off&speed=0.5`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');

  const bots = [
    { name: 'Đorđe', at: 1 },
    { name: 'Mika', at: 2 },
    { name: 'Žika', at: Infinity },
  ];
  for (const [i, bot] of bots.entries()) {
    bot.page = await context.newPage();
    await bot.page.setViewportSize({ width: 390, height: 844 });
    watch(bot.page, bot.name);
    await bot.page.goto(`${BASE}/?room=${code}${FLAG}`);
    await bot.page.fill('input[name=name]', bot.name);
    await bot.page.locator('.avatar-pick').nth(i + 7).click();
    await bot.page.click('button[type=submit]');
    await bot.page.waitForSelector('.center-card');
  }

  // Igru bira prvi igrač sa telefona.
  await bots[0].page.click('[data-action=games]');
  await bots[0].page.click('.game-chip[data-game=chicken]');
  await host.waitForSelector('.game-card.selected[data-game=chicken]');
  if (SHOTS) await host.screenshot({ path: `${SHOTS}/k1-soba.png` });
  await bots[0].page.click('[data-action=start]');

  let finished = false;
  const taps = [];
  const run = async (bot) => {
    while (!finished) {
      try {
        const el = bot.page.locator('#p-value');
        if (await el.count()) {
          const v = Number(await el.innerText());
          if (v >= bot.at) {
            await bot.page.click('.tap-zone');
            taps.push(`${bot.name}@${v}`);
          }
        }
      } catch { /* ekran se promenio */ }
      await bot.page.waitForTimeout(40);
    }
  };
  const running = bots.map(run);

  if (SHOTS) {
    await host.waitForSelector('.chicken-live');
    await host.waitForFunction(() => Number(document.getElementById('crash-value')?.textContent) >= 2, null, { timeout: 30000 }).catch(() => {});
    await host.screenshot({ path: `${SHOTS}/k2-balon.png` });
    await bots[2].page.screenshot({ path: `${SHOTS}/k2-telefon.png` });
    await host.waitForSelector('.pop-title', { timeout: 60000 });
    await host.waitForTimeout(1200);
    await host.screenshot({ path: `${SHOTS}/k3-puklo.png` });
    await bots[0].page.screenshot({ path: `${SHOTS}/k3-telefon.png` });
  }

  await host.waitForSelector('.final', { timeout: 120000 });
  finished = true;
  await Promise.all(running);
  await host.waitForTimeout(1200);
  if (SHOTS) await host.screenshot({ path: `${SHOTS}/k4-kraj.png` });

  const podium = await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('tapovi:', taps.join(' '));
  console.log('postolje:', podium.join(' | '));
  const zika = podium.find((t) => t.includes('Žika'));
  if (!zika || !/\b0 p\b/.test(zika)) errors.push(`Žika nikad ne izlazi, mora imati 0 poena: ${zika}`);
  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
