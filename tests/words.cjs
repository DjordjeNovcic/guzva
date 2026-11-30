// Automatska proba „Najduža reč“ (2 runde): Đorđe uvek pošalje najdužu moguću reč (bot je nađe u rečniku),
// Mika pošalje kraću pravu reč, a Žika prvo izmišljenu reč (mora biti odbijena), pa pravu od 2–3 slova.
// Na kraju: rečnik ne stigne — igra mora da se završi sa porukom (ne sme da zaglavi).
//   python3 -m http.server 4180 &
//   node tests/words.cjs [http://localhost:4180] [folder-za-slike]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://localhost:4180';
const SHOTS = process.argv[3] || null;
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;
const WORDS = fs.readFileSync(path.join(__dirname, '..', 'vendor', 'words-sr.txt'), 'utf8').split('\n').filter(Boolean);

const counts = (letters) => letters.reduce((c, l) => ({ ...c, [l]: (c[l] ?? 0) + 1 }), {});
const fits = (w, c) => { const u = {}; for (const l of w) { u[l] = (u[l] ?? 0) + 1; if (u[l] > (c[l] ?? 0)) return false; } return true; };
const formable = (letters) => { const c = counts(letters); return WORDS.filter((w) => fits(w, c)).sort((a, b) => b.length - a.length); };

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));

  const host = await context.newPage();
  await host.setViewportSize({ width: 1440, height: 900 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=0.25`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');

  const bots = [{ name: 'Đorđe' }, { name: 'Mika' }, { name: 'Žika' }];
  for (const [i, bot] of bots.entries()) {
    bot.page = await context.newPage();
    await bot.page.setViewportSize({ width: 390, height: 844 });
    watch(bot.page, bot.name);
    await bot.page.goto(`${BASE}/?room=${code}${FLAG}`);
    await bot.page.fill('input[name=name]', bot.name);
    await bot.page.locator('.avatar-pick').nth(i + 6).click();
    await bot.page.click('button[type=submit]');
    await bot.page.waitForSelector('.center-card');
  }
  await host.click('[data-game=words]');
  await host.click('[data-action=start]');

  // Složi reč tapkanjem pločica (svaka pločica jednom), pa „Pošalji“.
  const typeWord = async (page, word) => {
    const used = new Set();
    for (const ch of word) {
      const tiles = await page.locator('.phone-tiles .tile').allInnerTexts();
      const idx = tiles.findIndex((t, i) => t.toLowerCase() === ch && !used.has(i));
      if (idx < 0) throw new Error(`nema slova ${ch}`);
      used.add(idx);
      await page.locator('.phone-tiles .tile').nth(idx).click();
    }
    await page.click('[data-w=send]');
  };

  const expected = { Đorđe: 0, Mika: 0, Žika: 0 };
  for (let round = 1; round <= 2; round++) {
    await bots[0].page.waitForSelector(`.words-phone .round-label:text-matches("Runda ${round}/2", "i")`, { timeout: 30000 });
    const letters = (await bots[0].page.locator('.phone-tiles .tile').allInnerTexts()).map((t) => t.toLowerCase());
    const all = formable(letters);
    const longest = all[0];
    const mid = all.find((w) => w.length <= longest.length - 2 && w.length >= 3) ?? all[all.length - 1];
    const short = all.find((w) => w.length === 2 || w.length === 3) ?? mid;
    const fake = [...letters].slice(0, 6).join(''); // gotovo sigurno nije reč
    if (WORDS.includes(fake)) errors.push('test: izmišljena reč je slučajno prava');

    await typeWord(bots[0].page, longest);
    await typeWord(bots[1].page, mid);
    await typeWord(bots[2].page, fake);
    await bots[2].page.waitForSelector('.word-feedback.bad', { timeout: 5000 });
    await typeWord(bots[2].page, short);
    await bots[2].page.waitForSelector('.word-feedback.ok', { timeout: 5000 });
    if (SHOTS && round === 1) {
      await host.screenshot({ path: `${SHOTS}/w1-tabla.png` });
      await bots[1].page.screenshot({ path: `${SHOTS}/w1-telefon.png` });
    }
    // Poeni po dužini u odnosu na ostale: najduža 3, druga po dužini 2, treća 1 (iste dužine = isti poeni).
    const lens = [...new Set([longest.length, mid.length, short.length])].sort((a, b) => b - a);
    const pts = (w) => [3, 2][lens.indexOf(w.length)] ?? 1;
    expected['Đorđe'] += pts(longest);
    expected.Mika += pts(mid);
    expected['Žika'] += pts(short);
    console.log(`runda ${round}: slova ${letters.join('').toUpperCase()} · Đorđe ${longest} · Mika ${mid} · Žika ${fake}✗ → ${short}`);
    if (SHOTS && round === 1) {
      await host.waitForSelector('.longest', { timeout: 30000 });
      await host.waitForTimeout(1000);
      await host.screenshot({ path: `${SHOTS}/w2-rezultat.png` });
    }
  }
  await host.waitForSelector('.final', { timeout: 60000 });
  await host.waitForTimeout(800);
  const podium = await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('postolje:', podium.join(' | '), '| očekivano:', JSON.stringify(expected));
  for (const [name, pts] of Object.entries(expected)) {
    const got = Number(podium.find((t) => t.includes(name))?.match(/(-?\d+) p/)?.[1]);
    if (got !== pts) errors.push(`${name}: očekivano ${pts}, dobijeno ${got}`);
  }
  // Rečnik ne stiže (pukla veza): igra ne sme da zaglavi — poruka, pa kraj igre.
  {
    const ctx2 = await browser.newContext();
    await ctx2.route('**/vendor/words-*.txt', (route) => route.abort());
    const h = await ctx2.newPage();
    h.on('pageerror', (e) => errors.push(`host2: ${e.message}`));
    await h.goto(`${BASE}/?host${FLAG}&autoready&only&speed=0.25`);
    const code2 = (await h.locator('.room-code').innerText()).replace(/\s/g, '');
    for (const [i, name] of ['A', 'B'].entries()) {
      const p = await ctx2.newPage();
      await p.goto(`${BASE}/?room=${code2}${FLAG}`);
      await p.fill('input[name=name]', name);
      await p.locator('.avatar-pick').nth(i + 2).click();
      await p.click('button[type=submit]');
      await p.waitForSelector('.center-card');
    }
    await h.click('[data-game=words]');
    await h.click('[data-action=start]');
    await h.waitForSelector('.game-intro:has-text("Rečnik")', { timeout: 20000 }).catch(() => errors.push('bez rečnika: nema poruke'));
    await h.waitForSelector('.final', { timeout: 20000 }).catch(() => errors.push('bez rečnika: igra je zaglavila'));
    console.log('bez rečnika: poruka i kraj igre ✔');
    await ctx2.close();
  }
  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
