// Automatske probe za igre sa pitanjima, glasanjem i crtanjem. Tri bota sa poznatim ponašanjem,
// pa poeni moraju tačno da se slože.
//   python3 -m http.server 4180 &
//   node tests/social.cjs <igra> [http://localhost:4180] [folder-za-slike]
//   igra: liar | sheep | closest | who | imposter | memory | draw | all
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const GAME = process.argv[2] || 'all';
const BASE = process.argv[3] || 'http://localhost:4180';
const SHOTS = process.argv[4] || null;
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;
const src = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'games', f), 'utf8');
const norm = (t) => String(t).toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Tačni odgovori iz samih fajlova igara.
const LIAR = Object.fromEntries([...src('liar.js').matchAll(/^\s*\['(.+?)', '(.+?)'(?:, '.+?')?\],?$/gm)].map((m) => [m[1], m[2]]));
const CLOSEST = Object.fromEntries([...src('closest.js').matchAll(/\['(.+?)', (\d+)\]/g)].map((m) => [m[1], Number(m[2])]));

async function setup(game, browser) {
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  const host = await context.newPage();
  await host.setViewportSize({ width: 1440, height: 900 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=0.3`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');
  const bots = [];
  for (const [i, name] of ['Đorđe', 'Mika', 'Žika'].entries()) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 390, height: 844 });
    watch(page, name);
    await page.goto(`${BASE}/?room=${code}${FLAG}`);
    await page.fill('input[name=name]', name);
    await page.locator('.avatar-pick').nth(i + 1).click();
    await page.click('button[type=submit]');
    await page.waitForSelector('.center-card');
    bots.push({ name, page });
  }
  await host.click(`[data-game=${game}]`);
  await host.click('[data-action=start]');
  return { host, bots, errors };
}

const send = async (page, form, text) => {
  await page.fill(`form[data-form=${form}] input`, String(text));
  await page.press(`form[data-form=${form}] input`, 'Enter');
};
const roundOf = async (page) => Number((await page.locator('.round-label').first().innerText().catch(() => '')).match(/(\d+)\//)?.[1] ?? 0);
const podium = async (host) => Object.fromEntries((await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' '))))
  .map((t) => [t.match(/Đorđe|Mika|Žika/)?.[0], Number(t.match(/(-?\d+) p/)?.[1])]));

const scenarios = {
  // Đorđe glasa istinu, Mika poveruje Đorđu, Žika Miki; Žika prvo pokuša da pošalje istinu (odbija se).
  // Svi odgovori se na ekranu prikazuju isto (mala slova, bez kvačica) — tekst za klik se računa istom funkcijom.
  async liar({ host, bots, errors }) {
    for (let r = 1; r <= 4; r++) {
      const tag = 'ABCD'[r - 1];
      await bots[0].page.waitForSelector(`form[data-form=g-lie]`, { timeout: 30000 });
      const q = (await bots[0].page.locator('.talk-phone h2').innerText()).trim();
      if (!LIAR[q]) errors.push(`nema odgovora za: ${q}`);
      await send(bots[2].page, 'g-lie', LIAR[q]);
      await bots[2].page.waitForSelector('.error', { timeout: 5000 }).catch(() => errors.push(`runda ${r}: istina nije odbijena`));
      if (/^\d+$/.test(LIAR[q])) {
        const words = ['nula', 'jedan', 'dva', 'tri', 'četiri', 'pet', 'šest', 'sedam', 'osam', 'devet', 'deset', 'jedanaest'];
        if (words[LIAR[q]]) {
          await send(bots[2].page, 'g-lie', words[LIAR[q]]);
          await bots[2].page.waitForSelector('form[data-form=g-lie]', { timeout: 3000 }).catch(() => errors.push(`runda ${r}: „${words[LIAR[q]]}“ nije odbijeno`));
        }
      }
      await send(bots[0].page, 'g-lie', `Đorđeva laž ${tag}`);
      await send(bots[1].page, 'g-lie', `Mikina izmišljotina ${tag}`);
      await send(bots[2].page, 'g-lie', `Žikina bajka ${tag}`);
      const shown = (t) => bots[0].page.evaluate(async (x) => (await import('/js/games/liar.js')).shown(x), t);
      for (const [i, target] of [[0, LIAR[q]], [1, `Đorđeva laž ${tag}`], [2, `Mikina izmišljotina ${tag}`]]) {
        const p = bots[i].page;
        await p.waitForSelector('[data-g=vote]', { timeout: 20000 });
        const label = await shown(target);
        await p.locator('[data-g=vote]', { hasText: label }).first().click();
      }
      if (SHOTS && r === 1) { await host.waitForSelector('.answer-list.reveal'); await host.waitForTimeout(500); await host.screenshot({ path: `${SHOTS}/s-liar.png` }); }
      await host.waitForSelector('.answer-list.reveal', { timeout: 20000 });
    }
    // Đorđe: istina +2 i Mika mu poveruje +1 ; Mika: Žika mu poveruje +1 ; Žika: 0
    return { 'Đorđe': 4 * 3, Mika: 4 * 1, 'Žika': 0 };
  },

  // Đorđe i Mika napišu „isto“ (različit padež, ćirilica, greška u kucanju) → grupa; Žika prvo pošalje emoji (odbija se).
  async sheep({ host, bots, errors }) {
    const same = [['Pljeskavica', 'пљескавицу'], ['Pica', 'pica!'], ['Ćevapi', 'cevapii'], ['Burek', 'бурек']];
    for (let r = 1; r <= 4; r++) {
      await bots[0].page.waitForSelector('form[data-form=g-answer]', { timeout: 30000 });
      await send(bots[2].page, 'g-answer', '🍕🍕');
      await bots[2].page.waitForSelector('.error', { timeout: 5000 }).catch(() => errors.push(`runda ${r}: emoji nije odbijen`));
      await send(bots[0].page, 'g-answer', same[r - 1][0]);
      await send(bots[1].page, 'g-answer', same[r - 1][1]);
      await send(bots[2].page, 'g-answer', 'Sarma');
      await host.waitForSelector('.groups', { timeout: 20000 });
      if (SHOTS && r === 1) { await host.waitForTimeout(700); await host.screenshot({ path: `${SHOTS}/s-sheep.png` }); }
      await bots[0].page.waitForSelector('form[data-form=g-answer], .final', { timeout: 30000 }).catch(() => {});
      await host.waitForSelector(`.round-label:text-matches("Runda ${r + 1}/", "i"), .final`, { timeout: 30000 });
    }
    return { 'Đorđe': 12, Mika: 12, 'Žika': -4 };
  },

  async closest({ host, bots }) {
    for (let r = 1; r <= 5; r++) {
      await bots[0].page.waitForSelector('form[data-form=g-num]', { timeout: 30000 });
      const q = (await bots[0].page.locator('.talk-phone h2').innerText()).trim();
      const a = CLOSEST[q];
      await send(bots[0].page, 'g-num', a);
      // srpski zapis: tačka razdvaja hiljade („1.234“ = 1234)
      await send(bots[1].page, 'g-num', String(Math.round(a * 1.1) + 1).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
      await send(bots[2].page, 'g-num', a * 2 + 5);
      await host.waitForSelector('.answer-big', { timeout: 20000 });
      if (SHOTS && r === 1) { await host.waitForTimeout(700); await host.screenshot({ path: `${SHOTS}/s-closest.png` }); }
      await host.waitForSelector(`.round-label:text-matches("Runda ${r + 1}/", "i"), .final`, { timeout: 30000 });
    }
    return { 'Đorđe': 15, Mika: 10, 'Žika': 5 };
  },

  async who({ host, bots }) {
    for (let r = 1; r <= 5; r++) {
      for (const [i, on] of [[0, 'Mika'], [1, 'Žika'], [2, 'Mika']]) {
        const p = bots[i].page;
        await p.waitForSelector('[data-g=vote]', { timeout: 30000 });
        await p.locator('[data-g=vote]', { hasText: on }).first().click();
      }
      await host.waitForSelector('.bars', { timeout: 20000 });
      if (SHOTS && r === 1) { await host.waitForTimeout(900); await host.screenshot({ path: `${SHOTS}/s-who.png` }); }
      await host.waitForSelector(`.round-label:text-matches("Runda ${r + 1}/", "i"), .final`, { timeout: 30000 });
    }
    return { 'Đorđe': 10, Mika: 0, 'Žika': 10 };
  },

  // Botovi uporede reči: ko ima drugačiju reč, uljez je; ostali glasaju za njega, uljez pogodi reč (3 runde).
  async imposter({ host, bots, errors }) {
    const expected = { 'Đorđe': 0, Mika: 0, 'Žika': 0 };
    for (let r = 1; r <= 3; r++) {
      await host.waitForSelector(`.talk-live .round-label:text-matches("Runda ${r}/", "i")`, { timeout: 30000 });
      const words = {};
      for (const b of bots) {
        await b.page.waitForSelector('.secret-word', { timeout: 20000 });
        words[b.name] = (await b.page.locator('.secret-word').innerText()).trim();
      }
      const counts = Object.values(words).reduce((c, w) => ({ ...c, [w]: (c[w] ?? 0) + 1 }), {});
      const word = Object.keys(counts).find((w) => counts[w] === 2);
      const imp = Object.keys(words).find((n) => words[n] !== word);
      if (!word || !imp) { errors.push(`runda ${r}: reči ${JSON.stringify(words)}`); return expected; }
      // Asocijacije: ko je na redu, stiska „Rekao/la sam“.
      while (!(await host.locator('.talk-live h1:has-text("Ko je uljez")').count())) {
        for (const b of bots) if (await b.page.locator('[data-g=said]').count()) await b.page.click('[data-g=said]').catch(() => {});
        await host.waitForTimeout(80);
      }
      if (SHOTS && r === 1) await host.screenshot({ path: `${SHOTS}/s-imposter-vote.png` });
      for (const b of bots) {
        await b.page.waitForSelector('[data-g=vote]', { timeout: 10000 });
        const target = b.name === imp ? bots.find((x) => x.name !== imp).name : imp;
        await b.page.locator('[data-g=vote]', { hasText: target }).first().click();
      }
      const impPage = bots.find((b) => b.name === imp).page;
      await impPage.waitForSelector('form[data-form=g-guess]', { timeout: 15000 });
      await send(impPage, 'g-guess', word.toLowerCase());
      await impPage.waitForSelector('.imp-sent, .result', { timeout: 5000 }).catch(() => errors.push(`runda ${r}: uljez ne vidi da je poslao`));
      await host.waitForSelector('.talk-live h1.escaped, .talk-live h1.caught', { timeout: 15000 });
      const text = await host.locator('.talk-live').innerText();
      if (!text.includes(imp)) errors.push(`runda ${r}: TV ne otkriva ${imp}`);
      // Glasači za uljeza +2; uljez: nijedan izbegnut glas, ali pogodio reč +2.
      for (const b of bots) expected[b.name] += 2;
      console.log(`  runda ${r}: reč ${word}, uljez ${imp} (${words[imp]}) → uhvaćen, pogodio reč`);
    }
    return expected;
  },

  // Simboli se pale jedan po jedan: proba ih skuplja sa table dok svetle.
  // Đorđe ponovi savršeno, Mika zameni prva dva (+1, skoro tačno), Žika ukuca sve isti simbol.
  async memory({ host, bots }) {
    const expected = { 'Đorđe': 0, Mika: 0, 'Žika': 0 };
    await host.evaluate(() => {
      window.__mem = {};
      // MutationObserver (a ne tajmer): tabla u pozadinskoj kartici ne sme da propusti nijedan simbol.
      const grab = () => {
        const on = document.querySelector('.mem-flash .sym.on');
        const r = document.querySelector('.round-label')?.textContent.match(/(\d+)\//)?.[1];
        if (on && r) (window.__mem[r] ??= [])[Number(on.dataset.i)] = on.textContent.trim();
      };
      new MutationObserver(grab).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true });
    });
    const lcs = (a, b) => { const t = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0)); for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]); return t[0][0]; };
    for (let r = 1; r <= 5; r++) {
      await host.waitForSelector(`.talk-live .round-label:text-matches("Runda ${r}/", "i")`, { timeout: 30000 });
      if (SHOTS && r === 2) { await host.waitForSelector('.mem-flash .sym.on'); await host.screenshot({ path: `${SHOTS}/s-memory-flash.png` }); }
      await bots[2].page.waitForSelector('.sym-btn', { timeout: 30000 });
      const seq = await host.evaluate((k) => window.__mem[k] ?? [], String(r));
      const mika = [seq[1], seq[0], ...seq.slice(2)];
      const pool = await bots[2].page.locator('.sym-btn').allInnerTexts();
      const zika = Array(seq.length).fill(pool.find((s) => s !== seq[0]) ?? pool[0]);
      for (const [i, s] of [[0, seq], [1, mika], [2, zika]]) {
        const p = bots[i].page;
        await p.waitForSelector('.sym-btn', { timeout: 30000 });
        for (const sym of s) await p.locator('.sym-btn', { hasText: sym }).first().click();
        await p.click('[data-g=send]');
      }
      const pts = (s) => (s.every((x, k) => x === seq[k]) ? 2 : lcs(seq, s) >= seq.length - 2 ? 1 : 0);
      expected['Đorđe'] += 2;
      expected.Mika += pts(mika);
      expected['Žika'] += pts(zika);
      await host.waitForSelector('.talk-live .results', { timeout: 20000 });
      if (SHOTS && r === 5) { await host.waitForTimeout(2500); await host.screenshot({ path: `${SHOTS}/s-memory.png` }); }
    }
    return expected;
  },

  // Crtač povuče par linija; jedan pogađa pogrešno pa tačno, drugi odmah tačno.
  async draw({ host, bots, errors }) {
    const expected = { 'Đorđe': 0, Mika: 0, 'Žika': 0 };
    for (let r = 1; r <= 3; r++) {
      await host.waitForSelector(`.draw-live .round-label:text-matches("Runda ${r}/", "i")`, { timeout: 30000 });
      let drawer = null;
      for (let k = 0; k < 50 && !drawer; k++) {
        for (const b of bots) if (await b.page.locator('#draw-canvas').count()) drawer = b;
        if (!drawer) await host.waitForTimeout(100);
      }
      await drawer.page.waitForFunction(() => !document.querySelector('.secret-word')?.textContent.includes('…'));
      const word = (await drawer.page.locator('.secret-word').innerText()).trim();
      const box = await drawer.page.locator('#draw-canvas').boundingBox();
      for (const [x1, y1, x2, y2] of [[0.2, 0.2, 0.8, 0.2], [0.5, 0.2, 0.5, 0.8], [0.2, 0.8, 0.8, 0.8]]) {
        await drawer.page.mouse.move(box.x + box.width * x1, box.y + box.height * y1);
        await drawer.page.mouse.down();
        await drawer.page.mouse.move(box.x + box.width * x2, box.y + box.height * y2, { steps: 12 });
        await drawer.page.mouse.up();
      }
      await host.waitForFunction(() => document.querySelectorAll('.drawing.tv polyline').length >= 3, null, { timeout: 5000 })
        .catch(() => errors.push(`runda ${r}: crtež nije stigao na TV`));
      const guessers = bots.filter((b) => b !== drawer);
      // Skoro tačno (dve greške ili reč u frazi): TV ne sme da ispiše pokušaj, pogađač vidi „blizu“.
      const w = norm(word);
      const close = w.length >= 5 ? `${w[0]}${w[1] === 'q' ? 'z' : 'q'}${w[2] === 'x' ? 'z' : 'x'}${w.slice(3)}` : `veliki ${w}`;
      await send(guessers[0].page, 'g-guess', close);
      await guessers[0].page.waitForSelector('.draw-note.close', { timeout: 5000 }).catch(() => errors.push(`runda ${r}: pogađač ne vidi „blizu“ za ${close}`));
      const feed = await host.locator('.guess-feed').innerText();
      if (!/blizu/i.test(feed) || feed.toLowerCase().includes(close)) errors.push(`runda ${r}: TV ispisuje skoro tačan pokušaj: ${feed}`);
      await send(guessers[0].page, 'g-guess', 'nešto pogrešno');
      await host.waitForTimeout(200);
      if (SHOTS && r === 1) await host.screenshot({ path: `${SHOTS}/s-draw.png` });
      await send(guessers[1].page, 'g-guess', word.toLowerCase());
      await host.waitForTimeout(250);
      await send(guessers[0].page, 'g-guess', word.toLowerCase());
      expected[guessers[1].name] += 3;
      expected[guessers[0].name] += 2;
      expected[drawer.name] += 2; // +1 po pogađaču (najviše +3)
      await host.waitForSelector('.draw-live h1.accent', { timeout: 20000 });
      console.log(`  runda ${r}: crta ${drawer.name}, reč ${word}`);
    }
    return expected;
  },
};

(async () => {
  const browser = await chromium.launch();
  const games = GAME === 'all' ? Object.keys(scenarios) : [GAME];
  let failed = false;
  for (const game of games) {
    const ctx = await setup(game, browser);
    let expected = {};
    try {
      expected = await scenarios[game](ctx);
      await ctx.host.waitForSelector('.final', { timeout: 60000 });
      await ctx.host.waitForTimeout(900);
      const got = await podium(ctx.host);
      for (const [name, pts] of Object.entries(expected)) if (got[name] !== pts) ctx.errors.push(`${name}: očekivano ${pts}, dobijeno ${got[name]}`);
      console.log(`${game}: ${JSON.stringify(got)} ${ctx.errors.length ? '❌' : 'OK ✅'}`);
    } catch (e) {
      ctx.errors.push(e.message.split('\n')[0]);
    }
    if (ctx.errors.length) { failed = true; console.error(`${game} GREŠKE:`, ctx.errors); }
    await ctx.host.context().close();
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
