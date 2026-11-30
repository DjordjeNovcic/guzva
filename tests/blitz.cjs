// Automatske probe za blic igre: Lavirint, Zaustavi u okviru, Kamen-papir-makaze.
//   python3 -m http.server 4180 &
//   node tests/blitz.cjs <igra> [http://localhost:4180] [folder-za-slike]
//   igra: maze | stopper | rps | mole | straws | all
const { chromium } = require('playwright');

const GAME = process.argv[2] || 'all';
const BASE = process.argv[3] || 'http://localhost:4180';
const SHOTS = process.argv[4] || null;
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;

async function setup(game, browser) {
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  const host = await context.newPage();
  await host.setViewportSize({ width: 1440, height: 900 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=0.4`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');
  const bots = [];
  for (const [i, name] of ['Đorđe', 'Mika', 'Žika'].entries()) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 390, height: 844 });
    watch(page, name);
    await page.goto(`${BASE}/?room=${code}${FLAG}`);
    await page.fill('input[name=name]', name);
    await page.locator('.avatar-pick').nth(i + 9).click();
    await page.click('button[type=submit]');
    await page.waitForSelector('.center-card');
    bots.push({ name, page });
  }
  await host.click(`[data-game=${game}]`);
  await host.click('[data-action=start]');
  return { host, bots, errors };
}

const podium = async (host) => Object.fromEntries((await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' '))))
  .map((t) => [t.match(/Đorđe|Mika|Žika/)?.[0], Number(t.match(/(-?\d+) p/)?.[1])]));

// Najkraći put kroz lavirint (zidovi kao bitovi N=1, E=2, S=4, W=8).
function solve(maze) {
  const { w, h, cells } = maze;
  const goal = w * h - 1;
  const prev = new Map([[0, null]]);
  const queue = [0];
  const moves = [[1, 0, -1, 'ArrowUp'], [2, 1, 0, 'ArrowRight'], [4, 0, 1, 'ArrowDown'], [8, -1, 0, 'ArrowLeft']];
  while (queue.length) {
    const i = queue.shift();
    if (i === goal) break;
    const x = i % w; const y = Math.floor(i / w);
    for (const [bit, dx, dy, key] of moves) {
      if (cells[i] & bit) continue;
      const j = (y + dy) * w + (x + dx);
      if (!prev.has(j)) { prev.set(j, [i, key]); queue.push(j); }
    }
  }
  const keys = [];
  for (let i = goal; prev.get(i); i = prev.get(i)[0]) keys.unshift(prev.get(i)[1]);
  return keys;
}

const scenarios = {
  // Mika uvek odmah uzme (0), Đorđe igra „pametno“ (≤8 → veća, inače manja) i uzme posle 2 pogotka,
  // Žika uvek kaže „veća“. Proveravamo da se poeni na TV-u slažu sa krajnjim zbirom.
  async mole({ host, bots }) {
    for (let r = 1; r <= 2; r++) {
      await host.waitForSelector(`.mole-live .round-label:text-matches("Runda ${r}/", "i")`, { timeout: 30000 });
      const whack = Promise.all(bots.slice(0, 2).map((b, i) => b.page.evaluate((careful) => new Promise((resolve) => {
        let started = false;
        const tick = () => {
          const phone = document.querySelector('.mole-phone');
          if (!phone) { if (started) return resolve(); return requestAnimationFrame(tick); }
          started = true;
          for (const hole of phone.querySelectorAll('.mole-hole')) {
            const kind = hole.dataset.kind;
            if (kind && (!careful || kind !== 'bomb') && !hole.dataset.hitBy) {
              hole.dataset.hitBy = hole.dataset.i;
              hole.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
            }
            if (hole.dataset.hitBy && hole.dataset.hitBy !== hole.dataset.i) delete hole.dataset.hitBy;
          }
          return requestAnimationFrame(tick);
        };
        tick();
      }), i === 0)));
      if (SHOTS && r === 1) { await host.waitForTimeout(3000); await host.screenshot({ path: `${SHOTS}/b-mole.png` }); }
      if (SHOTS && r === 2) { await host.waitForTimeout(19500); await host.screenshot({ path: `${SHOTS}/b-mole-frenzy.png` }); await bots[2].page.screenshot({ path: `${SHOTS}/b-mole-frenzy-phone.png` }); }
      await whack;
      await host.waitForSelector('.mole-live .results', { timeout: 30000 });
    }
    // Poeni po mestu u rundi: Đorđe (najviše) 2 × 3, Mika 2 × 2, Žika 0.
    return { 'Đorđe': 6, Mika: 4, 'Žika': 0 };
  },

  // Telefon vidi samo mutnu procenu (kratka/srednja/duga), pa proba čita prave dužine sa TV-a posle otkrivanja.
  // 1. i 3. runda: svi zadrže. 2. runda: Đorđe menja sa Mikom, pa Žika sa Đorđem (lanac zamena).
  // Usput: Mika osveži stranicu u 3. rundi i mora ponovo da dobije svoju šibicu.
  async straws({ host, bots, errors }) {
    const expected = { 'Đorđe': 0, Mika: 0, 'Žika': 0 };
    for (let r = 1; r <= 3; r++) {
      if (r === 3) {
        await bots[1].page.waitForSelector(`.straws-phone .round-label:text-matches("Runda 3/", "i")`, { timeout: 30000 });
        await bots[1].page.reload();
      }
      for (const b of bots) {
        await b.page.waitForSelector(`.straws-phone .round-label:text-matches("Runda ${r}/", "i")`, { timeout: 30000 });
        await b.page.waitForFunction(() => document.querySelector('.my-stick')?.dataset.cat, null, { timeout: 10000 })
          .catch(() => errors.push(`runda ${r}: ${b.name} nema šibicu`));
        if (await b.page.locator('.my-stick[data-len]').count()) errors.push('telefon zna tačnu dužinu');
      }
      if (SHOTS && r === 1) await bots[0].page.screenshot({ path: `${SHOTS}/b-straws-phone.png` });
      const swaps = r === 2 ? [['Đorđe', 'Mika'], ['Žika', 'Đorđe']] : [];
      for (const b of bots) {
        const mine = swaps.find(([a]) => a === b.name);
        if (mine) await b.page.locator('[data-g=swap]', { hasText: mine[1] }).click();
        else await b.page.click('[data-g=keep]');
        if (mine) await b.page.waitForTimeout(150);
      }
      await host.waitForSelector('.straws-reveal', { timeout: 20000 });
      const start = Object.fromEntries(await host.locator('.straws-reveal .stick-col').evaluateAll((els) => els.map((e) => [e.innerText.match(/Đorđe|Mika|Žika/)[0], Number(e.dataset.start)])));
      const final = { ...start };
      for (const [a, b] of swaps) [final[a], final[b]] = [final[b], final[a]];
      for (const n of Object.keys(final)) expected[n] += final[n] === 3 ? 3 : final[n] === 1 ? -1 : 1;
      if (SHOTS && r === 2) { await host.waitForTimeout(2200); await host.screenshot({ path: `${SHOTS}/b-straws-swap.png` }); }
      await host.waitForSelector('.straws-reveal.done', { timeout: 20000 });
      const shown = Object.fromEntries(await host.locator('.straws-reveal .stick-col').evaluateAll((els) => els.map((e) => [e.innerText.match(/Đorđe|Mika|Žika/)[0], Number(e.dataset.len)])));
      if (JSON.stringify(shown) !== JSON.stringify(final)) errors.push(`runda ${r}: na kraju ${JSON.stringify(shown)}, očekivano ${JSON.stringify(final)}`);
      if (SHOTS && r === 2) { await host.waitForTimeout(900); await host.screenshot({ path: `${SHOTS}/b-straws.png` }); }
      console.log(`  runda ${r}: ${JSON.stringify(start)} → ${JSON.stringify(final)}`);
    }
    return expected;
  },

  // Đorđe vozi brzo najkraćim putem, Mika sporije, Žika stoji.
  // Strelice idu najviše jedno polje na 120 ms: Đorđe ih „lupa“ svakih 30 ms, ali ne sme da bude brži od toga.
  async maze({ host, bots, errors }) {
    for (let r = 1; r <= 2; r++) {
      await host.waitForSelector(`.maze-live .round-label:text-matches("Runda ${r}/", "i")`, { timeout: 30000 });
      const runs = bots.slice(0, 2).map(async (b, i) => {
        await b.page.waitForSelector('svg.maze.phone', { timeout: 20000 });
        const maze = JSON.parse(await b.page.locator('svg.maze.phone').getAttribute('data-maze'));
        const keys = solve(maze);
        const t0 = Date.now();
        for (const key of keys) {
          // Čekaj da kuglica stvarno krene (red strelica prima najviše 2 unapred).
          const before = await b.page.locator('#me-ball').evaluate((e) => `${e.getAttribute('x')},${e.getAttribute('y')}`).catch(() => '');
          await b.page.keyboard.press(key);
          await b.page.waitForFunction((was) => { const e = document.getElementById('me-ball'); return !e || `${e.getAttribute('x')},${e.getAttribute('y')}` !== was; }, before, { timeout: 3000, polling: 10 }).catch(() => {});
          await b.page.waitForTimeout(i === 0 ? 0 : 200);
        }
        if (i === 0 && Date.now() - t0 < keys.length * 110) errors.push(`Lavirint: ${keys.length} polja za ${Date.now() - t0} ms — prebrzo`);
      });
      if (SHOTS && r === 1) { await host.waitForTimeout(1500); await host.screenshot({ path: `${SHOTS}/b-maze.png` }); await bots[1].page.screenshot({ path: `${SHOTS}/b-maze-phone.png` }); }
      await Promise.all(runs);
      await host.waitForSelector('.maze-live .results, .final', { timeout: 120000 });
      if (SHOTS && r === 1) { await host.waitForTimeout(1500); await host.screenshot({ path: `${SHOTS}/b-maze-result.png` }); }
    }
    // Posle igre strelice opet rade normalno (lavirint ih više ne „hvata“).
    const prevented = await bots[0].page.evaluate(() => { const e = new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true, bubbles: true }); window.dispatchEvent(e); return e.defaultPrevented; });
    if (prevented) errors.push('Lavirint: strelice ostale blokirane posle runde');
    return { 'Đorđe': 10, Mika: 6, 'Žika': 0 };
  },

  // Đorđe tapne kad je kvadratić u sredini okvira, Mika uvek daleko van okvira, Žika ne tapne.
  async stopper({ host, bots }) {
    for (let r = 1; r <= 5; r++) {
      await host.waitForSelector(`.talk-live .round-label:text-matches("Runda ${r}/", "i")`, { timeout: 30000 });
      await Promise.all(bots.slice(0, 2).map((b, i) => b.page.evaluate((perfect) => new Promise((resolve) => {
        // Isti proračun kao igra: tražimo trenutak kad je kvadratić u sredini (ili daleko od) okvira.
        const wait = () => {
          const zone = document.querySelector('[data-stopper=run]');
          if (!zone) return requestAnimationFrame(wait);
          const t0 = performance.now();
          const tick = () => {
            // Ekran se osvežava kad drugi tapnu — elemente tražimo iznova svaki put.
            const zone2 = document.querySelector('[data-stopper=run]');
            if (!zone2) return resolve();
            const tr = zone2.querySelector('.stop-track');
            const win = tr.querySelector('.stop-window');
            const marker = tr.querySelector('.stop-marker');
            const W = tr.getBoundingClientRect();
            const wb = win.getBoundingClientRect();
            const m = marker.getBoundingClientRect();
            const mx = (m.left + m.width / 2 - W.left) / W.width;
            const c = (wb.left + wb.width / 2 - W.left) / W.width;
            const half = wb.width / W.width / 2;
            // Savršen: tapne čim kvadratić pređe sredinu okvira (promena znaka između dve sličice).
            const side = Math.sign(mx - c);
            const crossed = window.__side != null && side !== window.__side && Math.abs(mx - c) < half * 0.6;
            window.__side = side;
            const ok = perfect ? crossed : Math.abs(mx - c) > half + 0.15;
            if (ok && performance.now() - t0 > 300) {
              window.__side = null;
              zone2.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
              return resolve();
            }
            return requestAnimationFrame(tick);
          };
          tick();
        };
        wait();
      }), i === 0)));
      if (SHOTS && r === 1) await host.screenshot({ path: `${SHOTS}/b-stopper.png` });
      await host.waitForSelector('.talk-live .results', { timeout: 20000 });
      if (SHOTS && r === 4) { await host.waitForTimeout(1600); await host.screenshot({ path: `${SHOTS}/b-stopper-result.png` }); await bots[0].page.screenshot({ path: `${SHOTS}/b-stopper-phone.png` }); }
    }
    // Sredina okvira = 2 po rundi (dozvoljena jedna runda sa 1).
    return { min: { 'Đorđe': 9 }, exact: { Mika: 0, 'Žika': 0 } };
  },

  // Đorđe kamen, Mika i Žika makaze → Đorđe pobeđuje oba svake runde (poslednja duplo).
  async rps({ host, bots }) {
    for (let r = 1; r <= 5; r++) {
      for (const [i, hand] of [[0, 'rock'], [1, 'scissors'], [2, 'scissors']]) {
        await bots[i].page.waitForSelector('[data-g=hand]', { timeout: 30000 });
        await bots[i].page.click(`[data-g=hand][data-v=${hand}]`);
      }
      if (SHOTS && r === 1) { await host.waitForSelector('.rps-beat'); await host.screenshot({ path: `${SHOTS}/b-rps-chant.png` }); }
      await host.waitForSelector('.rps-grid', { timeout: 20000 });
      if (SHOTS && r === 1) { await host.waitForTimeout(800); await host.screenshot({ path: `${SHOTS}/b-rps.png` }); await bots[0].page.screenshot({ path: `${SHOTS}/b-rps-phone.png` }); }
      await host.waitForSelector(`.round-label:text-matches("Runda ${r + 1}/", "i"), .final`, { timeout: 30000 });
    }
    // Đorđe pobedi oba (+1) i pobedi najpopularniju ruku (makaze, +1) = 2 po rundi, poslednja duplo.
    return { 'Đorđe': 2 * 4 + 4, Mika: 0, 'Žika': 0 };
  },
};

(async () => {
  const browser = await chromium.launch();
  const games = GAME === 'all' ? Object.keys(scenarios) : [GAME];
  let failed = false;
  for (const game of games) {
    const ctx = await setup(game, browser);
    try {
      const expected = await scenarios[game](ctx);
      await ctx.host.waitForSelector('.final', { timeout: 60000 });
      await ctx.host.waitForTimeout(900);
      const got = await podium(ctx.host);
      const exact = expected.exact ?? (expected.min || expected.more ? {} : expected);
      for (const [n, pts] of Object.entries(exact)) if (got[n] !== pts) ctx.errors.push(`${n}: očekivano ${pts}, dobijeno ${got[n]}`);
      for (const [n, pts] of Object.entries(expected.min ?? {})) if (!(got[n] >= pts)) ctx.errors.push(`${n}: očekivano bar ${pts}, dobijeno ${got[n]}`);
      if (expected.more && !(got[expected.more[0]] > got[expected.more[1]])) ctx.errors.push(`${expected.more[0]} treba da ima više od ${expected.more[1]}`);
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
