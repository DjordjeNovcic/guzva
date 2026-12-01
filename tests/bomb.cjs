// Automatska proba Bombe: glavni ekran + 3 igrača koji rešavaju zadatke i bacaju bombu.
//   python3 -m http.server 4180 &
//   node tests/bomb.cjs [http://localhost:4180] [folder-za-slike]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const SHOTS = process.argv[3] || null;
// Podrazumevano lokalno; LUDNICA_NET=emu → preko Firebase emulatora
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;
const WORD_TO_COLOR = { CRVENU: 'red', PLAVU: 'blue', ZELENU: 'green', 'ŽUTU': 'yellow', 'LJUBIČASTU': 'purple', 'NARANDŽASTU': 'orange' };
const INK_TO_COLOR = { CRVENOM: 'red', PLAVOM: 'blue', ZELENOM: 'green', 'ŽUTOM': 'yellow', 'LJUBIČASTOM': 'purple', 'NARANDŽASTOM': 'orange' };

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));

  const host = await context.newPage();
  await host.setViewportSize({ width: 1440, height: 900 });
  watch(host, 'host');
  await host.goto(`${BASE}/?host${FLAG}&autoready&only&twist=off&speed=0.3`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');

  const players = [];
  for (const name of ['Đorđe', 'Mika', 'Žika']) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 390, height: 844 });
    watch(page, name);
    await page.goto(`${BASE}/?room=${code}${FLAG}`);
    await page.fill('input[name=name]', name);
    await page.locator('.avatar-pick').nth(players.length + 4).click();
    await page.click('button[type=submit]');
    await page.waitForSelector('.center-card');
    players.push({ name, page });
  }

  // Igru bira glavni ekran, pokreće prvi igrač.
  await host.click('[data-game=bomb]');
  await players[0].page.click('[data-action=games]');
  await players[0].page.waitForSelector('.game-chip.on[data-game=bomb]');
  if (SHOTS) {
    await host.screenshot({ path: `${SHOTS}/b1-soba.png` });
    await players[0].page.screenshot({ path: `${SHOTS}/b1-telefon-soba.png` });
  }
  await players[0].page.click('[data-action=start]');

  const stats = { wire: 0, math: 0, taps: 0, pump: 0, odd: 0, code: 0, arrow: 0, cool: 0, order: 0, count: 0, spell: 0, max: 0, stroop: 0, overload: 0, wrong: 0, throws: 0 };
  let finished = false;
  const shot = {};

  // Bot: dok traje igra, ako je bomba kod njega — reši zadatak i baci je.
  const bot = async ({ name, page }) => {
    let mistakeLeft = name === 'Mika' ? 1 : 0;
    let overpump = name === 'Žika' ? 1 : 0; // Žika jednom namerno prenapumpa
    while (!finished) {
      try {
        if (await page.locator('.bomb-holder-phone').count()) {
          await page.waitForTimeout(250);
          if (await page.locator('.wire').count()) {
            const word = (await page.locator('.ink').innerText()).trim();
            let color = WORD_TO_COLOR[word];
            if (mistakeLeft) { mistakeLeft--; stats.wrong++; color = Object.values(WORD_TO_COLOR).find((c) => c !== color); }
            else stats.wire++;
            if (SHOTS && !shot.wire) { shot.wire = 1; await page.screenshot({ path: `${SHOTS}/b3-telefon-zica.png` }); }
            await page.click(`.wire-${color}`);
          } else if (await page.locator('.count-grid').count()) {
            const items = await page.locator('.count-grid span').allInnerTexts();
            stats.count++;
            await page.click(`.option:text-is("${items.filter((x) => x === '💣').length}")`);
          } else if (await page.locator('.max-grid').count()) {
            const nums = (await page.locator('.max-grid .option').allInnerTexts()).map(Number);
            stats.max++;
            await page.click(`.option:text-is("${Math.max(...nums)}")`);
          } else if (await page.locator('.option').count()) {
            const text = (await page.locator('.math').innerText()).replace('= ?', '').replace('−', '-').replace('×', '*');
            const answer = Function(`return (${text})`)();
            stats.math++;
            await page.click(`.option:text-is("${answer}")`);
          } else if (await page.locator('.order-grid').count()) {
            const n = await page.locator('.order-grid button').count();
            stats.order++;
            for (let k = 1; k <= n; k++) await page.click(`.order-cell[data-v="${k}"]`);
          } else if (await page.locator('.spell-pad').count()) {
            const word = (await page.locator('.code-digits b').allInnerTexts()).join('');
            stats.spell++;
            for (const ch of word) await page.locator('.spell-pad .key:not([disabled])', { hasText: ch }).first().click();
          } else if (await page.locator('.stroop-grid').count()) {
            const ink = INK_TO_COLOR[(await page.locator('.bomb-task h2 .ink').innerText()).trim()];
            stats.stroop++;
            await page.click(`.stroop-word[data-ink="${ink}"]`);
          } else if (await page.locator('.tap-bomb').count()) {
            const need = Number((await page.locator('.tap-bomb span').innerText()).split('/')[1]);
            stats.taps++;
            for (let i = 0; i < need; i++) await page.click('.tap-bomb');
          } else if (await page.locator('.pump-gauge').count()) {
            const gauge = page.locator('.pump-gauge');
            const lo = Number(await gauge.getAttribute('data-lo'));
            if (overpump) {
              overpump--; stats.overload++;
              for (let i = 0; i < 14 && (await page.locator('.pump-btn').count()); i++) await page.click('.pump-btn');
            } else {
              stats.pump++;
              while (Number(await page.locator('.pump-gauge').getAttribute('data-level')) < lo) await page.click('.pump-btn');
              await page.click('[data-bomb=pump-done]');
            }
          } else if (await page.locator('.odd-grid').count()) {
            const cells = await page.locator('.odd-cell').allInnerTexts();
            const odd = cells.findIndex((c) => cells.filter((x) => x === c).length === 1);
            stats.odd++;
            await page.locator('.odd-cell').nth(odd).click();
          } else if (await page.locator('.keypad').count()) {
            const digits = await page.locator('.code-digits b').allInnerTexts();
            stats.code++;
            for (const d of digits) await page.click(`.key[data-v="${d}"]`);
          } else if (await page.locator('.arrow-pad').count()) {
            const ARROW = { '⬆️': 'up', '⬇️': 'down', '⬅️': 'left', '➡️': 'right' };
            const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
            const flip = (await page.locator('.bomb-task h2').innerText()).includes('SUPROTNO');
            const dir = ARROW[(await page.locator('.arrow-big').innerText()).trim()];
            stats.arrow++;
            await page.click(`.arrow-btn[data-v="${flip ? OPP[dir] : dir}"]`);
          } else if (await page.locator('.cool-btn').count()) {
            stats.cool++;
            const box = await page.locator('.cool-btn').boundingBox();
            await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
            await page.mouse.down();
            await page.waitForTimeout(2800);
            await page.mouse.up();
          } else if (await page.locator('.throw-target').count()) {
            if (SHOTS && !shot.throw) { shot.throw = 1; await page.screenshot({ path: `${SHOTS}/b4-telefon-baci.png` }); }
            await page.locator('.throw-target').first().click();
            stats.throws++;
          }
        }
      } catch { /* ekran se promenio usred klika — probaj ponovo */ }
      await page.waitForTimeout(120);
    }
  };
  const bots = players.map(bot);

  if (SHOTS) {
    await host.waitForSelector('.game-intro');
    await host.screenshot({ path: `${SHOTS}/b2-uvod.png` });
    await host.waitForSelector('.bomb-live.heat-2', { timeout: 30000 });
    await host.screenshot({ path: `${SHOTS}/b3-uzivo.png` });
    await host.waitForSelector('.bomb-boom', { timeout: 30000 });
    await host.waitForTimeout(900);
    await host.screenshot({ path: `${SHOTS}/b5-bum.png` });
  }

  await host.waitForSelector('.final', { timeout: 90000 });
  finished = true;
  await Promise.all(bots);
  await host.waitForTimeout(1200);
  if (SHOTS) await host.screenshot({ path: `${SHOTS}/b6-kraj.png` });

  const total = await host.locator('.podium-spot .score').allInnerTexts();
  console.log('poeni:', total.join(', '), '| zadaci:', JSON.stringify(stats));
  await browser.close();

  // 3 runde × (−2 + 1 + 1) = 0 ukupno
  const sum = total.reduce((s, t) => s + parseInt(t, 10), 0);
  if (sum !== 0) errors.push(`zbir poena treba da bude 0, a jeste ${sum}`);
  if (stats.throws < 2) errors.push('premalo bacanja');
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
