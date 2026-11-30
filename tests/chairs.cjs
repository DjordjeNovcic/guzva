// Proba Muzičkih stolica: Žika tapne dok muzika svira (ispada odmah), a ostali sedaju
// različitom brzinom (Đorđe najbrži, Mika srednji, Ana najsporija).
// Očekivano: Ana ispada prva na stolicama, pa Mika; Đorđe pobeđuje.
// Poeni: +1 za svaku rundu na stolici, pobednik još +3 → Đorđe 5, Mika 1, Ana 0, Žika 0.
// Preokreti: drugi argument (npr. „freeze,double“) se nameće redom po rundama; bez njega ?twist=off.
// ✌️ Dupli tap: bot tapne onoliko puta koliko ekran traži (data-need).
//   node tests/chairs.cjs [http://localhost:4180] [preokreti]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;
const TWIST = process.argv[3] || 'off';
const DELAY = { 'Đorđe': 80, Mika: 450, Ana: 1000, 'Žika': 0 };

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const host = await context.newPage();
  host.on('pageerror', (e) => errors.push(`host: ${e.message}`));
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=0.6&twist=${TWIST}`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');
  const bots = [];
  for (const [i, name] of Object.keys(DELAY).entries()) {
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
  await host.click('[data-game=chairs]');
  await host.click('[data-action=start]');
  // Koje faze je tabla pokazala (da proverimo da su preokreti stvarno odigrani).
  await host.evaluate(() => {
    window.__seen = new Set();
    new MutationObserver(() => { const el = document.querySelector('.chairs-live'); if (el) { el.classList.forEach((c) => window.__seen.add(c)); window.__seen.add(`tw-${el.dataset.twist}`); } })
      .observe(document.body, { childList: true, subtree: true, attributes: true });
  });

  let done = false;
  let sawFakeOrMusic = false;
  const play = async ({ name, page }) => {
    let early = name === 'Žika';
    let lastSit = null;
    while (!done) {
      try {
        if (early && (await page.locator('.chairs-phone.music').count())) {
          sawFakeOrMusic = true;
          await page.locator('.chairs-phone').click();
          early = false;
        }
        const sit = page.locator('.chairs-phone.sit');
        if (await sit.count()) {
          const key = await page.locator('.round-label').count(); // novi ekran
          if (lastSit !== key + (await sit.innerText())) {
            await page.waitForTimeout(DELAY[name]);
            const need = Number(await sit.getAttribute('data-need').catch(() => 1)) || 1;
            for (let k = 0; k < need; k++) await page.locator('.chairs-phone.sit').click({ timeout: 1000 }).catch(() => {});
            lastSit = key + 'sat';
          }
        } else lastSit = null;
      } catch { /* ekran se promenio */ }
      await page.waitForTimeout(40);
    }
  };
  const running = bots.map(play);
  await host.waitForSelector('.final', { timeout: 180000 });
  done = true;
  await Promise.all(running);

  const podium = await host.locator('.podium-spot, .rest li').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('postolje:', podium.join(' | '));
  const got = {};
  for (const t of podium) for (const n of Object.keys(DELAY)) if (t.includes(n)) got[n] = Number(t.match(/(-?\d+) p/)?.[1]);
  const expected = { 'Đorđe': 5, Mika: 1, Ana: 0, 'Žika': 0 };
  console.log('poeni:', JSON.stringify(got), 'očekivano:', JSON.stringify(expected));
  if (!sawFakeOrMusic) errors.push('Žika nije stigao da tapne dok muzika svira');
  const seen = await host.evaluate(() => [...window.__seen]);
  for (const tw of TWIST === 'off' ? [] : TWIST.split(',')) if (!seen.includes(`tw-${tw}`)) errors.push(`preokret ${tw} se nije video`);
  if (TWIST.includes('freeze') && !seen.includes('freeze')) errors.push('nije bilo faze „zamrzni“');
  if (TWIST.includes('tease') && !seen.includes('tease')) errors.push('nije bilo lažnog „SEDI?“');
  console.log('faze:', seen.join(' '));
  for (const [n, v] of Object.entries(expected)) if (got[n] !== v) errors.push(`${n}: očekivano ${v}, dobijeno ${got[n]}`);

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
