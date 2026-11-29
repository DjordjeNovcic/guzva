import { startHost } from './host.js';
import { startPlayer } from './player.js';
import { esc, makeCode } from './ui.js';
import { freeRoomCode } from './net.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

const speed = Number(params.get('speed')) || 1;
const only = params.has('only');
const autoready = params.has('autoready');
const order = params.get('order')?.split(',').filter(Boolean) ?? null;

boot();

async function boot() {
  if (params.has('host') || params.has('online')) {
    app.innerHTML = '<section class="home-card"><h1 class="logo">Gužva<span>!</span></h1><p class="tagline">Pravim sobu…</p></section>';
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
      <p class="tagline">Party igre za društvo — 16 igara, telefoni su kontroleri.</p>
      <div class="home-actions">
        <button class="btn primary big home-btn" data-home="new">🎉 Nova igra</button>
        <button class="btn big home-btn" data-home="join">🚪 Pridruži se igri</button>
      </div>`,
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
      <h1 class="logo">Gužva<span>!</span></h1>
      ${views[view]}
    </section>`;

  app.querySelectorAll('[data-home]').forEach((el) => el.addEventListener('click', () => renderHome(el.dataset.home)));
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
