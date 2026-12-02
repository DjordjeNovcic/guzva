// Proba: sitnice za sigurnost i moderaciju (lokalno, BroadcastChannel):
//  - ružne reči u imenu i kazni postaju ***
//  - id igrača sa „HTML“ znakovima glavni ekran odbacuje (XSS na svim telefonima)
//  - onaj ko vodi sobu (telefon) i TV mogu da izbace igrača; izbačeni ne može ponovo da uđe
//  - telefon koji je ispao sa spiska (npr. „Nova žurka“ dok je bio zaključan) se sam vrati, bez pucanja
//  - telefon sa drugom verzijom igre dobija „Nova verzija — osveži“
//  - neispravna šifra u linku (?room=A.B#) → ekran za šifru sa porukom, bez pucanja
//  - „smanjeno kretanje“: tajmer (traka) i dalje ide
//   node tests/moderation.cjs [http://localhost:4180]
const { chromium } = require('playwright');

const BASE = process.argv[2] || 'http://localhost:4180';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const errors = [];
  const watch = (page, label) => page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));

  const tv = await context.newPage();
  await tv.setViewportSize({ width: 1280, height: 720 });
  watch(tv, 'TV');
  await tv.goto(`${BASE}/?host&local&order=reflex`);
  const code = (await tv.locator('.room-code').innerText()).replace(/\s/g, '');

  const phones = {};
  for (const name of ['Ana', 'Kurac', 'Mika', 'Pera']) {
    const p = await context.newPage();
    watch(p, name);
    await p.goto(`${BASE}/?room=${code}&local`);
    await p.fill('input[name=name]', name);
    await p.click('button[type=submit]');
    await p.waitForSelector('.lobby-phone');
    phones[name] = p;
  }
  await tv.waitForTimeout(500);
  let names = await tv.locator('.player-grid .player-chip:not(.ghost) .name').allInnerTexts();
  console.log('imena na TV-u:', names.join(', '));
  if (names.some((n) => /kurac/i.test(n)) || !names.includes('***')) errors.push(`ružno ime nije zamenjeno: ${names.join(', ')}`);

  // Kazna sa ružnom reči.
  await phones.Mika.click('[data-action=penalties]');
  await phones.Mika.fill('input[name=penalty]', 'Reci jebiga tri puta');
  await phones.Mika.click('#penalty-form button[type=submit]');
  await tv.waitForTimeout(400);

  // Lažan igrač sa HTML-om u id-ju (lokalno svaka kartica može da pošalje bilo šta).
  await phones.Ana.evaluate((code) => {
    const ch = new BroadcastChannel(`ludnica:${code}`);
    ch.postMessage({ type: 'join', payload: { name: 'XSS', avatar: '🦊', v: 2 }, from: '"><img src=x onerror=alert(1)>' });
  }, code);
  await tv.waitForTimeout(500);
  names = await tv.locator('.player-grid .player-chip:not(.ghost) .name').allInnerTexts();
  if (names.includes('XSS')) errors.push('glavni ekran je primio igrača sa HTML-om u id-ju');

  // Ana (prva, vodi sobu) izbacuje „***“ sa telefona.
  await phones.Ana.click('.who-chip:has-text("***") [data-action=kick-ask]');
  await phones.Ana.click('.kick-confirm [data-action=kick]');
  await phones.Kurac.waitForSelector('.error', { timeout: 5000 }).catch(() => errors.push('izbačeni ne vidi poruku'));
  console.log('izbačeni vidi:', await phones.Kurac.locator('.error').innerText().catch(() => '(ništa)'));
  await tv.waitForTimeout(400);
  names = await tv.locator('.player-grid .player-chip:not(.ghost) .name').allInnerTexts();
  if (names.includes('***')) errors.push('izbačeni je i dalje na TV-u');
  // Izbačeni pokušava ponovo — ne sme da uđe.
  await phones.Kurac.click('button[type=submit]');
  await phones.Kurac.waitForTimeout(1500);
  if (await phones.Kurac.locator('.lobby-phone').count()) errors.push('izbačeni je ponovo ušao');

  // TV izbacuje Peru (✕ pa „Da“).
  await tv.click('.player-chip:has-text("Pera") [data-action=kick-ask]');
  await tv.click('.player-chip:has-text("Pera") [data-action=kick]');
  await tv.waitForTimeout(400);
  names = await tv.locator('.player-grid .player-chip:not(.ghost) .name').allInnerTexts();
  console.log('posle izbacivanja:', names.join(', '));
  if (names.includes('Pera')) errors.push('TV nije izbacio Peru');

  // Mika „ispadne“ sa spiska (kao da je otišao) — telefon mora sam da se vrati.
  const mikaId = await phones.Mika.evaluate(() => sessionStorage.getItem('ludnica:id'));
  await phones.Ana.evaluate(({ code, mikaId }) => {
    new BroadcastChannel(`ludnica:${code}`).postMessage({ type: 'leave', payload: {}, from: mikaId });
  }, { code, mikaId });
  await tv.waitForTimeout(2500);
  names = await tv.locator('.player-grid .player-chip:not(.ghost) .name').allInnerTexts();
  if (!names.includes('Mika')) errors.push('Mika se nije sam vratio u sobu');
  if (!(await phones.Mika.locator('.lobby-phone').count())) errors.push('Mika ne vidi sobu');
  console.log('Mika se sam vratio ✅');

  // Telefon sa drugom verzijom: stigne stanje sa v=99.
  const odd = await context.newPage();
  watch(odd, 'stari');
  await odd.goto(`${BASE}/?room=${code}&local`);
  // Kartica ne prima svoje poruke — „staro“ stanje šalje druga kartica.
  await phones.Ana.evaluate((code) => {
    new BroadcastChannel(`ludnica:${code}`).postMessage({ type: 'state', payload: { v: 99, phase: 'lobby', players: [] }, from: 'host' });
  }, code);
  await odd.waitForSelector('text=Nova verzija', { timeout: 3000 }).catch(() => errors.push('nema poruke „Nova verzija“'));
  await odd.close();

  // Neispravna šifra u linku.
  const bad = await context.newPage();
  watch(bad, 'loš link');
  await bad.goto(`${BASE}/?room=A.B%23&local`);
  await bad.waitForSelector('#join-form .error', { timeout: 3000 }).catch(() => errors.push('neispravna šifra: nema poruke'));
  if (await bad.locator('.crash-bar').count()) errors.push('neispravna šifra: traka „Nešto je zapelo“');
  await bad.close();

  // Smanjeno kretanje: tajmer na kraju igre i dalje „curi“.
  await tv.emulateMedia({ reducedMotion: 'reduce' });
  const anim = await tv.evaluate(() => {
    const d = document.createElement('div');
    d.className = 'countdown';
    d.innerHTML = '<div style="animation-duration:5000ms"></div>';
    document.body.append(d);
    const name = getComputedStyle(d.firstChild).animationName;
    d.remove();
    return { name, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
  });
  console.log('smanjeno kretanje, tajmer:', anim);
  if (anim.reduced && anim.name !== 'drain') errors.push('tajmer je zaustavljen uz „smanjeno kretanje“');

  // Kazna je očišćena (TV ih ne prikazuje, pa proveravamo sačuvanu žurku).
  const pens = await tv.evaluate(() => JSON.parse(localStorage.getItem('ludnica:host:tv')).penalties.map((p) => p.text));
  console.log('kazne:', pens);
  if (!pens.length || pens.some((t) => /jeb/i.test(t))) errors.push(`kazna nije očišćena: ${pens}`);

  await browser.close();
  if (errors.length) { console.error('GREŠKE:', errors); process.exit(1); }
  console.log('OK ✅');
})().catch((e) => { console.error(e); process.exit(1); });
