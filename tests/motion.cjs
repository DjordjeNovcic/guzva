// Probe igara sa pokretom (bez pravih senzora — telefoni koriste zamenu: tapkanje / dugmad):
//   node tests/motion.cjs [igra] [http://localhost:4180]      igra: fizz | potato | fishing | rodeo | all
const { chromium } = require('playwright');

const GAME = process.argv[2] || 'all';
const BASE = process.argv[3] || 'http://localhost:4180';
const FLAG = '&local';
const NAMES = ['Đorđe', 'Mika', 'Žika'];

async function setup(browser, game, speed) {
  const context = await browser.newContext();
  const errors = [];
  const host = await context.newPage();
  host.on('pageerror', (e) => errors.push(`host: ${e.message}`));
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=${speed}`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');
  const tap = await context.newPage();
  await tap.goto(`${BASE}/?room=XXXX${FLAG}`);
  await tap.evaluate((room) => {
    window.log = []; window.players = [];
    const ch = new BroadcastChannel(`ludnica:${room}`);
    ch.onmessage = (e) => { if (e.data?.type === 'state') { window.players = e.data.payload.players; window.game = e.data.payload.game; window.log.push(JSON.stringify(e.data.payload.game)); } };
  }, code);
  const bots = [];
  for (const [i, name] of NAMES.entries()) {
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
  await host.click(`[data-game=${game}]`);
  await host.click('[data-action=start]');
  const scores = async () => Object.fromEntries((await tap.evaluate(() => window.players)).map((p) => [p.name, p.score]));
  return { context, host, tap, bots, errors, scores };
}

// Brzo tapkanje po ekranu igre (zamena za mućkanje), `perSec` puta u sekundi.
const tapper = (page, sel, perSec, stop) => (async () => {
  while (!stop()) {
    await page.evaluate((s) => { const el = document.querySelector(s); if (el) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); }, sel).catch(() => {});
    await page.waitForTimeout(1000 / perSec);
  }
})();

const scenarios = {
  // Đorđe tapka najbrže → čep mu izleti; Mika sporije; Žika ništa.
  async fizz({ host, bots, errors, scores }) {
    let done = false;
    const runs = [tapper(bots[0].page, '.fizz-phone', 40, () => done), tapper(bots[1].page, '.fizz-phone', 12, () => done)];
    await host.waitForSelector('.final', { timeout: 120000 });
    done = true; await Promise.all(runs);
    const s = await scores();
    console.log('fizz poeni:', JSON.stringify(s));
    if (!(s['Đorđe'] === 9 && s.Mika === 6 && s['Žika'] === 0)) errors.push(`fizz: očekivano 9/6/0, dobijeno ${JSON.stringify(s)}`);
  },
  // Žika ne mućka (izgori prvi), Mika sporo (izgori kad tempo poraste), Đorđe brzo (pobeđuje).
  async potato({ host, bots, errors, scores }) {
    let done = false;
    const runs = [tapper(bots[0].page, '.potato-phone', 30, () => done), tapper(bots[1].page, '.potato-phone', 4, () => done)];
    await host.waitForSelector('.final', { timeout: 120000 });
    done = true; await Promise.all(runs);
    const s = await scores();
    console.log('potato poeni:', JSON.stringify(s));
    // Žika izgori: Đorđe +1, Mika +1. Mika izgori: Đorđe +1. Pobeda +3 → 5 / 1 / 0.
    if (!(s['Đorđe'] === 5 && s.Mika === 1 && s['Žika'] === 0)) errors.push(`potato: očekivano 5/1/0, dobijeno ${JSON.stringify(s)}`);
  },
  // Žika tapne prerano (−1), Đorđe odmah na VUCI (+3), Mika posle 500 ms (+1). 5 rundi.
  async fishing({ host, bots, errors, scores }) {
    let done = false;
    const play = async ({ name, page }) => {
      let acted = null;
      while (!done) {
        try {
          const key = await page.evaluate(() => document.querySelector('.round-label')?.innerText ?? '');
          if (name === 'Žika' && (await page.locator('.fish-phone.wait').count()) && acted !== key) {
            await page.waitForTimeout(900);
            if (await page.locator('.fish-phone.wait').count()) { await page.locator('.fish-phone').dispatchEvent('pointerdown'); acted = key; }
          }
          if (name !== 'Žika' && (await page.locator('.fish-phone.bite').count())) {
            if (name === 'Mika') await page.waitForTimeout(500);
            await page.locator('.fish-phone').dispatchEvent('pointerdown').catch(() => {});
          }
        } catch { /* ekran se promenio */ }
        await page.waitForTimeout(40);
      }
    };
    const runs = bots.map(play);
    await host.waitForSelector('.final', { timeout: 180000 });
    done = true; await Promise.all(runs);
    const s = await scores();
    console.log('fishing poeni:', JSON.stringify(s));
    if (!(s['Đorđe'] === 10 && s.Mika === 5 && s['Žika'] === -5)) errors.push(`fishing: očekivano 10/5/−5, dobijeno ${JSON.stringify(s)}`);
  },
  // Đorđe uvek pritisne tačno dugme. Mika na prvoj komandi igre pritisne pogrešno (pada), posle igra tačno.
  // Žika radi tačno prve tri komande, pa stane.
  async rodeo({ host, tap, bots, errors, scores }) {
    let done = false;
    const play = async ({ name, page }) => {
      let last = null; let n = 0;
      while (!done) {
        try {
          const zone = page.locator('.rodeo-phone');
          if (await zone.count()) {
            const kind = (await zone.getAttribute('class')).match(/cmd-(\w+)/)?.[1];
            const key = `${kind}:${await tap.evaluate(() => window.game?.cmd?.seq)}`;
            if (kind && key !== last) {
              last = key; n += 1;
              if (kind === 'still') { /* niko ne dira */ } else if (name === 'Mika' && n === 1) {
                await page.locator(`.rodeo-btn:not([data-v=${kind}])`).first().dispatchEvent('pointerdown');
              } else if (name === 'Žika' && n > 3) { /* stoji */ } else if (name !== 'Mika' || n > 1) {
                await page.locator(`.rodeo-btn[data-v=${kind}]`).dispatchEvent('pointerdown');
              }
            }
          }
        } catch { /* ekran se promenio */ }
        await page.waitForTimeout(40);
      }
    };
    const runs = bots.map(play);
    await host.waitForSelector('.final', { timeout: 180000 });
    done = true; await Promise.all(runs);
    const s = await scores();
    const g = await tap.evaluate(() => window.game);
    console.log('rodeo poeni:', JSON.stringify(s), '| komandi:', g.round, '| redosled pada:', g.out.length);
    // 3 runde: u prvoj Mika pada odmah (pogrešno dugme), Žika staje posle 3 komande, Đorđe pobeđuje (+3).
    // U 2. i 3. rundi Đorđe i Mika rade sve tačno do kraja, Žika stoji (pada na prvoj komandi koja nije MIRUJ).
    if (g.heat !== 3) errors.push(`rodeo: očekivane 3 runde, bilo ${g.heat}`);
    if (!(s['Đorđe'] > s.Mika && s.Mika > s['Žika'])) errors.push(`rodeo: očekivano Đorđe > Mika > Žika, dobijeno ${JSON.stringify(s)}`);
    // 1. runda: Đorđe 3, Žika 2 (pao drugi), Mika 0 (pao prvi). 2. i 3: Đorđe i Mika po 3, Žika 0.
    if (!(s['Đorđe'] === 9 && s.Mika === 6 && s['Žika'] === 2)) errors.push(`rodeo: očekivano 9/6/2, dobijeno ${JSON.stringify(s)}`);
  },
};

(async () => {
  const browser = await chromium.launch();
  const games = GAME === 'all' ? Object.keys(scenarios) : [GAME];
  let failed = false;
  for (const game of games) {
    const ctx = await setup(browser, game, game === 'fishing' ? 0.35 : 0.5);
    try { await scenarios[game](ctx); } catch (e) { ctx.errors.push(`${game}: ${e.message.split('\n')[0]}`); }
    if (ctx.errors.length) { failed = true; console.error(`${game} GREŠKE:`, ctx.errors); } else console.log(`${game}: OK ✅`);
    await ctx.context.close();
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
