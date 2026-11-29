// Automatske probe za blic igre: Lavirint, Zaustavi u okviru, Kamen-papir-makaze.
//   python3 -m http.server 4180 &
//   node tests/blitz.cjs <igra> [http://localhost:4180] [folder-za-slike]
//   igra: maze | stopper | rps | mole | straws | higher | all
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
  async higher({ host, bots, errors }) {
    const banked = { 'Đorđe': 0, Mika: 0, 'Žika': 0 };
    let finished = false;
    const play = async (b) => {
      while (!finished) {
        try {
          const p = b.page;
          if (await p.locator('.higher-phone [data-g]').count()) {
            const pot = Number((await p.locator('.higher-phone .accent').innerText()).trim());
            const cardText = (await p.locator('.higher-phone .playing-card').innerText()).trim();
            const v = { J: 11, Q: 12, K: 13, A: 14 }[cardText.slice(0, -1)] ?? Number(cardText.slice(0, -1));
            let choice = 'up';
            if (b.name === 'Mika') choice = 'take';
            if (b.name === 'Đorđe') choice = pot >= 2 ? 'take' : v <= 8 ? 'up' : 'down';
            await p.click(`.higher-phone [data-g=${choice}]`);
          }
        } catch { /* ekran se promenio */ }
        await b.page.waitForTimeout(120);
      }
    };
    const running = bots.map(play);
    for (let r = 1; r <= 3; r++) {
      await host.waitForSelector(`.talk-live h1:has-text("Kraj runde")`, { timeout: 120000 });
      const chips = await host.locator('.player-chip').allInnerTexts();
      for (const t of chips) {
        const name = t.match(/Đorđe|Mika|Žika/)?.[0];
        const pts = Number(t.match(/(?:💰|❌) (\d+)/)?.[1] ?? 0);
        if (name) banked[name] += pts;
      }
      if (SHOTS && r === 1) await host.screenshot({ path: `${SHOTS}/b-higher.png` });
      if (r < 3) await host.waitForSelector(`.round-label:text-matches("Runda ${r + 1}/", "i")`, { timeout: 30000 });
    }
    finished = true;
    await Promise.all(running);
    if (banked.Mika !== 0) errors.push('Mika uvek uzima odmah — treba 0');
    return banked;
  },

  // Đorđe udara samo krtice i zlatne, Mika tapka sve (i bombe), Žika ništa.
  async mole({ host, bots }) {
    for (let r = 1; r <= 2; r++) {
      await host.waitForSelector(`.mole-live .round-label:text-matches("Runda ${r}/", "i")`, { timeout: 30000 });
      await Promise.all(bots.slice(0, 2).map((b, i) => b.page.evaluate((careful) => new Promise((resolve) => {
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
      if (SHOTS && r === 1) await host.screenshot({ path: `${SHOTS}/b-mole.png` });
      await host.waitForSelector('.mole-live .results', { timeout: 30000 });
    }
    return { min: { 'Đorđe': 15 }, exact: { 'Žika': 0 }, more: ['Đorđe', 'Mika'] };
  },

  // 1. i 3. runda: svi zadrže. 2. runda: onaj sa najkraćom menja sa onim sa najdužom.
  async straws({ host, bots }) {
    const expected = { 'Đorđe': 0, Mika: 0, 'Žika': 0 };
    for (let r = 1; r <= 3; r++) {
      const lens = {};
      for (const b of bots) {
        await b.page.waitForSelector(`.straws-phone .round-label:text-matches("Runda ${r}/", "i")`, { timeout: 30000 });
        await b.page.waitForFunction(() => document.querySelector('.my-stick')?.dataset.len, null, { timeout: 10000 });
        lens[b.name] = Number(await b.page.locator('.my-stick').getAttribute('data-len'));
      }
      const final = { ...lens };
      const shortest = Object.keys(lens).find((n) => lens[n] === 1);
      const longest = Object.keys(lens).find((n) => lens[n] === 3);
      for (const b of bots) {
        if (r === 2 && b.name === shortest) {
          await b.page.locator('[data-g=swap]', { hasText: longest }).click();
          [final[shortest], final[longest]] = [final[longest], final[shortest]];
        } else {
          await b.page.click('[data-g=keep]');
        }
      }
      for (const n of Object.keys(final)) expected[n] += final[n] === 3 ? 3 : final[n] === 1 ? -1 : 1;
      await host.waitForSelector('.swap-log', { timeout: 20000 });
      if (SHOTS && r === 2) { await host.waitForTimeout(900); await host.screenshot({ path: `${SHOTS}/b-straws.png` }); await bots[0].page.screenshot({ path: `${SHOTS}/b-straws-phone.png` }); }
      console.log(`  runda ${r}: ${JSON.stringify(lens)}${r === 2 ? ` → ${shortest} menja sa ${longest}` : ''}`);
    }
    return expected;
  },

  // Đorđe vozi brzo najkraćim putem, Mika sporije, Žika stoji.
  async maze({ host, bots }) {
    for (let r = 1; r <= 2; r++) {
      await host.waitForSelector(`.maze-live .round-label:text-matches("Runda ${r}/", "i")`, { timeout: 30000 });
      const runs = bots.slice(0, 2).map(async (b, i) => {
        await b.page.waitForSelector('svg.maze.phone', { timeout: 20000 });
        const maze = JSON.parse(await b.page.locator('svg.maze.phone').getAttribute('data-maze'));
        for (const key of solve(maze)) {
          await b.page.keyboard.press(key);
          await b.page.waitForTimeout(i === 0 ? 30 : 140);
        }
      });
      if (SHOTS && r === 1) { await host.waitForTimeout(1500); await host.screenshot({ path: `${SHOTS}/b-maze.png` }); await bots[1].page.screenshot({ path: `${SHOTS}/b-maze-phone.png` }); }
      await Promise.all(runs);
      await host.waitForSelector('.maze-live .results, .final', { timeout: 120000 });
    }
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
    }
    return { min: { 'Đorđe': 35 }, exact: { Mika: 0, 'Žika': 0 } };
  },

  // Đorđe kamen, Mika i Žika makaze → Đorđe pobeđuje oba svake runde (poslednja duplo).
  async rps({ host, bots }) {
    for (let r = 1; r <= 5; r++) {
      for (const [i, hand] of [[0, 'rock'], [1, 'scissors'], [2, 'scissors']]) {
        await bots[i].page.waitForSelector('[data-g=hand]', { timeout: 30000 });
        await bots[i].page.click(`[data-g=hand][data-v=${hand}]`);
      }
      await host.waitForSelector('.rps-grid', { timeout: 20000 });
      if (SHOTS && r === 1) { await host.waitForTimeout(800); await host.screenshot({ path: `${SHOTS}/b-rps.png` }); await bots[0].page.screenshot({ path: `${SHOTS}/b-rps-phone.png` }); }
      await host.waitForSelector(`.round-label:text-matches("Runda ${r + 1}/", "i"), .final`, { timeout: 30000 });
    }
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
