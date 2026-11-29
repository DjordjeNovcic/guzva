// Proba glasa „preko baze“ (kad telefoni ne mogu direktno da se povežu):
// ?relayonly isključi direktne veze → glas mora da stigne kroz poruke (sanduče u bazi).
//   node tests/voice-relay.cjs [http://localhost:4180]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';
// Telefoni su odvojeni browseri, pa ide samo preko Firebase-a (emulator ili pravi).
const FLAG = `&${process.env.LUDNICA_NET || 'emu'}&relayonly`;

// Mikrofon iz fajla: Đorđe „priča“ (ton), ostali ćute.
const fs = require('fs');
const os = require('os');
const path = require('path');
function wav(file, loud) {
  const rate = 16000; const n = rate * 30;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(loud ? Math.round(8000 * Math.sin((2 * Math.PI * 440 * i) / rate)) : 0, 44 + i * 2);
  fs.writeFileSync(file, buf);
  return file;
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ludnica-'));
  const errors = [];
  const browsers = [];
  async function phone(loud) {
    const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav(path.join(dir, `${loud ? 'ton' : 'tisina'}.wav`), loud)}`, '--autoplay-policy=no-user-gesture-required'] });
    browsers.push(browser);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.grantPermissions(['microphone']);
    return context.newPage();
  }
  const v = (p) => p.evaluate(() => window.__ludnicaVoice());

  const creator = await phone(true);
  creator.on('pageerror', (e) => errors.push(`Đorđe: ${e.message}`));
  await creator.goto(`${BASE}/?online${FLAG}&order=reflex&speed=0.4`);
  await creator.fill('input[name=name]', 'Đorđe');
  await creator.click('button[type=submit]');
  await creator.waitForSelector('.invite-code');
  const code = (await creator.locator('.invite-code').innerText()).trim();
  const phones = [creator];
  for (const name of ['Mika', 'Žika']) {
    const p = await phone(false);
    p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    await p.goto(`${BASE}/?room=${code}${FLAG}`);
    await p.fill('input[name=name]', name);
    await p.click('button[type=submit]');
    await p.waitForSelector('.center-card');
    phones.push(p);
  }
  for (const p of phones) await p.click('[data-action=voice]');
  await creator.waitForTimeout(5000);
  const room = await Promise.all(phones.map(v));
  console.log('u sobi — poslato/čuto komada:', room.map((d) => `${d.relaySent}/${d.relayHeard}`).join(' | '));
  if (!(room[0].relaySent > 3 && room[1].relayHeard > 3 && room[2].relayHeard > 3)) errors.push('glas preko baze ne stiže');
  if (room[1].relaySent || room[2].relaySent) errors.push('tišina se šalje (treba samo kad neko priča)');
  const marks = await creator.locator('.voice-people').innerText();
  console.log('prikaz:', marks.replace(/\s+/g, ' '));
  if ((marks.match(/📡/g) ?? []).length !== 2) errors.push('nema oznake 📡 za oba druga igrača');

  // Igra traje → ništa se ne šalje.
  await creator.click('[data-action=start]');
  await creator.waitForSelector('.ready-bar [data-action=ready]', { timeout: 20000 });
  for (const p of phones) await p.click('.ready-bar [data-action=ready]');
  await creator.waitForFunction(() => !document.querySelector('.ready-bar'), null, { timeout: 10000 });
  await creator.waitForTimeout(1000);
  const a = await Promise.all(phones.map(v));
  await creator.waitForTimeout(2500);
  const b = await Promise.all(phones.map(v));
  const sentInGame = b.map((d, i) => d.relaySent - a[i].relaySent);
  console.log('tokom igre poslato komada:', sentInGame.join(', '));
  if (sentInGame.some((n) => n > 0)) errors.push('glas se šalje tokom igre');

  for (const b of browsers) await b.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
