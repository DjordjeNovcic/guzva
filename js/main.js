import { startHost } from './host.js';
import { startPlayer } from './player.js';
import { esc } from './ui.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

const speed = Number(params.get('speed')) || 1;
const only = params.has('only');
const autoready = params.has('autoready');
const order = params.get('order')?.split(',').filter(Boolean) ?? null;

if (params.has('host')) {
  startHost(app, { speed, only, autoready, order });
} else if (params.has('online')) {
  // Online soba bez TV-a: glavni ekran radi nevidljivo na ovom telefonu,
  // a ovaj telefon je ujedno i prvi igrač.
  const code = startHost(document.createElement('div'), { speed, online: true, only, autoready });
  startPlayer(app, code, { creator: true });
} else if (params.get('room')) {
  startPlayer(app, params.get('room').toUpperCase().slice(0, 4));
} else {
  renderHome();
}

function renderHome(error = '') {
  document.body.className = 'home';
  app.innerHTML = `
    <section class="home-card">
      <h1 class="logo">Gužva<span>!</span></h1>
      <p class="tagline">Igre za društvo. Laptop ili TV je tabla, telefoni su kontroleri.</p>

      <form class="join-code" id="join-form" autocomplete="off">
        <label for="code">Šifra sobe</label>
        <div class="row">
          <input id="code" name="code" maxlength="4" placeholder="ABCD" autocapitalize="characters" spellcheck="false">
          <button class="btn primary" type="submit">Uđi 📱</button>
        </div>
        ${error ? `<p class="error">${esc(error)}</p>` : ''}
      </form>

      <div class="divider"><span>ili</span></div>

      <a class="btn big" href="?host">📺 Napravi sobu (glavni ekran)</a>
      <p class="mode-hint">Laptop ili TV je tabla, svi ste u istoj prostoriji.</p>

      <a class="btn big online-btn" href="?online">🌍 Online soba (bez TV-a)</a>
      <p class="mode-hint">Svako sa svog telefona, gde god da je. Uz to — poziv da se čujete.</p>
    </section>`;

  document.getElementById('join-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const code = document.getElementById('code').value.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) return renderHome('Šifra ima 4 slova.');
    location.search = `?room=${code}`;
  });
}
