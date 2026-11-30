// Probe „preokreta“ (grupa a): svaka igra sa nametnutim preokretima (?twist=…), botovi igraju po pravilu preokreta.
//   node tests/twists-a.cjs [http://localhost:4180] [igra|all] [folder-za-slike]
//   igre: clock reflex bomb chicken duel statue rope
// Botovi čitaju stanje igre preko BroadcastChannel-a (kao telefon), da znaju cilj/pravilo runde.
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const ONLY = process.argv[3] || 'all';
const SHOTS = process.argv[4] || null;
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;

async function room(browser, game, { n = 3, speed = 0.5, twist, motion = false, extra = '' }) {
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  const host = await context.newPage();
  await host.setViewportSize({ width: 1280, height: 720 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&order=${game}&speed=${speed}&twist=${twist}${extra}`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');
  const names = ['Đorđe', 'Mika', 'Žika', 'Pera', 'Laza', 'Sima'].slice(0, n);
  const bots = [];
  for (const [i, name] of names.entries()) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 390, height: 844 });
    watch(page, name);
    await page.goto(`${BASE}/?room=${code}${FLAG}`);
    await page.fill('input[name=name]', name);
    await page.locator('.avatar-pick').nth(i + 4).click();
    await page.click('button[type=submit]');
    await page.waitForSelector('.center-card');
    // Bot vidi stanje kao telefon (window.__g = poslednje stanje igre).
    await page.evaluate((r) => {
      const ch = new BroadcastChannel(`ludnica:${r}`);
      ch.onmessage = (e) => { if (e.data?.type === 'state') { window.__s = e.data.payload; window.__g = e.data.payload.game; } };
    }, code);
    if (motion) {
      await page.evaluate(() => {
        window.__beta = 0; window.__shake = false; window.__still = false;
        setInterval(() => {
          const s = window.__shake ? 6 : 0.3;
          const n = () => (Math.random() - 0.5) * s;
          const w = () => (Math.random() - 0.5) * (window.__shake ? 60 : 3);
          window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: n(), y: 9.8 + n(), z: n() }, rotationRate: { alpha: w(), beta: w(), gamma: w() }, interval: 50 }));
          window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: window.__beta, gamma: 0 }));
        }, 50);
      });
    }
    bots.push({ name, page });
  }
  await host.waitForSelector(`.player-chip:not(.ghost) >> nth=${n - 1}`);
  if (motion) await host.waitForTimeout(2500); // telefoni jave da imaju senzore
  // Poeni u igri: host stranica ih ima u stanju (čitamo preko kanala na posebnoj stranici).
  const spy = await context.newPage();
  await spy.goto(`${BASE}/?room=XXXX${FLAG}`);
  await spy.evaluate((r) => {
    window.badges = new Set();
    const ch = new BroadcastChannel(`ludnica:${r}`);
    ch.onmessage = (e) => { if (e.data?.type === 'state') { window.lastState = e.data.payload; const t = e.data.payload.game?.twist; if (t) window.badges.add(t); } };
  }, code);
  await bots[0].page.click('[data-action=start]');
  const scores = () => spy.evaluate(() => Object.fromEntries(window.lastState.players.map((p) => [p.name, p.score])));
  const twistsSeen = () => spy.evaluate(() => [...window.badges]);
  const hostBadges = new Set();
  // Natpis preokreta na TV-u (pamtimo šta se pojavilo).
  const badgeWatch = setInterval(async () => {
    try { for (const t of await host.locator('.twist-badge b').allInnerTexts()) hostBadges.add(t.trim()); } catch { /* */ }
  }, 300);
  const done = async () => { clearInterval(badgeWatch); await context.close(); };
  return { host, bots, errors, scores, twistsSeen, hostBadges, done, spy };
}

const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); console.log(`${ok ? '  ✓' : '  ✗'} ${msg}`); };

// ---------------------------------------------------------------------------
// ⏱️ Sat: pola od X, dva cilja, ritam, zapamti, unazad. Đorđe staje tačno (cilj čita iz stanja), Mika nikad.
async function clock(browser) {
  console.log('⏱️ clock: half,two,rhythm,memo,down');
  const r = await room(browser, 'clock', { n: 2, speed: 0.4, twist: 'half,two,rhythm,memo,down' });
  const [dj] = r.bots;
  for (let round = 1; round <= 5; round++) {
    await dj.page.waitForSelector(`.clock-phone.ready .round-label:has-text("Runda ${round}/")`, { timeout: 60000 });
    // U stranici: čim se sat iscrta (kao telefon), tapni na svaki cilj (ciljevi iz stanja).
    await dj.page.evaluate(() => new Promise((resolve) => {
      let t0 = null;
      let k = 0;
      const tick = () => {
        if (t0 == null) {
          if (!document.querySelector('.clock-phone:not(.ready)')) return requestAnimationFrame(tick);
          t0 = performance.now();
        }
        const g = window.__g;
        const goals = g.goals ?? [g.target];
        if (performance.now() - t0 >= goals[k]) {
          document.querySelector('.tap-zone').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
          k += 1;
          if (k >= goals.length) return resolve();
        }
        return requestAnimationFrame(tick);
      };
      tick();
    }));
    if (round === 2) await shot(dj.page, 'tw-clock-two-phone');
    await r.host.waitForSelector('.game-result', { timeout: 30000 });
    const row = await r.spy.evaluate(() => JSON.stringify(window.lastState.game.result?.[0]));
    console.log(`  runda ${round}:`, row);
    if (round === 2) { await r.host.waitForTimeout(1800); await shot(r.host, 'tw-clock-two-result'); }
  }
  await r.host.waitForSelector('.final', { timeout: 60000 });
  const s = await r.scores();
  console.log('  poeni:', JSON.stringify(s), '| natpisi:', [...r.hostBadges].join(', '));
  check(s['Đorđe'] >= 13, `Đorđe staje tačno na svaki cilj → ~15 poena (ima ${s['Đorđe']})`);
  check(s.Mika === 0, `Mika ne staje → 0 (ima ${s.Mika})`);
  check(['Pola od X', 'Dva cilja', 'Ritam', 'Zapamti', 'Unazad'].every((t) => [...r.hostBadges].some((b) => b.includes(t))), 'svih pet natpisa preokreta se videlo na TV-u');
  check(!r.errors.length, `bez grešaka na stranicama ${r.errors.join('; ')}`);
  await r.done();
}

// ---------------------------------------------------------------------------
// ⚡ Refleks: obrnuto, duplo, mrak, brojanje, treći put.
// Đorđe tapka tačno na pravi znak (posle 150 ms; u „Mraku“ tek kad se ugasi), Mika tapka na sve ZELENO
// (pada na zeleni SAD! u „Obrnuto“ i „Treći put“), Žika nikad.
async function reflex(browser) {
  console.log('⚡ reflex: reverse,double,dark,count,third');
  const r = await room(browser, 'reflex', { n: 3, speed: 0.6, twist: 'reverse,double,dark,count,third' });
  const [dj, mika] = r.bots;
  const tapper = (page, mode) => page.evaluate((mode) => new Promise((resolve) => {
    const tapped = new Set();
    const stopAt = performance.now() + 240000;
    const tick = () => {
      if (performance.now() > stopAt || document.querySelector('.final, .center-card, .party-final')) return resolve();
      const zone = document.querySelector('.tap-zone');
      const g = window.__g;
      const sig = g?.signal;
      if (zone && sig && g.step === 'live' && !tapped.has(`${g.round}:${sig.seq}`)) {
        const want = mode === 'smart' ? zone.classList.contains('signal-go') : zone.classList.contains('color-green');
        if (want) {
          tapped.add(`${g.round}:${sig.seq}`);
          setTimeout(() => zone.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), mode === 'smart' ? (sig.flash ? sig.flash + 250 : 150) : 300);
        }
      }
      return requestAnimationFrame(tick);
    };
    tick();
  }), mode);
  const playing = Promise.all([tapper(dj.page, 'smart'), tapper(mika.page, 'naive')]);
  // Rezultat svake runde (iz stanja koje šalje glavni ekran).
  await r.spy.evaluate(() => {
    window.rounds = {};
    setInterval(() => {
      const g = window.lastState?.game;
      if (g?.id === 'reflex' && g.step === 'result') window.rounds[g.round] = g.result.map((x) => `${window.lastState.players.find((p) => p.id === x.id)?.name}:${x.pts}${x.out ? `(${x.out})` : ''}`).join(' ');
    }, 100);
  });
  if (SHOTS) {
    await r.host.waitForSelector('.round-label:has-text("Runda 3/")', { timeout: 90000 });
    await dj.page.waitForSelector('.blink-cover', { state: 'attached', timeout: 30000 });
    await dj.page.waitForTimeout(80);
    await shot(dj.page, 'tw-reflex-dark-flash');
    await dj.page.waitForTimeout(600);
    await shot(dj.page, 'tw-reflex-dark-cover');
  }
  await r.host.waitForSelector('.final', { timeout: 120000 });
  await playing;
  const s = await r.scores();
  const rounds = await r.spy.evaluate(() => [1, 2, 3, 4, 5].map((k) => window.rounds[k] ?? ''));
  console.log('  runde:', rounds.join(' | '));
  console.log('  poeni:', JSON.stringify(s), '| natpisi:', [...r.hostBadges].join(', '));
  check(s['Đorđe'] >= 13, `Đorđe tapka na pravi znak → ~15 (ima ${s['Đorđe']})`);
  check(rounds[0].includes('Mika:-1'), 'Obrnuto: Mika je pao na zeleni SAD!');
  check(rounds[1].includes('Mika:2'), 'Duplo: Mika je tapnuo oba SAD! (drugi)');
  check(rounds[4].includes('Mika:-1'), 'Treći put: Mika je pao na prvi SAD!');
  check(s['Žika'] === 0, `Žika ne tapka → 0 (ima ${s['Žika']})`);
  check(['Obrnuto', 'Duplo', 'Mrak', 'Brojanje', 'Treći put'].every((t) => [...r.hostBadges].some((b) => b.includes(t))), 'svih pet natpisa preokreta se videlo na TV-u');
  check(!r.errors.length, `bez grešaka na stranicama ${r.errors.join('; ')}`);
  await r.done();
}

// ---------------------------------------------------------------------------
// 💣 Bomba: bot rešava svaki zadatak (kao tests/bomb.cjs) i baca prvom ponuđenom.
const WORD_TO_COLOR = { CRVENU: 'red', PLAVU: 'blue', ZELENU: 'green', 'ŽUTU': 'yellow', 'LJUBIČASTU': 'purple', 'NARANDŽASTU': 'orange' };
const INK_TO_COLOR = { CRVENOM: 'red', PLAVOM: 'blue', ZELENOM: 'green', 'ŽUTOM': 'yellow', 'LJUBIČASTOM': 'purple', 'NARANDŽASTOM': 'orange' };
const taskShots = new Set();
async function bombBot(page, stop, seen) {
  const ARROW = { '⬆️': 'up', '⬇️': 'down', '⬅️': 'left', '➡️': 'right' };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  while (!stop()) {
    try {
      if (await page.locator('.bomb-holder-phone').count()) {
        await page.waitForTimeout(150);
        const has = async (sel) => (await page.locator(sel).count()) > 0;
        const type = await page.evaluate(() => {
          const t = document.querySelector('.bomb-task');
          if (!t) return null;
          for (const [sel, name] of [['.wire', 'wire'], ['.count-grid', 'count'], ['.max-grid', 'max'], ['.math', 'math'], ['.order-grid', 'order'], ['.spell-pad', 'spell'], ['.stroop-grid', 'stroop'], ['.tap-bomb', 'taps'], ['.pump-gauge', 'pump'], ['.odd-grid', 'odd'], ['.keypad', 'code'], ['.arrow-pad', 'arrow'], ['.cool-btn', 'cool'], ['.throw-target', 'throw']]) if (t.querySelector(sel)) return name;
          return null;
        });
        if (type) seen[type] = (seen[type] ?? 0) + 1;
        if (SHOTS && type && !taskShots.has(type)) { taskShots.add(type); await shot(page, `tw-bomb-task-${type}`); }
        if (type === 'wire') await page.click(`.wire-${WORD_TO_COLOR[(await page.locator('.ink').innerText()).trim()]}`);
        else if (type === 'count') await page.click(`.option:text-is("${(await page.locator('.count-grid span').allInnerTexts()).filter((x) => x === '💣').length}")`);
        else if (type === 'max') await page.click(`.option:text-is("${Math.max(...(await page.locator('.max-grid .option').allInnerTexts()).map(Number))}")`);
        else if (type === 'math') await page.click(`.option:text-is("${Function(`return (${(await page.locator('.math').innerText()).replace('= ?', '').replace('−', '-').replace('×', '*')})`)()}")`);
        else if (type === 'order') { const n = await page.locator('.order-grid button').count(); for (let k = 1; k <= n; k++) await page.click(`.order-cell[data-v="${k}"]`); }
        else if (type === 'spell') { for (const ch of (await page.locator('.code-digits b').allInnerTexts()).join('')) await page.locator('.spell-pad .key:not([disabled])', { hasText: ch }).first().click(); }
        else if (type === 'stroop') await page.click(`.stroop-word[data-ink="${INK_TO_COLOR[(await page.locator('.bomb-task h2 .ink').innerText()).trim()]}"]`);
        else if (type === 'taps') { const need = Number((await page.locator('.tap-bomb span').innerText()).split('/')[1]); for (let i = 0; i < need; i++) await page.click('.tap-bomb'); }
        else if (type === 'pump') {
          const lo = Number(await page.locator('.pump-gauge').getAttribute('data-lo'));
          while (Number(await page.locator('.pump-gauge').getAttribute('data-level')) < lo) await page.click('.pump-btn');
          await page.click('[data-bomb=pump-done]');
        } else if (type === 'odd') {
          const cells = await page.locator('.odd-cell').allInnerTexts();
          await page.locator('.odd-cell').nth(cells.findIndex((c) => cells.filter((x) => x === c).length === 1)).click();
        } else if (type === 'code') { for (const d of await page.locator('.code-digits b').allInnerTexts()) await page.click(`.key[data-v="${d}"]`); }
        else if (type === 'arrow') {
          const flip = (await page.locator('.bomb-task h2').innerText()).includes('SUPROTNO');
          const dir = ARROW[(await page.locator('.arrow-big').innerText()).trim()];
          await page.click(`.arrow-btn[data-v="${flip ? OPP[dir] : dir}"]`);
        } else if (type === 'cool') {
          const box = await page.locator('.cool-btn').boundingBox();
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.down(); await page.waitForTimeout(2800); await page.mouse.up();
        } else if (type === 'throw') await page.locator('.throw-target').first().click();
        else if (await has('.pump-btn')) await page.click('.pump-btn');
      }
    } catch { /* ekran se promenio */ }
    await page.waitForTimeout(100);
  }
}

// Dve bombe (5 igrača), samo u krug, vruć krompir.
async function bomb(browser) {
  console.log('💣 bomb: two,ring,potato (5 igrača) · hard,short,silent (3 igrača)');
  let r = await room(browser, 'bomb', { n: 5, speed: 0.3, twist: 'two,ring,potato' });
  let stop = false;
  const seen = {};
  let bots = r.bots.map((b) => bombBot(b.page, () => stop, seen));
  // Glavni ekran: koliko bombi istovremeno, i da li bacanja u „krugu“ idu redom.
  await r.spy.evaluate(() => {
    window.track = { maxBombs: 0, ringOk: true, ringPasses: 0, potatoPasses: 0, sums: {} };
    let prev = null;
    setInterval(() => {
      const g = window.lastState?.game;
      if (!g || g.id !== 'bomb') return;
      if (g.step === 'live') {
        window.track.maxBombs = Math.max(window.track.maxBombs, g.bombs.filter((b) => !b.gone).length);
        const b = g.bombs[0];
        if (prev && prev.round === g.round && prev.seq !== b.seq && b.from) {
          if (g.twist === 'ring') {
            window.track.ringPasses += 1;
            const i = g.ring.indexOf(b.from);
            if (g.ring[(i + 1) % g.ring.length] !== b.holder) window.track.ringOk = false;
          }
          if (g.twist === 'potato') window.track.potatoPasses += 1;
        }
        prev = { round: g.round, seq: b.seq };
      }
      if (g.step === 'boom') window.track.sums[g.round] = window.lastState.players.reduce((s, p) => s + p.score, 0);
    }, 40);
  });
  if (SHOTS) {
    await r.host.waitForSelector('.bomb-live.two-bombs', { timeout: 30000 });
    await r.host.waitForTimeout(400);
    await shot(r.host, 'tw-bomb-two-tv');
    await r.host.waitForSelector('.bomb-ring', { timeout: 60000 });
    await r.host.waitForTimeout(400);
    await shot(r.host, 'tw-bomb-ring-tv');
  }
  await r.host.waitForSelector('.final', { timeout: 120000 });
  stop = true;
  await Promise.all(bots);
  let t = await r.spy.evaluate(() => window.track);
  const s = await r.scores();
  console.log('  poeni:', JSON.stringify(s), '| praćenje:', JSON.stringify(t), '| natpisi:', [...r.hostBadges].join(', '));
  check(t.maxBombs === 2, 'Dve bombe: dve bombe istovremeno u igri');
  check(Object.values(s).reduce((a, b) => a + b, 0) === 8, 'zbir poena: 2 eksplozije (5 igrača: +2 svaka) + 1 + 1 = 8');
  check(t.ringOk && t.ringPasses >= 2, `Samo u krug: svako bacanje ide sledećem u krugu (${t.ringPasses} bacanja)`);
  check(t.potatoPasses >= 3, `Vruć krompir: brza bacanja bez zadatka (${t.potatoPasses})`);
  check(['Dve bombe', 'Samo u krug', 'Vruć krompir'].every((x) => [...r.hostBadges].some((b) => b.includes(x))), 'natpisi preokreta su se videli na TV-u');
  check(!r.errors.length, `bez grešaka na stranicama ${r.errors.join('; ')}`);
  await r.done();

  r = await room(browser, 'bomb', { n: 3, speed: 0.3, twist: 'hard,short,silent' });
  stop = false;
  const seen2 = {};
  bots = r.bots.map((b) => bombBot(b.page, () => stop, seen2));
  await r.spy.evaluate(() => {
    window.track = { heat: {}, start: {}, len: {} };
    setInterval(() => {
      const g = window.lastState?.game;
      if (!g || g.id !== 'bomb') return;
      if (g.step === 'live') {
        window.track.heat[g.twist] = Math.max(window.track.heat[g.twist] ?? 0, g.heat);
        window.track.start[g.round] ??= performance.now();
      }
      if (g.step === 'boom' && window.track.start[g.round] && !window.track.len[g.twist]) window.track.len[g.twist] = Math.round(performance.now() - window.track.start[g.round]);
    }, 40);
  });
  if (SHOTS) {
    await r.bots[0].page.waitForSelector('.bomb-holder-phone, .bomb-watch', { timeout: 30000 });
    for (const b of r.bots) if (await b.page.locator('.bomb-holder-phone').count()) await shot(b.page, 'tw-bomb-hard-phone');
  }
  await r.host.waitForSelector('.final', { timeout: 120000 });
  stop = true;
  await Promise.all(bots);
  t = await r.spy.evaluate(() => window.track);
  console.log('  praćenje:', JSON.stringify(t), '| zadaci:', JSON.stringify(seen2), '| natpisi:', [...r.hostBadges].join(', '));
  check(t.heat.silent === 0, 'Tihi fitilj: nema vrućine (tresenja) cele runde');
  check(t.len.short < 4500, `Kratak fitilj: runda kratka (${t.len.short} ms pri brzini 0,3)`);
  check(['Teški zadaci', 'Kratak fitilj', 'Tihi fitilj'].every((x) => [...r.hostBadges].some((b) => b.includes(x))), 'natpisi preokreta su se videli na TV-u');
  check(!r.errors.length, `bez grešaka na stranicama ${r.errors.join('; ')}`);
  console.log('  vrste zadataka (sve probe):', JSON.stringify({ ...seen, ...seen2 }));
  await r.done();
}

// ---------------------------------------------------------------------------
// 🐔 Kukavica: zlatni balon, slepo, veliki lav. Đorđe izlazi čim može, Mika na ❓ (ili ≥ 4), Žika nikad.
async function chicken(browser) {
  console.log('🐔 chicken: gold,blind,lion');
  const r = await room(browser, 'chicken', { n: 3, speed: 0.5, twist: 'gold,blind,lion' });
  let finished = false;
  const run = async (page, want) => {
    while (!finished) {
      try {
        const t = await page.locator('#p-value').innerText({ timeout: 100 }).catch(() => null);
        if (t != null && want(t)) await page.click('.tap-zone');
      } catch { /* */ }
      await page.waitForTimeout(40);
    }
  };
  const [dj, mika] = r.bots;
  const bots = [run(dj.page, (t) => t !== '0'), run(mika.page, (t) => t === '❓' || Number(t) >= 4)];
  await r.spy.evaluate(() => {
    window.res = {}; window.blindShown = false;
    setInterval(() => {
      const g = window.lastState?.game;
      if (!g || g.id !== 'chicken') return;
      if (g.step === 'live' && g.twist === 'blind' && g.value === null) window.blindShown = true;
      if (g.step === 'pop') window.res[g.twist] = g.result;
    }, 40);
  });
  if (SHOTS) {
    await r.host.waitForSelector('.crash-value.gold', { timeout: 30000 });
    await r.host.waitForTimeout(1500);
    await shot(r.host, 'tw-chicken-gold-tv');
  }
  await r.host.waitForSelector('.final', { timeout: 120000 });
  finished = true;
  await Promise.all(bots);
  const res = await r.spy.evaluate(() => window.res);
  const blindShown = await r.spy.evaluate(() => window.blindShown);
  const s = await r.scores();
  console.log('  poeni:', JSON.stringify(s), '| pucanja:', JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.bust]))), '| natpisi:', [...r.hostBadges].join(', '));
  check(s['Žika'] === 0, `Žika nikad ne izlazi → 0 (ima ${s['Žika']})`);
  check(res.gold?.timeline.every((x) => x.value % 2 === 0) && res.gold.bust % 2 === 0, 'Zlatni balon: sve vrednosti su duple (parne)');
  check(res.blind?.bust <= 3 || blindShown, 'Slepo: posle 3 tabla više ne zna broj (❓)');
  check(res.lion?.timeline.find((x) => x.id === res.lion.lion)?.bonus === 3, 'Veliki lav: poslednji izašli dobija +3');
  check(['Zlatni balon', 'Slepo', 'Veliki lav'].every((x) => [...r.hostBadges].some((b) => b.includes(x))), 'natpisi preokreta su se videli na TV-u');
  check(!r.errors.length, `bez grešaka na stranicama ${r.errors.join('; ')}`);
  await r.done();
}

const GAMES = { clock, reflex, bomb, chicken };

(async () => {
  const browser = await chromium.launch();
  const list = ONLY === 'all' ? Object.keys(GAMES) : ONLY.split(',');
  for (const name of list) await GAMES[name](browser);
  await browser.close();
  if (fail.length) { console.error('GREŠKE:', fail); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
