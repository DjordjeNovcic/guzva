import { startHost } from './host.js';
import { startPlayer } from './player.js';
import { esc, makeCode } from './ui.js';
import { freeRoomCode } from './net.js';
import { GAME_ORDER } from './games/index.js';

// Instalacija na telefon (PWA): service worker + dugme „Instaliraj“ kad browser to dozvoli.
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  document.querySelector('[data-home-install]')?.removeAttribute('hidden');
});
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
// 21 igra, 23 igre, 25 igara
const gamesWord = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'igra' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'igre' : 'igara');
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

const speed = Number(params.get('speed')) || 1;
const only = params.has('only');
const autoready = params.has('autoready');
const order = params.get('order')?.split(',').filter(Boolean) ?? null;

boot();

async function boot() {
  if (params.has('host') || params.has('online')) {
    app.innerHTML = '<section class="home-card"><h1 class="logo">Ludnica<span>!</span></h1><p class="tagline">Pravim sobu…</p></section>';
    document.body.className = 'home';
    const code = await freeRoomCode(makeCode);
    if (params.has('host')) {
      startHost(app, { speed, only, autoready, order, code });
    } else {
      // Online soba bez TV-a: glavni ekran radi nevidljivo na ovom telefonu,
      // a ovaj telefon je ujedno i prvi igrač.
      startHost(document.createElement('div'), { speed, online: true, only, autoready, order, code });
      startPlayer(app, code, { creator: true });
    }
  } else if (params.get('room')) {
    startPlayer(app, params.get('room').toUpperCase().slice(0, 4));
  } else {
    renderHome(params.has('join') ? 'join' : 'start');
  }
}

// Početna: dva velika dugmeta — „Nova igra“ i „Pridruži se“.
function renderHome(view = 'start', error = '') {
  document.body.className = 'home';
  const touch = matchMedia('(pointer: coarse)').matches;
  const flags = location.search.includes('emu') ? '&emu' : location.search.includes('local') ? '&local' : '';
  const views = {
    start: `
      <p class="tagline">Igre za žurku — ${GAME_ORDER.length} ${gamesWord(GAME_ORDER.length)}, telefoni su kontroleri.</p>
      <div class="home-actions">
        <button class="btn primary big home-btn" data-home="new">🎉 Nova igra</button>
        <button class="btn big home-btn" data-home="join">🚪 Pridruži se igri</button>
      </div>
      ${standalone() ? '' : `
        <button class="link install-btn" data-home-install ${installPrompt ? '' : 'hidden'}>📲 Instaliraj na telefon</button>
        ${isIos ? '<p class="muted small install-ios">📲 Da bude kao aplikacija: <b>Podeli</b> → <b>Dodaj na početni ekran</b></p>' : ''}`}
      <a class="link small privacy-link" href="privacy.html">Privatnost</a>`,
    new: `
      <p class="tagline">Gde će biti tabla sa igrom?</p>
      <div class="mode-cards">
        <a class="mode-card ${touch ? '' : 'recommended'}" href="?host${flags}">
          <span class="mode-emoji">📺</span>
          <b>Na TV-u ili laptopu</b>
          <span>Svi ste zajedno. Ovaj ekran je tabla, a telefoni su kontroleri.</span>
          ${touch ? '' : '<span class="badge">preporuka</span>'}
        </a>
        <a class="mode-card ${touch ? 'recommended' : ''}" href="?online${flags}">
          <span class="mode-emoji">📱</span>
          <b>Samo telefoni</b>
          <span>Svako sa svog telefona — može i na daljinu, uz poziv.</span>
          ${touch ? '<span class="badge">preporuka</span>' : ''}
        </a>
      </div>
      <button class="link" data-home="start">← Nazad</button>`,
    join: `
      <p class="tagline">Upiši šifru sobe (4 slova sa table ili iz poruke)</p>
      <form class="join-code" id="join-form" autocomplete="off">
        <input id="code" name="code" maxlength="4" placeholder="ABCD" autocapitalize="characters" spellcheck="false" inputmode="text" enterkeyhint="go" autofocus>
        <button class="btn primary big" type="submit">Uđi 🚪</button>
        ${error ? `<p class="error">${esc(error)}</p>` : ''}
      </form>
      <button class="link" data-home="start">← Nazad</button>`,
  };
  app.innerHTML = `
    <section class="home-card">
      <h1 class="logo">Ludnica<span>!</span></h1>
      ${views[view]}
    </section>`;

  app.querySelectorAll('[data-home]').forEach((el) => el.addEventListener('click', () => renderHome(el.dataset.home)));
  app.querySelector('[data-home-install]')?.addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    installPrompt = null;
    renderHome(view);
  });
  const form = document.getElementById('join-form');
  if (form) {
    const input = document.getElementById('code');
    const go = () => {
      const code = input.value.trim().toUpperCase();
      if (!/^[A-Z]{4}$/.test(code)) return renderHome('join', 'Šifra ima 4 slova.');
      location.search = `?room=${code}${flags}`;
      return undefined;
    };
    input.addEventListener('input', () => {
      input.value = input.value.toUpperCase().replace(/[^A-ZČĆŠŽĐ]/g, '');
      if (input.value.length === 4) go();
    });
    form.addEventListener('submit', (event) => { event.preventDefault(); go(); });
    input.focus();
  }
}
