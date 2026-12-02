// 🪑 Muzičke stolice — crteži: stolica, igrači koji plešu u krug oko stolica, sedanje, reflektor i propadanje.
// Krug je CSS: vodoravno i uspravno klaćenje sa pomakom od četvrt kruga daju elipsu (bez JS petlje).
import { esc } from '../ui.js';

export const chairArt = () => `
  <svg class="c1-art ch-chair" viewBox="0 0 100 130" aria-hidden="true">
    <path class="k" fill="#e09a00" d="M22 76 h10 v48 h-10 Z M68 76 h10 v48 h-10 Z"/>
    <path class="k" fill="#ffd000" d="M18 8 h12 v66 h-12 Z M70 8 h12 v66 h-12 Z"/>
    <path class="k" fill="#ffd000" d="M28 14 h44 v14 h-44 Z M28 38 h44 v12 h-44 Z"/>
    <path class="k" fill="#ff2d2d" d="M10 66 Q50 56 90 66 L94 82 Q50 92 6 82 Z"/>
    <path class="hi" d="M20 70 Q44 64 62 66 L62 70 Q42 68 22 74 Z"/>
    <path class="k" fill="#ffd000" d="M8 82 h12 v44 h-12 Z M80 82 h12 v44 h-12 Z"/>
  </svg>`;

const notes = () => '<span class="ch-notes" aria-hidden="true"><i>♪</i><i>♫</i><i>♪</i><i>♬</i><i>♫</i></span>';
const tag = (name) => (name ? `<small>${name}</small>` : '');

// Krug plesača oko stolica.
//   chairs: broj stolica · dancers: [{ id, avatar, name, slot, of }] (slot/of = mesto u krugu)
//   T: pola kruga u ms · at: „sat plesa“ na početku ove scene (ms) · stopAt: sat na kom ples staje (null = pleše dalje)
export function ringArt({ chairs = 1, dancers = [], T = 2000, at = 0, stopAt = null, quiet = false } = {}) {
  const count = (c) => (stopAt == null ? 'infinite' : Math.max(0.001, c / T).toFixed(3));
  const list = dancers.map((d) => {
    const o = (d.slot / Math.max(1, d.of)) * 2 * T;
    return `
      <span class="ch-dy" data-key="d-${esc(d.id)}" style="--dy:${-Math.round(at + o + T / 2)}ms;--ny:${count((stopAt ?? 0) + o + T / 2)};--dx:${-Math.round(at + o)}ms;--nx:${count((stopAt ?? 0) + o)};--s:${(d.slot - (d.of - 1) / 2).toFixed(1)}"><span class="ch-dx"><span class="ch-dancer" style="--i:${d.slot}"><b>${d.avatar}</b>${tag(d.name)}</span></span></span>`;
  }).join('');
  return `
    <div class="ch-stage ring" style="--c:${chairs};--T:${Math.round(T)}ms;--rx:${Math.max(1.5, chairs * 0.42 + 1.05).toFixed(2)}em">
      ${quiet ? '' : notes()}
      <div class="ch-ring">${list}</div>
      <div class="ch-chairs">${Array.from({ length: chairs }, (_, i) => `<span class="ch-seat" style="--i:${i}">${chairArt()}</span>`).join('')}</div>
    </div>`;
}

// Ishod: ko je seo (redom, sa vremenom) tresne na stolicu; ko je ostao bez stolice — reflektor i propadanje.
export function seatsArt({ chairs = 1, sitters = [], losers = [] } = {}) {
  const seat = (i) => {
    const s = sitters[i];
    return `<span class="ch-seat ${s ? 'taken' : ''}" style="--i:${i}">${chairArt()}${s ? `<span class="ch-sitter"><b>${s.avatar}</b></span>${tag(`${s.name}${s.time ? `<i>${s.time}</i>` : ''}`)}` : ''}</span>`;
  };
  return `
    <div class="ch-stage seats" style="--c:${(Math.max(chairs, sitters.length) + losers.length * 1.6).toFixed(1)}">
      <div class="ch-chairs">${Array.from({ length: Math.max(chairs, sitters.length) }, (_, i) => seat(i)).join('')}</div>
      ${losers.length ? `<div class="ch-losers">${losers.map((l, i) => `<span class="ch-loser" style="--i:${i}"><i class="ch-spot"></i><i class="ch-hole"></i><span class="ch-drop"><b>${l.avatar}</b></span>${tag(l.name)}</span>`).join('')}</div>` : ''}
    </div>`;
}

// Jedan igrač na stolici (pobednik, telefon). crown: kruna iznad glave.
export const throneArt = (avatar, crown = false) => `<span class="ch-throne">${chairArt()}<span class="ch-sitter"><b>${avatar}</b></span>${crown ? '<i class="ch-crown">👑</i>' : ''}</span>`;
export const fallArt = (avatar) => `<span class="ch-loser solo"><i class="ch-spot"></i><i class="ch-hole"></i><span class="ch-drop"><b>${avatar}</b></span></span>`;
export const dancerArt = (avatar, quiet = false) => `<span class="ch-solo">${quiet ? '' : notes()}<span class="ch-dancer"><b>${avatar}</b></span></span>`;
