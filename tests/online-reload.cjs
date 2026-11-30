// Proba: onaj ko je napravio online sobu osveži stranicu (ili mu iPhone izbaci karticu) usred žurke.
// Soba ostaje ista, on se sam vrati u nju, a žurka se nastavlja dugmetom „Nastavi“.
//   node tests/online-reload.cjs [http://localhost:4180]   (LUDNICA_NET=emu za Firebase emulator)
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const ctxB = process.env.LUDNICA_NET === 'emu' ? await browser.newContext({ viewport: { width: 390, height: 844 } }) : ctxA;
  const creator = await ctxA.newPage();
  creator.on('pageerror', (e) => errors.push(`Đorđe: ${e.message}`));
  await creator.goto(`${BASE}/?online&fresh${FLAG}&order=who,reflex&speed=0.5`);
  await creator.fill('input[name=name]', 'Đorđe');
  await creator.click('button[type=submit]');
  await creator.waitForSelector('.invite-code');
  const code = (await creator.locator('.invite-code').innerText()).trim();
  const guests = [];
  for (const name of ['Mika', 'Žika']) {
    const g = await ctxB.newPage();
    g.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    await g.goto(`${BASE}/?room=${code}${FLAG}`);
    await g.fill('input[name=name]', name);
    await g.click('button[type=submit]');
    await g.waitForSelector('.center-card');
    guests.push(g);
  }
  await creator.click('[data-action=start]');
  await guests[0].waitForSelector('[data-action=ready]', { timeout: 20000 });

  await creator.reload();
  await creator.waitForSelector('[data-action=resume]:not([disabled])', { timeout: 20000 }).catch(() => errors.push('kreator posle osvežavanja ne vidi „Nastavi“'));
  const code2 = await creator.locator('.invite-code').count() ? (await creator.locator('.invite-code').innerText()).trim() : code;
  if (code2 !== code) errors.push(`nova soba ${code2} umesto ${code}`);
  await guests[0].waitForSelector('text=Žurka se nastavlja', { timeout: 20000 }).catch(() => errors.push('gost ne vidi „Žurka se nastavlja“'));
  console.log('posle osvežavanja: ista soba, gosti čekaju nastavak ✅');
  await creator.click('[data-action=resume]');
  await guests[1].waitForSelector('[data-action=ready]', { timeout: 20000 }).catch(async () => { errors.push('igra nije nastavljena'); console.log(await guests[1].locator('#app').innerText(), '|', await creator.locator('#app').innerText()); });
  console.log('žurka nastavljena ✅');

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
