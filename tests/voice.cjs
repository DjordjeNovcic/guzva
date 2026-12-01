// Proba glasa u online sobi (WebRTC, lažni mikrofon u browseru):
// tri telefona uključe glas (jedno dugme) → svi se povežu; čuju se dok se čitaju pravila,
// tokom igre je tišina, posle igre opet; dugme isključuje glas; muzika ima svoje dugme.
//   node tests/voice.cjs [http://localhost:4180]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const FLAG = `&${process.env.LUDNICA_NET || 'local'}`;

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.grantPermissions(['microphone']);
  const errors = [];
  const v = (p) => p.evaluate(() => window.__ludnicaVoice());

  const creator = await context.newPage();
  creator.on('pageerror', (e) => errors.push(`Đorđe: ${e.message}`));
  await creator.goto(`${BASE}/?online${FLAG}&order=reflex&speed=0.4`);
  await creator.fill('input[name=name]', 'Đorđe');
  await creator.click('button[type=submit]');
  await creator.waitForSelector('.invite-code');
  const code = (await creator.locator('.invite-code').innerText()).trim();
  const phones = [creator];
  for (const name of ['Mika', 'Žika']) {
    const p = await context.newPage();
    p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    await p.goto(`${BASE}/?room=${code}${FLAG}`);
    await p.fill('input[name=name]', name);
    await p.click('button[type=submit]');
    await p.waitForSelector('.center-card');
    phones.push(p);
  }

  // Muzika svira u sobi; kad se uključi glas, sama se utiša.
  for (const p of phones) await p.click('.who-row > .muted');
  await creator.waitForTimeout(600);
  const before = (await creator.evaluate(() => window.__ludnicaVoice()))?.musicVolume ?? 0;
  for (const p of phones) await p.click('[data-action=voice]');
  await creator.waitForTimeout(1500);
  const afterVol = (await creator.evaluate(() => window.__ludnicaVoice()))?.musicVolume ?? 0;
  console.log(`muzika: pre glasa ${before.toFixed(3)} → sa glasom ${afterVol.toFixed(3)}`);
  if (!(before > 0.03 && afterVol < 0.02)) errors.push('muzika se nije utišala kad je uključen glas');
  // Svako treba da ima 2 povezana sagovornika i da prima zvuk od oba.
  const t0 = Date.now();
  let all;
  for (;;) {
    all = await Promise.all(phones.map(v));
    const ok = all.every((d) => Object.values(d.peers).filter((x) => x.state === 'connected' && x.audio).length === 2);
    if (ok || Date.now() - t0 > 20000) break;
    await creator.waitForTimeout(300);
  }
  console.log('veze:', all.map((d) => Object.values(d.peers).map((x) => x.state).join('/')).join(' | '));
  if (!all.every((d) => Object.values(d.peers).filter((x) => x.state === 'connected').length === 2)) errors.push('nisu se svi povezali');
  if (!all.every((d) => d.micLive)) errors.push('mikrofon nije uključen u sobi');
  console.log('u sobi — mikrofon uživo:', all.map((d) => d.micLive).join(', '));

  // Igra krene → dok se čitaju pravila, još se čujemo.
  await creator.click('[data-action=start]');
  await creator.waitForSelector('.ready-bar [data-action=ready]', { timeout: 20000 });
  await creator.waitForTimeout(600);
  const rules = await Promise.all(phones.map(v));
  console.log('pravila — mikrofon uživo:', rules.map((d) => d.micLive).join(', '), '· čujem:', rules.map((d) => d.hearing).join(', '));
  if (!rules.every((d) => d.micLive && d.hearing)) errors.push('ne čujemo se dok se čitaju pravila');
  if (!(await creator.locator('.ready-bar [data-action=voice]').count())) errors.push('nema dugmeta za glas kod „Spreman“');

  // Svi spremni → igra traje → tišina.
  for (const p of phones) await p.click('.ready-bar [data-action=ready]');
  await creator.waitForSelector('.tap-zone', { timeout: 20000 });
  await creator.waitForFunction(() => !document.querySelector('.ready-bar'), null, { timeout: 10000 });
  await creator.waitForTimeout(800);
  const inGame = await Promise.all(phones.map(v));
  console.log('tokom igre — mikrofon uživo:', inGame.map((d) => d.micLive).join(', '));
  if (inGame.some((d) => d.micLive || d.hearing)) errors.push('nije tišina tokom igre');

  // Preskočimo igru → posle igre opet se čujemo.
  await creator.click('.skip-btn');
  await creator.click('[data-action=skip]');
  await creator.waitForSelector('.center-card [data-action=lobby], .center-card [data-action=spin]', { timeout: 20000 });
  await creator.waitForTimeout(800);
  const after = await Promise.all(phones.map(v));
  console.log('posle igre — mikrofon uživo:', after.map((d) => d.micLive).join(', '));
  if (!after.every((d) => d.micLive)) errors.push('mikrofon se nije vratio posle igre');

  // Jedno dugme isključuje glas (i mikrofon i zvuk).
  await phones[1].click('[data-action=voice]');
  await phones[1].waitForTimeout(300);
  const off = await v(phones[1]);
  if (off.enabled || off.micLive || off.hearing) errors.push('dugme ne isključuje glas');
  console.log('Mika isključio glas:', !off.enabled);
  await creator.waitForTimeout(1500);
  const left = await v(creator);
  if (Object.keys(left.peers).length !== 1) errors.push('ostali nisu prekinuli vezu sa Mikom');

  // Muzika: svoje dugme.
  const label = async () => (await phones[2].locator('[data-action=music]').first().innerText()).replace(/\s+/g, ' ');
  const m1 = await label();
  await phones[2].click('[data-action=music]');
  const m2 = await label();
  console.log('muzika:', m1, '→', m2);
  if (m1 === m2) errors.push('dugme za muziku ne radi');

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
