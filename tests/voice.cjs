// Proba glasa u online sobi (WebRTC, lažni mikrofon u browseru):
// tri telefona uključe glas → svi se povežu sa svima; tokom igre mikrofon je utišan,
// posle igre opet radi; dugme za mikrofon i zvuk radi.
//   node tests/voice.cjs [http://localhost:4180]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
const FLAG = `&${process.env.GUZVA_NET || 'local'}`;

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.grantPermissions(['microphone']);
  const errors = [];
  const v = (p) => p.evaluate(() => window.__guzvaVoice());

  const creator = await context.newPage();
  creator.on('pageerror', (e) => errors.push(`Đorđe: ${e.message}`));
  await creator.goto(`${BASE}/?online${FLAG}&autoready&order=reflex&speed=0.4`);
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
  for (const p of phones) await p.click('.me-row');
  await creator.waitForTimeout(600);
  const before = (await creator.evaluate(() => window.__guzvaVoice()))?.musicVolume ?? 0;
  for (const p of phones) await p.click('[data-action=voice-on]');
  await creator.waitForTimeout(1500);
  const afterVol = (await creator.evaluate(() => window.__guzvaVoice()))?.musicVolume ?? 0;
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

  // Igra krene → mikrofoni utišani.
  await creator.click('[data-action=start]');
  await creator.waitForSelector('.tap-zone', { timeout: 20000 });
  await creator.waitForTimeout(1000);
  const inGame = await Promise.all(phones.map(v));
  console.log('tokom igre — mikrofon uživo:', inGame.map((d) => d.micLive).join(', '));
  if (inGame.some((d) => d.micLive)) errors.push('mikrofon nije utišan tokom igre');

  // Preskočimo igru → posle igre opet se čujemo.
  await creator.click('.skip-btn');
  await creator.click('[data-action=skip]');
  await creator.waitForSelector('.center-card [data-action=lobby], .center-card [data-action=spin]', { timeout: 20000 });
  await creator.waitForTimeout(800);
  const after = await Promise.all(phones.map(v));
  console.log('posle igre — mikrofon uživo:', after.map((d) => d.micLive).join(', '));
  if (!after.every((d) => d.micLive)) errors.push('mikrofon se nije vratio posle igre');

  // Dugme za mikrofon.
  await phones[1].click('[data-action=voice-mic]');
  const muted = await v(phones[1]);
  if (muted.micLive) errors.push('dugme za mikrofon ne utišava');
  console.log('Mika utišao mikrofon:', !muted.micLive);

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
