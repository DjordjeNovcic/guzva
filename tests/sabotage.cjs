// Automatska proba Sabotëra: 3 igrača, svako je jednom sabotër. Igrači rešavaju zadatke
// (čitaju tačan odgovor sa TV-a), sabotër stalno sabotira, Đorđe i Mika glasaju tačno.
//   python3 -m http.server 4180 &
//   node tests/sabotage.cjs [http://localhost:4180] [folder-za-slike]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const SHOTS = process.argv[3] || null;
// GUZVA_NET=emu → probe idu preko Firebase emulatora umesto lokalnog kanala
const FLAG = process.env.GUZVA_NET ? `&${process.env.GUZVA_NET}` : '';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));

  const host = await context.newPage();
  await host.setViewportSize({ width: 1440, height: 900 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&speed=0.5`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');

  const bots = [{ name: 'Đorđe', smart: true }, { name: 'Mika', smart: true }, { name: 'Žika' }];
  for (const [i, bot] of bots.entries()) {
    bot.page = await context.newPage();
    await bot.page.setViewportSize({ width: 390, height: 844 });
    watch(bot.page, bot.name);
    await bot.page.goto(`${BASE}/?room=${code}${FLAG}`);
    await bot.page.fill('input[name=name]', bot.name);
    await bot.page.locator('.avatar-pick').nth(i + 8).click();
    await bot.page.click('button[type=submit]');
    await bot.page.waitForSelector('.center-card');
  }

  // Sa 2 igrača Sabotër ne sme da krene: proveravamo minimum na glavnom ekranu.
  await host.click('[data-game=sabotage]');
  await host.waitForSelector('[data-action=start]:not([disabled])');
  await bots[0].page.click('[data-action=start]');

  const round = async () => Number((await host.locator('.round-label').innerText().catch(() => '')).match(/(\d)\//)?.[1] ?? 0);
  const saboteurs = {};
  const seenFx = new Set();
  let sabotages = 0;
  let finished = false;

  const tap = (page, selector) => page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    return true;
  }, selector);

  const run = async (bot) => {
    const p = bot.page;
    let lastSab = 0;
    let n = 0;
    while (!finished) {
      try {
        if (await p.locator('.sab-phone.secret.evil').count()) saboteurs[await round()] = bot.name;
        const fx = await p.locator('.sab-phone.tasks').getAttribute('class', { timeout: 50 }).catch(() => null);
        const m = fx?.match(/fx-(\w+)/);
        if (m && m[1] !== 'none') seenFx.add(m[1]);

        if (await p.locator('.sab-phone.powers').count()) {
          if (Date.now() - lastSab > 1300) {
            const powers = ['freeze', 'shuffle', 'shrink', 'flip'];
            await tap(p, `[data-sab=power][data-v=${powers[n % 4]}]`);
            const targets = await p.locator('[data-sab=target]').count();
            if (await tap(p, `[data-sab=target]:nth-of-type(${(n % targets) + 1})`)) { sabotages++; n++; }
            lastSab = Date.now();
          }
        } else if (await p.locator('.color-btn').count()) {
          const answer = await host.locator('.sab-word').getAttribute('data-answer', { timeout: 100 }).catch(() => null);
          if (answer) await tap(p, `.color-btn.c-${answer}`);
        } else if (await p.locator('[data-sab=vote]').count()) {
          const sab = saboteurs[await round()];
          const mine = sab && bot.smart && sab !== bot.name ? sab : null;
          const options = p.locator('[data-sab=vote]');
          let target = 0;
          if (mine) {
            const names = await options.locator('.name').allInnerTexts();
            target = Math.max(0, names.indexOf(mine));
          }
          await tap(p, `[data-sab=vote]:nth-of-type(${target + 1})`);
        }
      } catch { /* ekran se promenio */ }
      await p.waitForTimeout(70);
    }
  };
  const running = bots.map(run);

  const reveals = [];
  const shot = {};
  while (!(await host.locator('.final').count())) {
    if (SHOTS && !shot.task && (await host.locator('.sab-alert:not(.empty)').count())) {
      shot.task = 1;
      await host.screenshot({ path: `${SHOTS}/x1-zadatak.png` });
      for (const b of bots) await b.page.screenshot({ path: `${SHOTS}/x1-${b.name}.png` });
    }
    if (await host.locator('.sab-unmask').count()) {
      const r = await round();
      if (!reveals[r]) {
        const who = (await host.locator('.sab-unmask').innerText()).replace(/[^\p{L}]/gu, '');
        const caught = await host.locator('h1.caught').count();
        reveals[r] = { who, caught: !!caught };
        if (SHOTS && !shot.reveal) { shot.reveal = 1; await host.waitForTimeout(900); await host.screenshot({ path: `${SHOTS}/x2-otkrivanje.png` }); }
      }
    }
    await host.waitForTimeout(80);
  }
  finished = true;
  await Promise.all(running);

  console.log('saboteri (telefoni):', JSON.stringify(saboteurs));
  console.log('otkriveno na TV-u:', JSON.stringify(reveals.filter(Boolean)));
  console.log('sabotaža poslato:', sabotages, '| efekti viđeni:', [...seenFx].join(', '));
  const podium = await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('postolje:', podium.join(' | '));

  for (let r = 1; r <= 3; r++) {
    if (!reveals[r]) errors.push(`runda ${r} nije otkrivena`);
    else if (reveals[r].who !== saboteurs[r]) errors.push(`runda ${r}: TV kaže ${reveals[r].who}, telefon je rekao ${saboteurs[r]}`);
  }
  if (new Set(Object.values(saboteurs)).size !== 3) errors.push('svako treba da bude sabotër tačno jednom');
  if (seenFx.size < 2) errors.push(`premalo vrsta sabotaže viđeno na telefonima: ${[...seenFx]}`);
  // Kad sabotira Žika, Đorđe i Mika ga pogode → uhvaćen.
  const zr = Object.entries(saboteurs).find(([, n]) => n === 'Žika')?.[0];
  if (zr && !reveals[zr]?.caught) errors.push('Žika je trebalo da bude uhvaćen');
  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
