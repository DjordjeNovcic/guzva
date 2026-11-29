// Telefon igrača. Prikazuje ono što mu glavni ekran pošalje i šalje nazad dodire.
import { connect, netFlags } from './net.js';
import { AVATARS, esc, joinUrl, morph, store, uid } from './ui.js';
import { musicMuted, musicVolume, needsTap, onSoundState, play, setMusicDucked, setMusicMuted, startMusic, stopMusic, unlock as unlockSound, wake as wakeSound } from './sound.js';
import { GAMES, GAME_ORDER, metaOf } from './games/index.js';
import { renderWheelPlayer } from './wheel.js';
import { createVoice } from './voice.js';

// creator = ovaj telefon je napravio online sobu (i vodi igru u pozadini).
export function startPlayer(app, code, { creator = false } = {}) {
  // Id po kartici (sessionStorage), da više kartica = više igrača.
  let id = store.get('guzva:id', 'session');
  if (!id) { id = uid(); store.set('guzva:id', id, 'session'); }

  const net = connect(code, id);
  const profile = {
    name: store.get('guzva:name') ?? '',
    avatar: store.get('guzva:avatar') ?? AVATARS[Math.floor(Math.random() * AVATARS.length)],
  };
  let state = null;
  let joined = false;
  let joining = false;
  let error = '';
  let hostGone = false;
  let retry = null;
  const local = {}; // stanje koje živi samo na telefonu (npr. trenutak signala)
  let penaltyDraft = '';
  let penaltiesAdded = 0;
  let toast = '';
  let voice = null; // 🎙️ glas (samo u online sobi)
  const link = joinUrl(code, netFlags());

  const pc = {
    id,
    local,
    get state() { return state; },
    send: (type, payload) => net.send(type, payload),
    render,
  };

  net.on(({ type, payload, from }) => {
    if (type === 'aud') { if (from && from !== 'host') voice?.onRelay(from, payload); return; }
    if (from !== 'host') return;
    if (type === 'state') {
      state = payload;
      hostGone = false;
      const me = state.players.find((p) => p.id === id);
      if (me && !joined) {
        joined = true;
        joining = false;
        error = '';
        clearInterval(retry);
        store.set(`guzva:joined:${code}`, '1', 'session');
      }
      // Tabla tek kad si u sobi — inače bi prekrila polje za ime (Firebase odmah šalje
      // trenutno stanje sobe i onome ko tek otvara link).
      if (state.online && joined) {
        voice ??= createVoice({
          myId: id,
          send: (msg) => net.send('rtc', msg),
          sendPeer: (to, data) => net.sendPeer?.(to, 'aud', data),
          onChange: () => { if (talkTime()) render(); },
        });
        voice.sync(state.voice, talkTime());
        updateBoard(state.board);
        playSfx();
        if (state.phase === 'lobby') startMusic();
        else stopMusic();
      }
      if (joined) render();
    }
    if (type === 'full') { error = 'Soba je puna (max 10 igrača).'; joining = false; clearInterval(retry); render(); }
    if (type === 'closed') { hostGone = true; render(); }
    if (type === 'rtc') { voice?.onSignal(payload); return; }
    // Privatne poruke samo za ovaj telefon (npr. tajna uloga u Saboteru).
    if (!['state', 'full', 'closed'].includes(type) && state?.gameId) GAMES[state.gameId]?.onPrivate?.(pc, type, payload);
  });

  function join() {
    profile.name = profile.name.trim().slice(0, 14);
    if (!profile.name) { error = 'Upiši ime 🙂'; return render(); }
    store.set('guzva:name', profile.name);
    store.set('guzva:avatar', profile.avatar);
    joining = true;
    error = '';
    render();
    const startedAt = Date.now();
    const attempt = () => {
      if (joined) return clearInterval(retry);
      net.send('join', profile);
      if (Date.now() - startedAt > 3000 && !error) {
        error = `Soba ${code} nije pronađena. Da li je soba još otvorena?`;
        render();
      }
    };
    clearInterval(retry);
    retry = setInterval(attempt, 1500);
    attempt();
  }

  // Javljamo se glavnom ekranu da smo još tu.
  setInterval(() => { if (joined) net.send('ping'); }, 2000);
  window.addEventListener('pagehide', () => { if (joined) net.send('leave'); });

  // --- ulaz -----------------------------------------------------------------
  app.addEventListener('input', (event) => {
    if (event.target.name === 'name') profile.name = event.target.value;
    if (event.target.name === 'penalty') penaltyDraft = event.target.value;
    // Polja u igrama (ime počinje sa „g-“) pamte šta je otkucano, da osvežavanje ekrana ne obriše tekst.
    if (event.target.name?.startsWith('g-')) {
      local.draft ??= {};
      local.draft[event.target.name] = event.target.value;
    }
  });

  app.addEventListener('submit', (event) => {
    event.preventDefault();
    if (joined && state?.phase === 'game') {
      GAMES[state.gameId].playerSubmit?.(pc, event.target);
      return;
    }
    if (event.target.id === 'penalty-form') {
      const text = penaltyDraft.trim();
      if (text.length < 3) return;
      net.send('penalty', { text });
      penaltyDraft = '';
      penaltiesAdded += 1;
      render();
      return;
    }
    join();
  });

  app.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'avatar') {
      profile.avatar = target.dataset.value;
      app.querySelectorAll('.avatar-pick').forEach((el) => el.classList.toggle('selected', el === target));
    }
    if (action === 'start') net.send('start');
    if (action === 'lobby') net.send('lobby');
    if (action === 'pick') net.send('pick', { game: target.dataset.game });
    if (action === 'spin') net.send('spin');
    if (action === 'next') net.send('next');
    if (action === 'ready') { local.readyKey = gateKey(); net.send('ready'); render(); }
    if (action === 'go') net.send('go');
    if (action === 'voice') {
      if (!voice?.enabled) voice?.enable().then((ok) => { if (ok) { setMusicDucked(true); net.send('voice', { on: true }); voice.sync(state.voice, talkTime()); } });
      else { voice.disable(); setMusicDucked(false); net.send('voice', { on: false }); }
    }
    if (action === 'skip-ask') { local.skipAsk = state.game?.nonce; render(); }
    if (action === 'skip-no') { local.skipAsk = null; render(); }
    if (action === 'skip') { local.skipAsk = null; net.send('skip'); }
    if (action === 'music') { setMusicMuted(!musicMuted()); render(); }
    if (action === 'games') { local.gamesOpen = !local.gamesOpen; render(); }
    if (action === 'penalties') { local.penaltiesOpen = !local.penaltiesOpen; render(); }
    if (action === 'share') share();
  });

  // Svaki dodir „otključava“ zvuk na telefonu (browser ga inače ne pušta).
  document.addEventListener('pointerdown', () => { unlockSound(); voice?.resume(); }, { capture: true });

  // Dodir u igri: pointerdown je brži od click-a (bitno za refleks).
  app.addEventListener('pointerdown', (event) => {
    if (!joined || state?.phase !== 'game') return;
    // Polja za kucanje moraju normalno da dobiju fokus (tastatura na telefonu).
    if (!event.target.closest('input, textarea, select, label')) event.preventDefault();
    if (event.target.closest('[data-action]')) return; // dugmad za žurku (npr. ⏭) nisu potez u igri
    GAMES[state.gameId].playerTap?.(pc, event);
  });
  // Pušten prst — neke igre (Dvoboj) reaguju na to, a iOS samo tad daje dozvolu za senzore.
  const release = (event) => {
    if (!joined || state?.phase !== 'game') return;
    GAMES[state.gameId].playerRelease?.(pc, event);
  };
  app.addEventListener('pointerup', release);
  app.addEventListener('pointermove', (event) => {
    if (!joined || state?.phase !== 'game') return;
    GAMES[state.gameId].playerMove?.(pc, event);
  });
  app.addEventListener('pointercancel', release);
  app.addEventListener('contextmenu', (event) => { if (state?.phase === 'game') event.preventDefault(); });

  // --- prikaz ---------------------------------------------------------------
  function render() {
    document.body.className = 'player';
    if (hostGone) return show(`
      <section class="center-card">
        <div class="huge">📺💤</div>
        <h2>Glavni ekran je zatvoren</h2>
        <p>Kad se soba ponovo otvori, dobićeš novu šifru.</p>
        <a class="btn" href="./">Početna</a>
      </section>`);
    if (!joined) return show(renderJoin());

    const me = state.players.find((p) => p.id === id);
    if (state.phase === 'lobby') return show(renderLobby(me));
    if (state.phase === 'game') {
      const html = GAMES[state.gameId].renderPlayer(pc);
      if (html === null) { // igra traži da ekran ostane kakav jeste (npr. dok se crta)
        document.body.className = `player in-game ${state.online ? 'online' : ''}`;
        return undefined;
      }
      return show(html + readyBar() + skipButton(), 'in-game');
    }
    return show(renderFinal(me));
  }

  // Osvežavanje ekrana ne sme da „pojede“ polje u koje neko upravo kuca.
  function show(html, mode = '') {
    document.body.className = `player ${mode} ${state?.online && joined ? 'online' : ''} ${state?.phase === 'lobby' ? 'board-hidden' : ''}`;
    const focused = document.activeElement?.name;
    app.innerHTML = html;
    if (focused) {
      const el = app.querySelector(`[name="${focused}"]`);
      if (el) {
        el.focus();
        el.setSelectionRange?.(el.value.length, el.value.length);
      }
    }
  }

  function renderJoin() {
    return `
      <form class="join" autocomplete="off">
        ${creator
          ? '<h2 class="online-title">🌍 Online soba</h2><p class="muted">Bez TV-a: svako igra sa svog telefona, gde god da je. Prvo — ko si ti?</p>'
          : `<p class="room-label">Soba <b>${esc(code)}</b></p>`}
        <label for="name">Kako se zoveš?</label>
        <input id="name" name="name" maxlength="14" value="${esc(profile.name)}" placeholder="Ime" ${joining ? 'disabled' : ''}>
        <p class="label">Izaberi lika</p>
        <div class="avatar-grid">
          ${AVATARS.map((a) => `<button type="button" class="avatar-pick ${a === profile.avatar ? 'selected' : ''}" data-action="avatar" data-value="${a}">${a}</button>`).join('')}
        </div>
        ${error ? `<p class="error">${esc(error)}</p>` : ''}
        <button class="btn primary big" type="submit" ${joining ? 'disabled' : ''}>${joining ? 'Ulazim…' : 'Uđi u igru'}</button>
      </form>`;
  }

  function renderLobby(me) {
    const isVip = state.vip === id;
    const inRoom = state.players.filter((p) => p.connected);
    const vip = state.players.find((p) => p.id === state.vip);
    const selected = state.selected ?? [];
    const total = GAME_ORDER.length;

    const start = isVip
      ? (inRoom.length >= 2 && selected.length
        ? `<button class="btn primary big" data-action="start">Kreni žurku ▶ <small>(${selected.length} ${selected.length === 1 ? 'igra' : 'igara'})</small></button>`
        : `<p class="lobby-wait">${selected.length ? `Čekamo još bar jednog igrača${state.online ? ' — pozovi društvo ☝️' : ''}` : 'Štikliraj bar jednu igru 👇'}</p>`)
      : `<p class="lobby-wait">👑 ${esc(vip?.name ?? 'Prvi igrač')} bira igre i pokreće žurku</p>`;

    const gamesOpen = isVip && local.gamesOpen;
    const games = `
      <div class="lobby-box">
        <button class="box-head" data-action="${isVip ? 'games' : ''}" ${isVip ? '' : 'disabled'}>
          <span>🎮 Igre: <b>${selected.length}/${total}</b> · nasumičnim redom</span>
          ${isVip ? `<span class="box-toggle">${gamesOpen ? 'Zatvori ▴' : 'Izmeni ▾'}</span>` : ''}
        </button>
        ${gamesOpen ? `
          <div class="quick-picks small-picks">
            <button class="chip-btn" data-action="pick" data-game="all">✅ Sve</button>
            <button class="chip-btn" data-action="pick" data-game="random5">🎲 Nasumično 5</button>
            <button class="chip-btn" data-action="pick" data-game="blitz">⚡ Blic</button>
            <button class="chip-btn" data-action="pick" data-game="none">Ništa</button>
          </div>
          <div class="games-grid">
            ${GAME_ORDER.map((gid) => {
              const m = metaOf(gid);
              const on = selected.includes(gid);
              return `<button class="game-chip ${on ? 'on' : ''}" data-action="pick" data-game="${gid}"><span class="tick">${on ? '✓' : ''}</span>${m.emoji} ${m.name}${m.min ? ` <small>${m.min}+</small>` : ''}</button>`;
            }).join('')}
          </div>` : ''}
      </div>`;

    const penalties = `
      <div class="lobby-box">
        <button class="box-head" data-action="penalties">
          <span>🎡 Kazne za točak: <b>${state.penaltyCount ?? 0}</b> od društva</span>
          <span class="box-toggle">${local.penaltiesOpen ? 'Zatvori ▴' : 'Dodaj ▾'}</span>
        </button>
        ${local.penaltiesOpen ? `
          <form id="penalty-form" class="penalty-form" autocomplete="off">
            <div class="row">
              <input id="penalty" name="penalty" maxlength="80" placeholder="npr. Otpevaj himnu 🎤" value="${esc(penaltyDraft)}">
              <button class="btn" type="submit">➕</button>
            </div>
            ${penaltiesAdded ? `<p class="muted small">Dodao/la si ${penaltiesAdded} ✅</p>` : ''}
          </form>` : ''}
      </div>`;

    return `
      <section class="lobby-phone center-card">
        <header class="me-row">
          <span class="me-avatar">${me.avatar}</span>
          <div class="me-text"><b>${esc(me.name)}</b><small>${isVip ? '👑 ti vodiš sobu' : 'unutra si! 🎉'}</small></div>
        </header>
        ${state.online ? renderInvite() : '<p class="lobby-tv">📺 Gledaj u glavni ekran</p>'}
        <div class="who-row">
          <span class="muted">U sobi (${inRoom.length}):</span>
          ${inRoom.map((p) => `<span class="who-chip ${p.id === id ? 'me' : ''} ${voice?.talking(p.id) ? 'talking' : ''}">${p.avatar} ${esc(p.name)}${(state.voice ?? []).includes(p.id) ? ' 🎙️' : ''}</span>`).join('')}
        </div>
        ${state.online ? voiceBar() : ''}
        ${start}
        ${games}
        ${penalties}
      </section>`;
  }

  function renderFinal(me) {
    const isVip = state.vip === id;
    const party = state.party ?? { done: true, index: 0, queue: [] };
    const medalFor = (place) => ['🥇', '🥈', '🥉'][place - 1] ?? '🎉';

    if (state.wheel) {
      return `
        <section class="center-card wheel-phone ${state.wheel.victim === id ? 'victim' : ''}">
          ${renderWheelPlayer(state.wheel, id, state.players)}
          ${isVip && state.wheel.done ? '<button class="btn primary big" data-action="lobby">Nova žurka 🎉</button>' : ''}
          ${state.online ? voiceBar() : ''}
        </section>`;
    }

    const totals = [...state.players].sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
    const totalPlace = totals.filter((p) => (p.total ?? 0) > (me?.total ?? 0)).length + 1;

    // Kraj cele žurke.
    if (party.done) {
      return `
        <section class="center-card">
          <div class="huge">${medalFor(totalPlace)}</div>
          <h2>${totalPlace}. mesto na žurci!</h2>
          <p>Ukupno: <b>${me?.total ?? 0}</b> bodova za žurku</p>
          ${isVip ? `
            <button class="btn primary big" data-action="spin">🎡 Točak kazne</button>
            <button class="btn" data-action="lobby">Nova žurka 🎉</button>` : '<p class="muted">Gledaj tablu — sledi Točak kazne? 😈</p>'}
          ${state.online ? voiceBar() : ''}
        </section>`;
    }

    // Kraj jedne igre — sledeća kreće sama.
    const ranked = [...state.players].sort((a, b) => b.score - a.score);
    const place = ranked.filter((p) => p.score > (me?.score ?? 0)).length + 1;
    const next = GAMES[party.next]?.meta;
    return `
      <section class="center-card">
        <div class="huge">${medalFor(place)}</div>
        <h2>${place}. mesto u ovoj igri</h2>
        <p>${me?.score ?? 0} poena u igri → <b class="gain">+${me?.gain ?? 0}</b> za žurku</p>
        <p>Žurka: <b>${me?.total ?? 0}</b> (${totalPlace}. mesto)</p>
        ${next ? `<p class="next-phone">Sledeća: <b>${next.emoji} ${next.name}</b></p>` : ''}
        ${isVip ? '<button class="btn primary big" data-action="next">Dalje ▶</button>' : '<p class="muted">Kreće za par sekundi…</p>'}
        ${state.online ? voiceBar() : ''}
      </section>`;
  }

  // --- online: zvuk sa glavnog ekrana pušta svaki telefon ------------------
  let lastSfx = null;
  function playSfx() {
    const list = state.sfx ?? [];
    const newest = list.length ? list[list.length - 1].seq : 0;
    if (lastSfx == null) { lastSfx = newest; return; } // stari zvuci od pre ulaska — preskoči
    for (const s of list) if (s.seq > lastSfx) play(s.kind, s.opts);
    lastSfx = Math.max(lastSfx, newest);
  }

  // --- 🎙️ glas ---------------------------------------------------------------
  // Vreme za priču: soba, čitanje pravila (pre „Spreman“) i između igara. Dok igra traje — tišina.
  function talkTime() {
    if (!state) return true;
    if (state.phase !== 'game') return true;
    return !!(state.gate && !state.gate.open);
  }

  // Dva prekidača: 🎙️ Glas (mikrofon + zvuk drugih zajedno) i 🎵 Muzika.
  function voiceBar(compact = false) {
    if (!voice) return '';
    const on = voice.enabled;
    const others = (state.voice ?? []).filter((pid) => pid !== id);
    const linked = others.filter((pid) => voice.connected(pid)).length;
    let note = 'Uključi da se čujete u sobi i između igara. Glas mora da uključi svako ko želi da priča.';
    if (on) note = others.length ? `Čuješ ${linked}/${others.length} · tokom igre je tišina 🤫` : 'Čekamo da još neko uključi glas…';
    // Ko je uključio glas i da li smo povezani — da se vidi gde zapinje.
    const LABEL = { connected: '✅', relay: '📡', failed: '❌', disconnected: '⚠️', closed: '❌' };
    const people = on && others.length ? `<div class="voice-people">${others.map((pid) => {
      const p = state.players.find((x) => x.id === pid);
      const st = voice.state(pid);
      return `<span>${p?.avatar ?? ''} ${esc(p?.name ?? '')} ${LABEL[st] ?? '⏳'}</span>`;
    }).join('')}</div>` : '';
    if (on && others.some((pid) => voice.state(pid) === 'relay')) note += ' · 📡 = preko servera (malo kasni)';
    return `
      <div class="voice-bar ${compact ? 'compact' : ''}">
        <button class="toggle ${on ? 'on' : ''}" data-action="voice" aria-pressed="${on}">
          <span>${on ? '🎙️' : '🔇'}</span> Glas <b>${on ? 'uključen' : 'isključen'}</b>
        </button>
        <button class="toggle ${musicMuted() ? '' : 'on'}" data-action="music" aria-pressed="${!musicMuted()}">
          <span>${musicMuted() ? '🔇' : '🎵'}</span> Muzika <b>${musicMuted() ? 'isključena' : 'uključena'}</b>
        </button>
        ${compact ? '' : `${people}<span class="muted small">${note}</span>`}
        ${voice.error ? `<p class="error small">${esc(voice.error)}</p>` : ''}
      </div>`;
  }

  // --- ⏭ preskakanje igre (samo prvi igrač) ----------------------------------
  function skipButton() {
    if (state.vip !== id) return '';
    if (local.skipAsk && local.skipAsk === state.game?.nonce) {
      return `
        <div class="skip-confirm">
          <span>Preskočiti ovu igru?</span>
          <button class="btn primary" data-action="skip">⏭ Da</button>
          <button class="btn" data-action="skip-no">Ne</button>
        </div>`;
    }
    return '<button class="skip-btn" data-action="skip-ask" aria-label="Preskoči igru">⏭</button>';
  }

  // --- „Spreman“ pre svake igre --------------------------------------------
  const gateKey = () => `${state.gameId}:${state.game?.nonce ?? ''}`;

  function readyBar() {
    const gate = state.gate;
    if (!gate || gate.open) return '';
    const mine = gate.ready?.[id] || local.readyKey === gateKey();
    const players = state.players.filter((p) => p.connected);
    const waiting = players.filter((p) => !gate.ready?.[p.id]);
    const isVip = state.vip === id;
    return `
      <div class="ready-bar">
        ${mine
          ? `<p>✅ Spreman/na si · čekamo: ${waiting.map((p) => esc(p.name)).join(', ') || 'još sekund…'}</p>`
          : '<button class="btn primary big" data-action="ready">Spreman ✋</button>'}
        ${isVip && mine && waiting.length ? '<button class="link" data-action="go">Kreni bez čekanja ▶</button>' : ''}
        ${state.online ? voiceBar(true) : ''}
      </div>`;
  }

  // --- online: poziv drugih i tabla umesto TV-a -----------------------------
  function renderInvite() {
    return `
      <div class="invite">
        <div class="invite-row">
          <div><p class="muted small">Šifra sobe</p><div class="invite-code">${esc(code)}</div></div>
          <button class="btn primary" data-action="share">📤 Pozovi</button>
        </div>
        ${toast ? `<p class="toast">${esc(toast)}</p>` : ''}
        ${creator ? '<p class="muted small">📱 Tvoj telefon vodi igru — ne zaključavaj ga i ne izlazi iz browsera.</p>' : ''}
      </div>`;
  }

  async function share() {
    const text = `Ludnica! Uđi u moju sobu ${code} 🎉`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Ludnica!', text, url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      toast = 'Link kopiran ✅ — pošalji ga u grupu';
    } catch {
      toast = link;
    }
    render();
  }

  // Tabla: ono što bi bilo na TV-u, umanjeno na vrh telefona. Iframe širine 1280 px
  // da bi raspored bio isti kao na pravom TV-u, pa se samo skalira.
  const BOARD_W = 1280;
  const BOARD_H = 720;
  let boardFrame = null;
  let boardReady = false;
  let boardPending = null;

  function ensureBoard() {
    if (boardFrame) return;
    const wrap = document.createElement('div');
    wrap.className = 'board-wrap';
    boardFrame = document.createElement('iframe');
    boardFrame.className = 'board';
    boardFrame.title = 'Tabla igre';
    boardFrame.setAttribute('aria-hidden', 'true');
    boardFrame.tabIndex = -1;
    const css = new URL('css/style.css', location.href).href;
    boardFrame.srcdoc = `<!doctype html><html lang="sr"><head><meta charset="utf-8"><link rel="stylesheet" href="${css}"></head><body class="host board-body"><main id="app"></main></body></html>`;
    boardFrame.addEventListener('load', () => {
      boardReady = true;
      if (boardPending != null) updateBoard(boardPending);
    });
    wrap.append(boardFrame);
    document.body.prepend(wrap);
    const fit = () => {
      const scale = Math.min(window.innerWidth, 720) / BOARD_W;
      boardFrame.style.transform = `scale(${scale})`;
      wrap.style.height = `${BOARD_H * scale}px`;
      wrap.style.width = `${BOARD_W * scale}px`;
      document.documentElement.style.setProperty('--board-h', `${BOARD_H * scale}px`);
    };
    fit();
    window.addEventListener('resize', fit);
    keepAwake();
  }

  let lastBoard = null;
  function updateBoard(html) {
    ensureBoard();
    if (!boardReady) { boardPending = html; return; }
    boardPending = null;
    const doc = boardFrame.contentDocument;
    const root = doc?.getElementById('app');
    if (root && html != null && html !== lastBoard) { lastBoard = html; morph(root, html); }
  }

  // Ekran ne sme da se ugasi usred igre (posebno kod onog ko vodi igru).
  let wakeLock = null;
  async function keepAwake() {
    try {
      if (!wakeLock && navigator.wakeLock && document.visibilityState === 'visible') {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch { /* nije podržano ili odbijeno */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (boardFrame) keepAwake();
    // Vratio/la se u igru (npr. posle poziva) — vrati zvuk i glas.
    if (document.visibilityState === 'visible') { wakeSound(); voice?.revive(); }
  });
  window.addEventListener('pageshow', () => { wakeSound(); voice?.revive(); });
  // Ako zvuk i dalje ne radi, pokaži „tapni za zvuk“ (dodir ga vraća).
  const soundHint = document.createElement('div');
  soundHint.className = 'sound-wake';
  soundHint.hidden = true;
  soundHint.textContent = '🔇 Zvuk je pauziran — tapni bilo gde';
  document.body.append(soundHint);
  onSoundState(() => { soundHint.hidden = !needsTap(); });

  window.__guzvaVoice = () => (voice ? { ...voice.debug(), musicVolume: musicVolume() } : null);

  // Ako se kartica osvežila usred igre, vrati se automatski.
  if (store.get(`guzva:joined:${code}`, 'session') && profile.name) join();
  else render();
}
