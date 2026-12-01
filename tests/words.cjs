// Automatska proba „Najduža reč“ (2 runde): Đorđe uvek pošalje najdužu moguću reč (bot je nađe u rečniku),
// Mika pošalje kraću pravu reč, a Žika prvo izmišljenu reč (mora biti odbijena), pa pravu od 2–3 slova.
// Na kraju: rečnik ne stigne — igra mora da se završi sa porukom (ne sme da zaglavi).
// Partije: klasika (?twist=off), pa nametnuti preokreti (kratke reči, zlatno slovo, svako svoja slova…).
// Broj rundi je nasumičan (2–3), pa ga proba čita sa ekrana.
//   python3 -m http.server 4180 &
//   node tests/words.cjs [http://localhost:4180] [folder-za-slike]
//   TWIST=drip,min node tests/words.cjs …   → klasika zamenjena ovim preokretima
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

async function game(browser, TWIST, errors) {
  console.log(`--- partija: twist=${TWIST}`);
  const context = await browser.newContext();
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));

  const host = await context.newPage();
  await host.setViewportSize({ width: 1440, height: 900 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=0.25&twist=${TWIST}`);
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
  const rounds = Number((await bots[0].page.waitForSelector('.words-phone .round-label', { timeout: 30000 }).then((e) => e.innerText())).match(/\/(\d+)/)[1]);
  if (rounds < 2 || rounds > 3) errors.push(`rundi: ${rounds}`);
  const seen = new Set();
  for (let round = 1; round <= rounds; round++) {
    await bots[0].page.waitForSelector(`.words-phone .round-label:text-matches("Runda ${round}/", "i")`, { timeout: 30000 });
    const ph = bots[0].page.locator('.words-phone');
    const rule = { twist: await ph.getAttribute('data-twist'), gold: await ph.getAttribute('data-gold'), start: await ph.getAttribute('data-start'), min: Number(await ph.getAttribute('data-min')) };
    seen.add(rule.twist);
    if (rule.twist === 'drip') await bots[0].page.waitForFunction(() => !document.querySelector('.phone-tiles .ghost'), null, { timeout: 60000 });
    const ok = (w) => w.length >= rule.min && (!rule.gold || w.includes(rule.gold)) && (!rule.start || w.startsWith(rule.start));
    // Svako čita SVOJA slova (u „svako svoja slova“ su različita).
    const plan = [];
    for (const b of bots) {
      const letters = (await b.page.locator('.phone-tiles .tile').allInnerTexts()).map((t) => t.toLowerCase());
      if (letters.length < 11 || letters.length > 15) errors.push(`runda ${round}: ${letters.length} slova`);
      plan.push({ b, letters, all: formable(letters).filter(ok) });
    }
    if (rule.twist === 'own' && new Set(plan.map((x) => x.letters.slice().sort().join(''))).size < 2) errors.push(`runda ${round}: svako svoja slova, a ista su`);
    const [P0, P1, P2] = plan;
    const fake = [...P2.letters].slice(0, 6).join(''); // gotovo sigurno nije reč
    if (WORDS.includes(fake)) errors.push('test: izmišljena reč je slučajno prava');
    let words; // šta ko šalje
    if (rule.twist === 'short') {
      // Kratke reči: broji se koliko različitih — Đorđe 3, Mika 2, Žika 1.
      const pool = P0.all.slice().reverse();
      words = [pool.slice(0, 3), pool.slice(3, 5), [pool[5] ?? pool[0]]];
    } else {
      const longest = P0.all[0];
      const mid = P1.all.find((w) => w.length <= longest.length - 2 && w.length >= Math.max(3, rule.min)) ?? P1.all[P1.all.length - 1];
      const short = P2.all.find((w) => w.length <= 3) ?? P2.all[P2.all.length - 1];
      words = [[longest], [mid], [short]];
    }
    for (const w of words[0]) await typeWord(P0.b.page, w);
    for (const w of words[1]) await typeWord(P1.b.page, w);
    await typeWord(P2.b.page, fake);
    await P2.b.page.waitForSelector('.word-feedback.bad', { timeout: 5000 });
    for (const w of words[2]) await typeWord(P2.b.page, w);
    await P2.b.page.waitForSelector('.word-feedback.ok', { timeout: 5000 });
    if (SHOTS && round === 1) {
      await host.screenshot({ path: `${SHOTS}/w1-tabla-${TWIST}.png` });
      await bots[1].page.screenshot({ path: `${SHOTS}/w1-telefon-${TWIST}.png` });
    }
    // Poeni u odnosu na ostale: najbolji 3, drugi 2, treći 1 (isto = isti poeni).
    const val = (ws) => (rule.twist === 'short' ? new Set(ws).size : Math.max(...ws.map((w) => w.length)));
    const vals = words.map(val);
    const levels = [...new Set(vals)].sort((a, b) => b - a);
    bots.forEach((b, i) => { expected[b.name] += [3, 2][levels.indexOf(vals[i])] ?? 1; });
    console.log(`runda ${round} (${rule.twist}${rule.gold ? ` ★${rule.gold}` : ''}${rule.start ? ` →${rule.start}` : ''}${rule.min > 2 ? ` ≥${rule.min}` : ''}): slova ${P0.letters.join('').toUpperCase()} · ${words.map((w) => w.join('+')).join(' · ')} (Žika ${fake}✗)`);
    if (SHOTS && round === 1) {
      await host.waitForSelector('.words-result', { timeout: 90000 });
      await host.waitForTimeout(3500);
      await host.screenshot({ path: `${SHOTS}/w2-rezultat-${TWIST}.png` });
    }
  }
  const forced = TWIST === 'off' ? [] : TWIST.split(',');
  for (const t of forced.slice(0, rounds)) if (!seen.has(t)) errors.push(`preokret ${t} se nije desio`);
  if (TWIST === 'off' && [...seen].some((t) => t !== 'classic')) errors.push(`twist=off, a bilo je: ${[...seen]}`);
  await host.waitForSelector('.final', { timeout: 60000 });
  await host.waitForTimeout(800);
  const podium = await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('postolje:', podium.join(' | '), '| očekivano:', JSON.stringify(expected));
  for (const [name, pts] of Object.entries(expected)) {
    const got = Number(podium.find((t) => t.includes(name))?.match(/(-?\d+) p/)?.[1]);
    if (got !== pts) errors.push(`${name}: očekivano ${pts}, dobijeno ${got}`);
  }
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const runs = process.env.TWIST ? [process.env.TWIST] : ['off', 'short,gold,own', 'start,drip,min', 'without'];
  for (const t of runs) await game(browser, t, errors);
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
