// Probe igara sa pokretom (bez pravih senzora — telefoni koriste zamenu: tapkanje / dugmad):
//   node tests/motion.cjs [igra[@preokreti]] [http://localhost:4180]      igra: fizz | potato | fishing | rodeo | all
// Bez @ igra ide sa ?twist=off (klasika); „fishing@shark,golden“ nameće preokrete redom po rundama.
// „all“ pušta svaku igru klasično i još jednom sa preokretima (RUNS dole).
const { chromium } = require('playwright');

const GAME = process.argv[2] || 'all';
const BASE = process.argv[3] || 'http://localhost:4180';
const FLAG = '&local';
const NAMES = ['Đorđe', 'Mika', 'Žika'];

async function setup(browser, game, speed, twist = 'off') {
  const context = await browser.newContext();
  const errors = [];
  const host = await context.newPage();
  host.on('pageerror', (e) => errors.push(`host: ${e.message}`));
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&speed=${speed}&twist=${twist}`);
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
  // Žika tapne prerano (−1), Đorđe odmah na VUCI, Mika posle 500 ms (pa tapka dok ne izvuče — 🦈 traži više poteza).
  // Klasika: prvi +2, drugi +1. 🐠 zlatna: samo prvi +3 (Mika zakasni). 🎣🎣 dva ugriza: svaki put prvi +1.
  async fishing({ host, tap, bots, errors, scores, twist }) {
    let done = false;
    const play = async ({ name, page }) => {
      let acted = null; let lastBite = null;
      while (!done) {
        try {
          const key = await page.evaluate(() => document.querySelector('.round-label')?.innerText ?? '');
          if (name === 'Žika' && (await page.locator('.fish-phone.wait').count()) && acted !== key) {
            await page.waitForTimeout(900);
            if (await page.locator('.fish-phone.wait').count()) { await page.locator('.fish-phone').dispatchEvent('pointerdown'); acted = key; }
          }
          const bite = page.locator('.fish-phone.bite');
          if (name !== 'Žika' && (await bite.count())) {
            const bk = `${key}:${await bite.getAttribute('data-bite')}`;
            if (bk !== lastBite) { lastBite = bk; if (name === 'Mika') await page.waitForTimeout(500); }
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
    const list = twist === 'off' ? [] : twist.split(',');
    const per = { golden: [3, 0], double: [2, 0] };
    const exp = { 'Đorđe': 0, Mika: 0, 'Žika': -5 };
    for (let r = 0; r < 5; r++) { const [d, m] = per[list[r]] ?? [2, 1]; exp['Đorđe'] += d; exp.Mika += m; }
    console.log('fishing poeni:', JSON.stringify(s), 'očekivano:', JSON.stringify(exp));
    if (process.env.DEBUG) console.log((await tap.evaluate(() => window.log)).map((x) => JSON.parse(x)).filter((g) => g?.step === 'result').map((g) => `${g.round}:${g.twist} ${JSON.stringify(g.result.order)} ${JSON.stringify(g.result.gained)}`).filter((v, i, a) => a.indexOf(v) === i).join('\n'));
    for (const [n, v] of Object.entries(exp)) if (s[n] !== v) errors.push(`fishing: ${n} očekivano ${v}, dobijeno ${s[n]}`);
  },
  // Đorđe uvek pritisne tačno dugme (redom koje telefon traži — data-press; prazno = ne diraj ništa).
  // Mika na prvoj komandi igre pritisne pogrešno (pada), posle igra tačno. Žika radi tačno prve tri komande, pa stane.
  async rodeo({ host, tap, bots, errors, scores }) {
    let done = false;
    const play = async ({ name, page }) => {
      let last = null; let n = 0;
      while (!done) {
        try {
          const zone = page.locator('.rodeo-phone');
          if (await zone.count()) {
            const key = `${await tap.evaluate(() => window.game?.cmd?.seq)}`;
            if (key !== last) {
              last = key; n += 1;
              const press = ((await zone.getAttribute('data-press')) ?? '').split(',').filter(Boolean);
              if (name === 'Mika' && n === 1) {
                await page.locator(press.length ? `.rodeo-btn:not([data-v=${press[0]}])` : '.rodeo-btn').first().dispatchEvent('pointerdown');
              } else if (name === 'Žika' && n > 3) { /* stoji */ } else {
                for (const v of press) await page.locator(`.rodeo-btn[data-v=${v}]`).dispatchEvent('pointerdown');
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

const RUNS = ['fizz', 'fizz@leak,sprint,redlight', 'potato', 'potato@coldwave', 'fishing', 'fishing@nervous,shark,golden,double,murky', 'rodeo', 'rodeo@simon,mirror,combo'];

(async () => {
  const browser = await chromium.launch();
  const runs = GAME === 'all' ? RUNS : [GAME];
  let failed = false;
  for (const run of runs) {
    const [game, twist = 'off'] = run.split('@');
    const ctx = await setup(browser, game, game === 'fishing' ? 0.35 : 0.5, twist);
    ctx.twist = twist;
    try { await scenarios[game](ctx); } catch (e) { ctx.errors.push(`${game}: ${e.message.split('\n')[0]}`); }
    if (ctx.errors.length) { failed = true; console.error(`${run} GREŠKE:`, ctx.errors); } else console.log(`${run}: OK ✅`);
    await ctx.context.close();
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
