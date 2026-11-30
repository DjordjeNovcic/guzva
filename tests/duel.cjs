// Automatska proba Dvoboja: svi igraju senzorom (lažni deviceorientation događaji, kao pravi telefon — stalno).
// Žika se u svom prvom dvoboju trgne prerano. Posmatrač se kladi.
//   python3 -m http.server 4180 &
//   node tests/duel.cjs [http://localhost:4180] [folder-za-slike]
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
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=0.4`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');

  const bots = [
    { name: 'Đorđe', delay: 150 },
    { name: 'Mika', delay: 300 },
    { name: 'Žika', delay: 250, earlyOnce: true },
  ];
  for (const [i, bot] of bots.entries()) {
    bot.page = await context.newPage();
    await bot.page.setViewportSize({ width: 390, height: 844 });
    watch(bot.page, bot.name);
    await bot.page.goto(`${BASE}/?room=${code}${FLAG}`);
    await bot.page.fill('input[name=name]', bot.name);
    await bot.page.locator('.avatar-pick').nth(i + 1).click();
    await bot.page.click('button[type=submit]');
    await bot.page.waitForSelector('.center-card');
  }

  await host.click('[data-game=duel]');
  await bots[0].page.click('[data-action=games]');
  await bots[0].page.waitForSelector('.game-chip.on[data-game=duel]');
  await bots[0].page.click('[data-action=start]');

  // „Telefon“: senzor javlja nagib stalno (svakih 50 ms); __beta = trenutni nagib.
  for (const b of bots) {
    await b.page.evaluate(() => {
      window.__beta = 0; // telefon u ruci
      setInterval(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: window.__beta, gamma: 0 })), 50);
    });
  }
  const tilt = (page, beta) => page.evaluate((b) => { window.__beta = b; window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: b, gamma: 0 })); }, beta);

  let finished = false;
  const run = async (bot) => {
    let busy = false;
    while (!finished) {
      try {
        const p = bot.page;
        if (await p.locator('.bet-zone .throw-target').count()) {
          await p.locator('.bet-zone .throw-target').first().click();
          bot.bets = (bot.bets ?? 0) + 1;
        } else if (await p.locator('.duel-phone:not(.standoff):not(.ready)').count()) {
          await tilt(p, -80); // telefon u futrolu
        } else if (!busy && (await p.locator('[data-duel-signal]').count())) {
          busy = true;
          if (bot.earlyOnce) {
            bot.earlyOnce = false;
            await p.waitForTimeout(300);
            await tilt(p, -35); // mali trzaj zglobom (−80° → −35°) se NE računa kao pucanj
            await p.waitForTimeout(200);
            await tilt(p, -80);
            await p.waitForTimeout(100);
            await tilt(p, 0); // trgne se pre PUC!
          } else {
            // Precizno: u stranici čekamo PUC! pa posle `delay` ms podižemo telefon.
            await p.evaluate(({ delay }) => new Promise((resolve) => {
              const tick = () => {
                const zone = document.querySelector('[data-duel-signal]');
                if (!zone) return resolve();
                if (zone.dataset.duelSignal !== 'go') return requestAnimationFrame(tick);
                setTimeout(() => {
                  window.__beta = 0;
                  window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 0, gamma: 0 }));
                  resolve();
                }, delay);
              };
              tick();
            }), { delay: bot.delay });
          }
        } else if (busy && !(await p.locator('[data-duel-signal]').count())) {
          busy = false;
        }
      } catch { /* ekran se promenio */ }
      await bot.page.waitForTimeout(50);
    }
  };
  const running = bots.map(run);

  const lines = new Set();
  const shot = {};
  while (!(await host.locator('.final').count())) {
    // Ishod i broj dvoboja čitamo odjednom — inače bi se između dva čitanja mogao promeniti dvoboj.
    const seen = await host.evaluate(() => {
      const line = document.querySelector('.duel-line');
      const label = document.querySelector('.round-label');
      return line ? { text: line.innerText, n: label?.innerText ?? '' } : null;
    }).catch(() => null);
    if (seen) {
      const { text, n } = seen;
      const key = `${n.toLowerCase()} — ${text}`;
      if (text && !lines.has(key)) {
        lines.add(key);
        if (SHOTS && !shot.result) { shot.result = 1; await host.screenshot({ path: `${SHOTS}/d4-rezultat.png` }); }
      }
    }
    if (SHOTS && !shot.pair && (await host.locator('.ready.yes').count())) {
      shot.pair = 1;
      await host.screenshot({ path: `${SHOTS}/d1-par.png` });
      for (const b of bots) await b.page.screenshot({ path: `${SHOTS}/d1-${b.name}.png` });
    }
    if (SHOTS && !shot.fake && (await host.locator(".duel-signal.signal-fake").first().isVisible().catch(() => false))) {
      shot.fake = 1;
      await host.screenshot({ path: `${SHOTS}/d2-lazni.png` });
    }
    if (SHOTS && !shot.go && (await host.locator(".duel-signal.signal-go").first().isVisible().catch(() => false))) {
      shot.go = 1;
      await host.screenshot({ path: `${SHOTS}/d3-puc.png` });
    }
    await host.waitForTimeout(60);
  }
  finished = true;
  await Promise.all(running);
  await host.waitForTimeout(1200);
  if (SHOTS) await host.screenshot({ path: `${SHOTS}/d5-kraj.png` });

  console.log('dvoboji:\n  ' + [...lines].join('\n  '));
  console.log('opklade:', bots.map((b) => `${b.name}=${b.bets ?? 0}`).join(' '));
  const podium = await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('postolje:', podium.join(' | '));

  if (lines.size !== 3) errors.push(`očekivana 3 dvoboja, bilo ih je ${lines.size}`);
  if ([...lines].some((l) => l.includes('Niko'))) errors.push('neki dvoboj je ostao bez pobednika');
  if (![...lines].some((l) => l.includes('trgnuo'))) errors.push('Žikin prerani potez nije kažnjen');
  if (!bots.some((b) => b.bets)) errors.push('niko se nije kladio');
  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
