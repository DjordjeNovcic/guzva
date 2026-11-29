// Automatska proba Dvoboja: Đorđe igra SENZOROM (lažni deviceorientation događaji),
// Mika i Žika igraju PRSTOM. Žika se u svom prvom dvoboju trgne prerano. Posmatrač se kladi.
//   python3 -m http.server 4180 &
//   node tests/duel.cjs [http://localhost:4180] [folder-za-slike]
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
    { name: 'Đorđe', sensor: true, delay: 150 },
    { name: 'Mika', sensor: false, delay: 300 },
    { name: 'Žika', sensor: false, delay: 250, earlyOnce: true },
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

  const tilt = (page, beta) => page.evaluate((b) => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: b, gamma: 0 })), beta);
  if (bots[0].sensor) await tilt(bots[0].page, 0); // senzor „postoji“, telefon u ruci

  let finished = false;
  const run = async (bot) => {
    let busy = false;
    let holding = false;
    while (!finished) {
      try {
        const p = bot.page;
        if (await p.locator('.bet-zone .throw-target').count()) {
          await p.locator('.bet-zone .throw-target').first().click();
          bot.bets = (bot.bets ?? 0) + 1;
        } else if (await p.locator('.duel-phone:not(.standoff):not(.ready)').count()) {
          if (bot.sensor) await tilt(p, -80);
          else if (!holding) {
            { const vs = p.viewportSize(); await p.mouse.move(vs.width / 2, vs.height * 0.75); }
            await p.mouse.down();
            holding = true;
          }
        } else if (!busy && (await p.locator('[data-duel-signal]').count())) {
          busy = true;
          if (bot.earlyOnce) {
            bot.earlyOnce = false;
            await p.waitForTimeout(300);
            await p.mouse.up();
            holding = false;
          } else {
            // Precizno: u stranici čekamo PUC! pa posle `delay` ms „izvlačimo“.
            await p.evaluate(({ delay, sensor }) => new Promise((resolve) => {
              const tick = () => {
                const zone = document.querySelector('[data-duel-signal]');
                if (!zone) return resolve();
                if (zone.dataset.duelSignal !== 'go') return requestAnimationFrame(tick);
                setTimeout(() => {
                  if (sensor) window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 0, gamma: 0 }));
                  else document.querySelector('.tap-zone')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
                  resolve();
                }, delay);
              };
              tick();
            }), { delay: bot.delay, sensor: bot.sensor });
            if (holding) { await p.mouse.up(); holding = false; }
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
    const line = host.locator('.duel-line');
    if (await line.count()) {
      const text = await line.innerText().catch(() => '');
      const n = await host.locator('.round-label').innerText().catch(() => '');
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
    if (SHOTS && !shot.fake && (await host.locator('.duel-signal.signal-fake').count())) {
      shot.fake = 1;
      await host.screenshot({ path: `${SHOTS}/d2-lazni.png` });
    }
    if (SHOTS && !shot.go && (await host.locator('.duel-signal.signal-go').count())) {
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
