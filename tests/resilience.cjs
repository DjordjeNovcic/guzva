// Proba: žurka mora da preživi nezgode.
//  - dva igrača izaberu istog lika → glavni ekran jednom dodeli drugi
//  - igra preskočena dok se čitaju pravila → sledeća ipak kreće sama, a preskočena ne nosi bodove
//  - navijanje: emoji sa telefona proleti preko table
//  - TV stranica se osveži usred žurke → ista soba, bodovi sačuvani, „Nastavi“
//  - igrač zatvori karticu i ponovo otvori link usred žurke → vraća se kao isti igrač
//   node tests/resilience.cjs [http://localhost:4180]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));

  const host = await context.newPage();
  await host.setViewportSize({ width: 1280, height: 720 });
  watch(host, 'TV');
  await host.goto(`${BASE}/?host${FLAG}&speed=0.3&order=reflex,clock,who,rps`);
  const code = (await host.locator('.room-code').innerText()).replace(/\s/g, '');

  const players = [];
  for (const [name, avatar] of [['Ana', 0], ['Mika', 0], ['Žika', 2]]) {
    const p = await context.newPage();
    watch(p, name);
    await p.goto(`${BASE}/?room=${code}${FLAG}`);
    await p.fill('input[name=name]', name);
    await p.locator('.avatar-pick').nth(avatar).click();
    await p.click('button[type=submit]');
    await p.waitForSelector('.center-card');
    players.push(p);
  }
  await host.waitForTimeout(600);
  const avatars = await host.locator('.player-grid .player-chip:not(.ghost) .avatar').allInnerTexts();
  console.log('likovi:', avatars.join(' '));
  if (new Set(avatars).size !== avatars.length) errors.push(`isti lik dvaput: ${avatars.join(' ')}`);

  // Kreće žurka; Refleks se preskoči odmah na pravilima.
  await host.click('[data-action=start]');
  await host.waitForSelector('.game-intro');
  await host.click('[data-action=skip]');
  await host.waitForSelector('.party-final');
  const skippedGain = await host.evaluate(() => [...document.querySelectorAll('.totals li b')].map((b) => b.innerText).join(','));
  console.log('posle preskakanja, ukupno:', skippedGain);
  if (!/^0(,0)*$/.test(skippedGain)) errors.push(`preskočena igra je dala bodove: ${skippedGain}`);
  // Sledeća igra mora da krene sama (12 s × 0,3).
  await host.waitForSelector('.stage[data-game="clock"]', { timeout: 15000 }).catch(() => errors.push('sledeća igra nije krenula sama posle preskakanja'));
  console.log('sledeća igra je krenula sama ✅');

  // Navijanje sa telefona dok traje igra.
  await players[1].evaluate(() => {
    const b = document.createElement('button');
    b.dataset.action = 'react'; b.dataset.e = '🔥';
    document.querySelector('#app').append(b); b.click();
  });
  await host.waitForSelector('.reacts .react', { timeout: 5000 }).catch(() => errors.push('emoji navijanja se nije pojavio na tabli'));

  // TV se osveži usred igre.
  await host.reload();
  await host.waitForSelector('.final.resume', { timeout: 15000 }).catch(() => errors.push('posle osvežavanja nema ekrana „Žurka se nastavlja“'));
  const code2 = await host.evaluate(() => JSON.parse(localStorage.getItem('ludnica:host:tv')).code);
  console.log('soba posle osvežavanja:', code2);
  if (code2 !== code) errors.push(`posle osvežavanja nova soba ${code2} umesto ${code}`);
  await host.waitForFunction(() => !document.querySelector('[data-action=resume]')?.disabled, null, { timeout: 15000 });
  await players[0].waitForSelector('[data-action=resume]', { timeout: 10000 });
  await players[0].click('[data-action=resume]');
  await host.waitForSelector('.stage[data-game="clock"] .game-intro', { timeout: 10000 }).catch(() => errors.push('„Nastavi“ nije ponovo pokrenuo igru'));
  console.log('žurka nastavljena ✅');

  // Žika zatvori karticu i ponovo otvori link.
  await players[2].close();
  await host.waitForTimeout(7000); // stara kartica je stvarno zatvorena (nema više „živ sam“ signala)
  const again = await context.newPage();
  watch(again, 'Žika2');
  await again.goto(`${BASE}/?room=${code}${FLAG}`);
  await again.waitForSelector('[data-action=ready], .center-card, .error', { timeout: 15000 });
  const err = await again.locator('.error').count();
  if (err) errors.push(`povratak igrača odbijen: ${await again.locator('.error').innerText()}`);
  const names = await host.evaluate(() => [...document.querySelectorAll('.ready-chips span')].length);
  console.log('igrača na tabli posle povratka:', names);
  if (names !== 3) errors.push(`posle povratka na tabli je ${names} igrača, a treba 3`);

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
