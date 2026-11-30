// Automatska proba Konopca + Točka kazne: Đorđe vesla brzo, Mika i Žika sporo, Žika jednom
// udari isti palac dvaput (ne sme da se računa). Pre igre Mika upiše kaznu; posle igre se vrti točak.
//   python3 -m http.server 4180 &
//   node tests/rope.cjs [http://localhost:4180] [folder-za-slike]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const SHOTS = process.argv[3] || null;
// Podrazumevano lokalno; LUDNICA_NET=emu → preko Firebase emulatora
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));

  const host = await context.newPage();
  await host.setViewportSize({ width: 1440, height: 900 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&twist=off&speed=0.4`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');
  // Poeni u samoj igri (pre pretvaranja u bodove za žurku) — slušamo stanje koje šalje glavni ekran.
  const phoneTap = await context.newPage();
  await phoneTap.goto(`${BASE}/?room=XXXX${FLAG}`);
  await phoneTap.evaluate((room) => {
    const ch = new BroadcastChannel(`ludnica:${room}`);
    ch.onmessage = (e) => { if (e.data?.type === 'state') window.lastState = e.data.payload; };
  }, code);

  const bots = [
    { name: 'Đorđe', every: 60 },
    { name: 'Mika', every: 220 },
    { name: 'Žika', every: 200 },
  ];
  for (const [i, bot] of bots.entries()) {
    bot.page = await context.newPage();
    await bot.page.setViewportSize({ width: 390, height: 844 });
    watch(bot.page, bot.name);
    await bot.page.goto(`${BASE}/?room=${code}${FLAG}`);
    await bot.page.fill('input[name=name]', bot.name);
    await bot.page.locator('.avatar-pick').nth(i + 3).click();
    await bot.page.click('button[type=submit]');
    await bot.page.waitForSelector('.center-card');
  }

  // Kazna sa telefona; kucanje ne sme da se izgubi kad se ekran osveži (npr. neko uđe).
  const mika = bots[1].page;
  await mika.click('[data-action=penalties]');
  await mika.click('input[name=penalty]');
  await mika.keyboard.type('Pevaj kao Ce');
  await host.click('[data-game=rope]'); // osveži sve telefone usred kucanja
  await mika.waitForTimeout(200);
  await mika.keyboard.type('ca 🎤');
  const typed = await mika.inputValue('input[name=penalty]');
  if (typed !== 'Pevaj kao Ceca 🎤') errors.push(`kucanje prekinuto osvežavanjem: „${typed}“`);
  await mika.keyboard.press('Enter');
  await host.waitForSelector('.penalty-count b:text-is("1")');
  if (SHOTS) await mika.screenshot({ path: `${SHOTS}/r0-telefon-kazna.png` });

  await bots[0].page.click('[data-action=games]');
  await bots[0].page.waitForSelector('.game-chip.on[data-game=rope]');
  await bots[0].page.click('[data-action=start]');

  // Veslanje u samoj stranici: naizmenično L/R svakih `every` ms dok traje vučenje.
  const row = (bot) => bot.page.evaluate(({ every, cheat }) => new Promise((resolve) => {
    let side = 'L';
    let cheated = false;
    let started = false;
    const stopAt = performance.now() + 120000;
    const tick = () => {
      if (performance.now() > stopAt || (started && document.querySelector('.center-card'))) return resolve();
      const btn = document.querySelector(`.oar[data-rope="${side}"]`);
      if (btn) {
        started = true;
        btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        if (cheat && !cheated) { cheated = true; btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); }
        side = side === 'L' ? 'R' : 'L';
      }
      setTimeout(tick, every);
    };
    tick();
  }), { every: bot.every, cheat: bot.name === 'Žika' });
  const rowing = Promise.all(bots.map(row));

  if (SHOTS) {
    await host.waitForSelector('.rope-live h1:has-text("Jedan na jedan")', { timeout: 30000 });
    await host.waitForSelector('.rope-go', { timeout: 30000 });
    await host.waitForTimeout(3000);
    await host.screenshot({ path: `${SHOTS}/r1-vuci.png` });
    await bots[1].page.screenshot({ path: `${SHOTS}/r1-telefon.png` });
    await host.waitForSelector('.rope-team.won, .rope-live h1:has-text("Nerešeno")', { timeout: 60000 });
    await host.waitForTimeout(800);
    await host.screenshot({ path: `${SHOTS}/r2-rezultat.png` });
  }

  await host.waitForSelector('.final', { timeout: 180000 });
  await rowing;
  const podium = await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('postolje:', podium.join(' | '));
  const gameScores = await phoneTap.evaluate(() => window.lastState.players.map((p) => p.score));
  const total = gameScores.reduce((x, y) => x + y, 0);
  const gains = await phoneTap.evaluate(() => window.lastState.players.map((p) => p.gain));
  console.log('poeni u igri:', gameScores.join(', '), '→ bodovi za žurku:', gains.join(', '));
  // Sa troje: tri dvoboja jedan na jedan (A–B, B–C, C–A), pobednik +3, bez „najjačih ruku“ → 9.
  if (total !== 9) errors.push(`zbir poena ${total}, a sa troje igrača treba 9 (3 dvoboja × 3)`);

  // Točak kazne: pokreće ga prvi igrač sa telefona.
  await bots[0].page.click('[data-action=spin]');
  await host.waitForSelector('.wheel');
  if (SHOTS) {
    await host.waitForTimeout(1500);
    await host.screenshot({ path: `${SHOTS}/r3-tocak.png` });
  }
  await host.waitForSelector('.wheel-result.show', { timeout: 20000 });
  const penalty = await host.locator('.wheel-result').innerText();
  const victim = await host.locator('.wheel-stage h1 b').innerText();
  console.log(`kazna za ${victim}: ${penalty}`);
  const phoneOfVictim = bots.find((b) => b.name === victim).page;
  await phoneOfVictim.waitForSelector('.wheel-phone.victim .penalty-text');
  if ((await phoneOfVictim.locator('.penalty-text').innerText()) !== penalty) errors.push('telefon žrtve ne pokazuje istu kaznu');
  if (SHOTS) {
    await host.waitForTimeout(600);
    await host.screenshot({ path: `${SHOTS}/r4-kazna.png` });
    await phoneOfVictim.screenshot({ path: `${SHOTS}/r4-telefon-kazna.png` });
  }

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
