// 💥 Zajednički strip-efekti za igre Memorija, Lavirint, Zaustavi u okviru, KPM, Krtica i Šibice:
// prasak sa rečju („TRAS!“), iskre/komadići koji lete, zvezdice. Čist SVG + CSS (css/games-c.css, deo „C2“).
// Sve je determinističko (bez Math.random), da ponovno crtanje ne pomera komadiće.

// Zupčast „prasak“ (tačke poligona u okviru −100…100).
export function burstPoints(n = 12, inner = 62, seed = 3) {
  const out = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const wob = ((i * 37 + seed * 11) % 17) - 8;
    const r = i % 2 ? inner + wob * 0.6 : 96 + wob * 0.5;
    out.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
  }
  return out.join(' ');
}

// 💥 Prasak sa rečju. cls: dodatne klase (npr. „red“, „stay“). Veličina ide uz font-size roditelja.
export function comicBurst(word = '', { cls = '', n = 12, seed = 3 } = {}) {
  const pts = burstPoints(n, 62, seed);
  return `<span class="c2-burst ${cls}" aria-hidden="true"><svg viewBox="-110 -110 220 220"><polygon class="cb-ink" points="${pts}" transform="translate(7 8)"/><polygon class="cb-out" points="${pts}"/><polygon class="cb-in" points="${burstPoints(n, 62, seed + 2)}" transform="scale(.7)"/></svg>${word ? `<b>${word}</b>` : ''}</span>`;
}

// ✨ Komadići koji lete iz sredine (iskre, zemlja, zvezdice — izgled daje klasa).
export function sparks(n = 8, cls = '', { spread = 360, from = 0, dist = 1 } = {}) {
  const bits = Array.from({ length: n }, (_, i) => {
    const a = from + (spread / n) * i + ((i * 53) % 23) - 11;
    const d = (0.7 + ((i * 37) % 60) / 100) * dist;
    return `<i style="--a:${Math.round(a)}deg;--d:${d.toFixed(2)};--k:${i}"></i>`;
  }).join('');
  return `<span class="c2-sparks ${cls}" aria-hidden="true">${bits}</span>`;
}

// ⭐ Zvezdica (petokraka) kao SVG putanja oko (cx, cy).
export function starPath(cx, cy, r, r2 = r * 0.45, rot = -90) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = ((rot + i * 36) * Math.PI) / 180;
    const rr = i % 2 ? r2 : r;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
  }
  return `${d}Z`;
}
