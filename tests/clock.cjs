// Automatska proba Unutrašnjeg sata (klasičan raspored, bez preokreta): Đorđe staje tačno, Mika kasni 0,55 s,
// Žika u 1. rundi zaboravi da stane, posle žuri 1,5 s. (Preokreti: tests/twists-a.cjs clock)
//   python3 -m http.server 4180 &
//   node tests/clock.cjs [http://localhost:4180] [folder-za-slike]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const SHOTS = process.argv[3] || null;
// Podrazumevano lokalno; LUDNICA_NET=emu → preko Firebase emulatora
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;
const TARGETS = [5000, 10000, 7500, 12000, 10000];

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));

  const host = await context.newPage();
  await host.setViewportSize({ width: 1440, height: 900 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&autoready&clockfixed&twist=off&only&speed=0.4`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');

  const bots = [
    { name: 'Đorđe', off: () => 0 },
    { name: 'Mika', off: () => 550 },
    { name: 'Žika', off: (round) => (round === 1 ? null : -1500) },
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

  await host.click('[data-game=clock]');
  await bots[0].page.click('[data-action=games]');
  await bots[0].page.waitForSelector('.game-chip.on[data-game=clock]');
  await bots[0].page.click('[data-action=start]');

  const play = async (bot) => {
    for (let round = 1; round <= TARGETS.length; round++) {
      const off = bot.off(round);
      // Tajming merimo u samoj stranici (čim se sat pojavi), da kašnjenje Playwright-a ne kvari rezultat.
      await bot.page.evaluate(({ round, wait }) => new Promise((resolve) => {
        const check = () => {
          const zone = document.querySelector('.clock-phone:not(.ready)');
          if (zone && zone.querySelector('.round-label')?.textContent.includes(`Runda ${round}/`)) {
            if (wait == null) return resolve();
            const t0 = performance.now();
            const fire = () => {
              if (performance.now() - t0 < wait) return requestAnimationFrame(fire);
              document.querySelector('.tap-zone').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
              resolve();
            };
            return requestAnimationFrame(fire);
          }
          return requestAnimationFrame(check);
        };
        check();
      }), { round, wait: off == null ? null : TARGETS[round - 1] + off });
    }
  };
  const playing = Promise.all(bots.map(play));

  if (SHOTS) {
    await host.waitForSelector('.clock-live .clock-goal');
    await host.screenshot({ path: `${SHOTS}/s1-spremi.png` });
    await host.waitForSelector('.css-clock .clk-run');
    await host.waitForTimeout(1200);
    // Sat na TV-u je čist CSS: posle ~1,2 s mora da pokazuje oko „1,2 s“.
    const shown = await host.evaluate(() => getComputedStyle(document.querySelector('.css-clock .clk-run'), '::before').content);
    console.log('sat na TV-u posle 1,2 s:', shown);
    await host.screenshot({ path: `${SHOTS}/s2-sat.png` });
    await bots[1].page.screenshot({ path: `${SHOTS}/s2-telefon.png` });
    await host.waitForSelector('.css-clock .clk-hid', { state: 'visible' });
    await host.screenshot({ path: `${SHOTS}/s3-skriven.png` });
    await host.waitForSelector('.timeline', { timeout: 60000 });
    await host.waitForTimeout(1500);
    await host.screenshot({ path: `${SHOTS}/s4-rezultat.png` });
    await bots[0].page.screenshot({ path: `${SHOTS}/s4-telefon.png` });
  }

  await playing;
  await host.waitForSelector('.final', { timeout: 90000 });
  await host.waitForTimeout(1200);
  if (SHOTS) await host.screenshot({ path: `${SHOTS}/s5-kraj.png` });

  const podium = await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('postolje:', podium.join(' | '));
  const score = (name) => Number(podium.find((t) => t.includes(name))?.match(/(-?\d+) p/)?.[1]);
  // Tolerancija raste sa ciljem (5 s: ±0,25/±0,65 … 12 s: ±0,39/±1,0).
  // Đorđe (tačno): 5 × (2 + 1) = 15 ; Mika (0,55 s): 5 × 1 = 5 ; Žika (1,5 s): 0
  if (!(score('Đorđe') >= 14 && score('Đorđe') <= 15)) errors.push(`Đorđe je trebalo da ima ~15, ima ${score('Đorđe')}`);
  if (!(score('Mika') >= 4 && score('Mika') <= 5)) errors.push(`Mika je trebalo da ima ~5, ima ${score('Mika')}`);
  if (!(score('Žika') <= 1)) errors.push(`Žika je trebalo da ima 0, ima ${score('Žika')}`);
  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
