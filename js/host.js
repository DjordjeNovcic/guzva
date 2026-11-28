// Glavni ekran (TV / laptop). Drži stanje sobe i igre, i šalje ga telefonima.
import { connect } from './net.js';
import { AVATARS, esc, joinUrl, makeCode, qrSvg } from './ui.js';
import * as reflex from './games/reflex.js';

const MAX_PLAYERS = 10;
const MIN_PLAYERS = 2;
const GAMES = { reflex };

export function startHost(app, { speed = 1 } = {}) {
  document.body.className = 'host';
  const code = makeCode();
  const url = joinUrl(code);
  const qr = qrSvg(url);
  const net = connect(code, 'host');
  const state = { code, phase: 'lobby', players: [], vip: null, gameId: 'reflex', game: null };
  const lastSeen = new Map();
  let timers = [];
  let audio = null;

  const ctx = {
    state,
    broadcast,
    sound,
    finish,
    after(ms, fn) { timers.push(setTimeout(fn, ms * speed)); },
    clearTimers() { timers.forEach(clearTimeout); timers = []; },
    player: (id) => state.players.find((p) => p.id === id),
    activePlayers: () => state.players.filter((p) => p.connected),
  };

  function broadcast() {
    state.vip = state.players.find((p) => p.connected)?.id ?? null;
    net.send('state', {
      code,
      phase: state.phase,
      players: state.players,
      vip: state.vip,
      gameId: state.gameId,
      game: state.game,
    });
    render();
  }

  function startGame() {
    if (ctx.activePlayers().length < MIN_PLAYERS) return;
    ctx.clearTimers();
    unlockAudio();
    state.players.forEach((p) => { p.score = 0; });
    state.phase = 'game';
    GAMES[state.gameId].start(ctx);
  }

  function finish() {
    ctx.clearTimers();
    state.phase = 'final';
    sound('end');
    broadcast();
  }

  function toLobby() {
    ctx.clearTimers();
    state.phase = 'lobby';
    state.game = null;
    state.players = state.players.filter((p) => p.connected);
    broadcast();
  }

  // --- poruke od telefona ---------------------------------------------------
  net.on(({ type, payload = {}, from }) => {
    lastSeen.set(from, Date.now());
    let player = ctx.player(from);

    switch (type) {
      case 'join': {
        const name = String(payload.name ?? '').trim().slice(0, 14) || 'Igrač';
        const avatar = AVATARS.includes(payload.avatar) ? payload.avatar : AVATARS[0];
        if (!player) {
          if (state.players.length >= MAX_PLAYERS) return net.send('full', {}, from);
          player = { id: from, name, avatar, score: 0, connected: true };
          state.players.push(player);
          sound('join');
        }
        Object.assign(player, { name, avatar, connected: true });
        return broadcast();
      }
      case 'ping':
        if (player && !player.connected) { player.connected = true; broadcast(); }
        return;
      case 'leave':
        if (!player) return;
        if (state.phase === 'lobby') state.players = state.players.filter((p) => p !== player);
        else player.connected = false;
        return broadcast();
      case 'start':
        if (from === state.vip && state.phase !== 'game') startGame();
        return;
      case 'lobby':
        if (from === state.vip && state.phase === 'final') toLobby();
        return;
      default:
        if (state.phase === 'game' && player) GAMES[state.gameId].onMessage(ctx, from, type, payload);
    }
  });

  // Ko se nije javio 7 sekundi, smatramo da je otišao.
  setInterval(() => {
    let changed = false;
    for (const p of state.players) {
      if (p.connected && Date.now() - (lastSeen.get(p.id) ?? 0) > 7000) {
        p.connected = false;
        changed = true;
      }
    }
    if (changed) broadcast();
  }, 2000);

  window.addEventListener('pagehide', () => net.send('closed'));

  // --- dugmad na glavnom ekranu ---------------------------------------------
  app.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'start') startGame();
    if (action === 'lobby') toLobby();
    if (action === 'open-player') window.open(url, '_blank');
    if (action === 'copy') navigator.clipboard?.writeText(url);
  });

  // --- zvuk -----------------------------------------------------------------
  function unlockAudio() {
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume?.();
    } catch { audio = null; }
  }

  function sound(kind) {
    if (!audio) return;
    const tones = {
      join: [[660, 0.07], [990, 0.09]],
      fake: [[180, 0.18]],
      go: [[880, 0.12], [1320, 0.2]],
      out: [[140, 0.25]],
      end: [[523, 0.15], [659, 0.15], [784, 0.15], [1047, 0.35]],
    }[kind] ?? [];
    let t = audio.currentTime;
    for (const [freq, len] of tones) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + len);
      t += len * 0.9;
    }
  }

  // --- prikaz ---------------------------------------------------------------
  function render() {
    if (state.phase === 'lobby') app.innerHTML = renderLobby();
    else if (state.phase === 'game') app.innerHTML = GAMES[state.gameId].renderHost(ctx);
    else app.innerHTML = renderFinal();
  }

  function renderLobby() {
    const active = ctx.activePlayers().length;
    const slots = state.players.map((p) => `
      <li class="player-chip ${p.connected ? '' : 'away'} pop">
        <span class="avatar">${p.avatar}</span>
        <span class="name">${esc(p.name)}</span>
        ${p.id === state.vip ? '<span class="tag">👑 bira</span>' : ''}
      </li>`).join('');
    const empty = Array.from({ length: Math.max(0, 4 - state.players.length) }, () => '<li class="player-chip ghost"><span class="avatar">?</span><span class="name">čeka se…</span></li>').join('');

    return `
      <section class="lobby">
        <div class="lobby-join">
          <h1 class="logo small">Gužva<span>!</span></h1>
          <p class="hint">Uđi telefonom: skeniraj kod ili otvori sajt i upiši šifru</p>
          <div class="room-code" aria-label="Šifra sobe">${code.split('').map((c) => `<span>${c}</span>`).join('')}</div>
          <div class="qr">${qr}</div>
          <p class="local-note">
            Lokalni režim: igrači za sada ulaze iz <b>istog browsera</b>.
            <button class="link" data-action="open-player">➕ Otvori igrača u novoj kartici</button>
          </p>
        </div>

        <div class="lobby-players">
          <h2>Igrači <small>${state.players.length}/${MAX_PLAYERS}</small></h2>
          <ul class="player-grid">${slots}${empty}</ul>

          <div class="next-game">
            <span class="game-badge">${reflex.meta.emoji} ${reflex.meta.name}</span>
            <p>${reflex.meta.rules}</p>
          </div>

          <button class="btn primary big" data-action="start" ${active < MIN_PLAYERS ? 'disabled' : ''}>
            ${active < MIN_PLAYERS ? `Treba bar ${MIN_PLAYERS} igrača` : 'Počni igru ▶'}
          </button>
        </div>
      </section>`;
  }

  function renderFinal() {
    const ranked = [...state.players].sort((a, b) => b.score - a.score);
    const podium = [ranked[1], ranked[0], ranked[2]].filter(Boolean);
    const rest = ranked.slice(3);
    return `
      <section class="final">
        <h1>🏆 Kraj igre!</h1>
        <div class="podium">
          ${podium.map((p) => {
            const place = ranked.indexOf(p) + 1;
            return `
              <div class="podium-spot place-${place}">
                <span class="avatar">${p.avatar}</span>
                <span class="name">${esc(p.name)}</span>
                <span class="score">${p.score} p</span>
                <div class="block">${place}</div>
              </div>`;
          }).join('')}
        </div>
        ${rest.length ? `<ol class="rest" start="4">${rest.map((p) => `<li>${p.avatar} ${esc(p.name)} <b>${p.score} p</b></li>`).join('')}</ol>` : ''}
        <div class="actions">
          <button class="btn primary big" data-action="start">Još jednom 🔁</button>
          <button class="btn big" data-action="lobby">Nazad u sobu</button>
        </div>
      </section>`;
  }

  render();
}
