// Automatska proba cele partije Refleksa: glavni ekran + 3 igrača u istom browseru.
//   python3 -m http.server 4180   (u root-u projekta, u drugom terminalu)
//   node tests/play.cjs [http://localhost:4180] [folder-za-slike]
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
  await host.goto(`${BASE}/?host${FLAG}&order=reflex,bomb&twist=off&speed=0.5`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');
  console.log('soba', code);

  const names = ['Đorđe', 'Mika', 'Žika'];
  const players = [];
  for (const name of names) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 390, height: 844 });
    watch(page, name);
    await page.goto(`${BASE}/?room=${code}${FLAG}`);
    await page.fill('input[name=name]', name);
    await page.locator('.avatar-pick').nth(players.length + 2).click();
    await page.click('button[type=submit]');
    await page.waitForSelector('.center-card');
    players.push({ name, page });
  }
  await host.waitForSelector('.player-chip:not(.ghost) >> nth=2');
  if (SHOTS) {
    await host.screenshot({ path: `${SHOTS}/1-soba.png` });
    await players[0].page.screenshot({ path: `${SHOTS}/1-telefon-soba.png` });
  }

  // Igru pokreće prvi igrač (VIP) sa telefona.
  await players[0].page.click('[data-action=start]');

  // Đorđe uvek čeka SAD!, Mika je nestrpljiv u 1. rundi, Žika malo kasni.
  // „Spreman“: igra ne sme da krene dok svi ne stisnu.
  await host.waitForSelector('.ready-strip:has-text("0/3")');
  await players[0].page.click('[data-action=ready]');
  await players[1].page.click('[data-action=ready]');
  await host.waitForSelector('.ready-strip:has-text("2/3")');
  await players[2].page.waitForTimeout(1500);
  if (await players[2].page.locator('.round-label').count()) errors.push('igra je krenula pre nego što su svi bili spremni');
  if (SHOTS) {
    await host.screenshot({ path: `${SHOTS}/0-spreman.png` });
    await players[0].page.screenshot({ path: `${SHOTS}/0-telefon-spreman.png` });
    await players[2].page.screenshot({ path: `${SHOTS}/0-telefon-nije-spreman.png` });
  }
  await players[2].page.click('[data-action=ready]');
  await host.waitForSelector('.ready-strip.go');
  console.log('svi spremni → igra kreće ✅');

  const play = async ({ name, page }, i) => {
    for (let round = 1; round <= 5; round++) {
      await page.waitForSelector(`.round-label:has-text("Runda ${round}/5")`, { timeout: 30000 });
      if (name === 'Mika' && round === 1) {
        await page.click('.tap-zone');
        continue;
      }
      await page.waitForSelector('.tap-zone.signal-go', { timeout: 30000 });
      await page.waitForTimeout(i * 120);
      await page.click('.tap-zone');
      if (SHOTS && round === 2 && i === 0) await page.screenshot({ path: `${SHOTS}/2-telefon-tap.png` });
      await page.waitForSelector('.tap-zone.result', { timeout: 30000 });
    }
  };
  const done = Promise.all(players.map(play));

  if (SHOTS) {
    await host.waitForSelector('.game-intro');
    await host.screenshot({ path: `${SHOTS}/2-uvod.png` });
    await host.waitForSelector('.signal-go');
    await host.screenshot({ path: `${SHOTS}/3-signal.png` });
    await host.waitForSelector('.game-result');
    await host.waitForTimeout(800);
    await host.screenshot({ path: `${SHOTS}/4-rezultat.png` });
    await players[1].page.screenshot({ path: `${SHOTS}/4-telefon-prerano.png` });
  }

  await done;
  await host.waitForSelector('.final', { timeout: 30000 });
  await host.waitForTimeout(1200);
  if (SHOTS) {
    await host.screenshot({ path: `${SHOTS}/5-kraj.png` });
    await players[0].page.screenshot({ path: `${SHOTS}/5-telefon-kraj.png` });
  }

  const scores = await host.locator('.podium-spot').evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
  console.log('pobedničko postolje:', scores.join(' | '));
  // Žurka ide dalje: posle Refleksa sledi nasumična druga igra, a prvi igrač ima „Dalje ▶“.
  const vipSees = await players[0].page.locator('[data-action=next]').count();
  const nextGame = (await host.locator('.next-up b').innerText()).replace(/^\S+\s/, '').trim();
  console.log('VIP vidi „Dalje“:', vipSees === 1, '| sledeća:', nextGame);
  if (vipSees !== 1 || !nextGame || nextGame === 'Refleks') errors.push('posle Refleksa nije ponuđena druga igra');
  // „Dalje ▶“ sa telefona odmah pokreće Bombu, a ukupni poeni ostaju.
  const totalBefore = await host.locator('.totals').innerText();
  // Bodovi za žurku po mestu: pobednik refleksa +10, ostali po mestu (10/7/5/4…), zbir se slaže.
  const totals = await host.locator('.totals li b').allInnerTexts();
  console.log('bodovi za žurku:', totals.join(', '));
  const nums = totals.map(Number).sort((x, y) => y - x);
  if (nums[0] !== 10 || nums.some((n) => ![10, 7, 5, 4, 3, 2, 1, 0].includes(n))) errors.push(`bodovi za žurku nisu po mestu: ${totals}`);
  await players[0].page.click('[data-action=next]');
  await host.waitForSelector(`.game-intro h1:has-text("${nextGame}")`, { timeout: 10000 });
  console.log(`sledeća igra krenula: ${nextGame} ✅`);
  if (!/\d/.test(totalBefore)) errors.push('nema ukupnih poena posle igre');

  await browser.close();
  if (errors.length) {
    console.error('GREŠKE:', errors);
    process.exit(1);
  }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
