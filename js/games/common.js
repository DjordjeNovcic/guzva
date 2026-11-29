// Zajedničko za igre sa kucanjem, glasanjem i odbrojavanjem.
import { esc } from '../ui.js';

// Uporedi odgovore bez obzira na velika slova, kvačice i razmake (č=c, đ=dj…).
export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// --- odbrojavanje: glavni ekran zna `until`, telefoni dobijaju `left` uz svako stanje ---
export function startTimer(ctx, g, ms) {
  g.total = ms * ctx.speed;
  g.until = performance.now() + g.total;
}

export function stopTimer(g) {
  g.until = null;
  g.left = null;
}

export function timerHost(g) {
  if (!g.until) return '';
  const left = Math.max(0, g.until - performance.now());
  return bar(g.total, left);
}

export function timerPhone(g, local) {
  if (g.left == null) return '';
  const key = `${g.nonce}:${g.step}:${g.round}:${g.left}`;
  if (local.timerKey !== key) { local.timerKey = key; local.timerAt = performance.now(); }
  return bar(g.total, Math.max(0, g.left - (performance.now() - local.timerAt)));
}

function bar(total, left) {
  return `<div class="word-timer"><div style="animation-duration:${total}ms; animation-delay:${-(total - left)}ms"></div></div>`;
}

// Polje za kucanje: vrednost se čuva u local.draft, pa preživi osvežavanje ekrana.
export function textForm(local, { name, placeholder, button, max = 40, mode = 'text' }) {
  const value = local.draft?.[name] ?? '';
  return `
    <form class="game-form" data-form="${name}" autocomplete="off">
      <input name="${name}" maxlength="${max}" placeholder="${esc(placeholder)}" value="${esc(value)}" inputmode="${mode}" enterkeyhint="send" autocapitalize="off" spellcheck="false">
      <button class="btn primary" type="submit">${button}</button>
    </form>`;
}

export function takeDraft(local, name) {
  const value = local.draft?.[name] ?? '';
  if (local.draft) local.draft[name] = '';
  return value;
}

export const P = (players, id) => players.find((p) => p.id === id);

export function intro(meta, extra) {
  return `
    <section class="game-intro">
      <div class="huge">${meta.emoji}</div>
      <h1>${meta.name}</h1>
      <p class="rules">${meta.rules}</p>
      ${extra ? `<p class="muted">${extra}</p>` : ''}
    </section>`;
}

export function introPhone(meta, extra) {
  return `
    <section class="tap-zone intro">
      <div class="huge">${meta.emoji}</div>
      <h2>${meta.name}</h2>
      <p>${meta.rules}</p>
      ${extra ? `<p class="muted">${extra}</p>` : ''}
    </section>`;
}

// Dugmad za glasanje za igrače (ili ponuđene odgovore).
export function choiceButtons(items, action) {
  return `<div class="choice-list">${items.map((it) => `
    <button class="choice" data-g="${action}" data-v="${esc(it.value)}">${it.label}</button>`).join('')}</div>`;
}

// Animacije na telefonu: ekran se stalno crta ispočetka, pa element dobija „sat“ —
// pre koliko ms je nastupilo stanje `key` (negativan broj, za animation-delay preko --since).
// Tako animacija krene jednom, kad se stanje promeni, a ne pri svakom osvežavanju.
export function since(local, name, key) {
  const now = performance.now();
  local.fxClock ??= {};
  if (local.fxClock[name]?.key !== key) local.fxClock[name] = { key, at: now };
  return `${Math.round(local.fxClock[name].at - now)}ms`;
}
