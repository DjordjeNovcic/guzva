// 📱 Kad igra radi kao aplikacija (iPhone/Android, Capacitor), uključuje ono što browser nema:
//   - prava vibracija na iPhone-u (navigator.vibrate u Safariju ne postoji),
//   - deljenje pozivnice preko menija telefona,
//   - ekran se ne gasi dok traje igra,
//   - linkovi za ulazak u sobu vode na sajt (da ih otvore i oni bez aplikacije),
//   - a kod onih koji imaju aplikaciju isti link otvara aplikaciju (Universal Links).
// Na sajtu ovaj fajl ne radi ništa.

export const SITE = 'https://ludnica.app/';
export const isNative = () => !!window.Capacitor?.isNativePlatform?.();
// Bez alata za pakovanje: plugin se „registruje“ po imenu (Capacitor sam ubacuje svoje jezgro u aplikaciju).
const plugin = (name) => window.Capacitor?.Plugins?.[name] ?? window.Capacitor?.registerPlugin?.(name);

export function setupNative() {
  if (!isNative()) return;
  document.documentElement.classList.add('native-app');

  // Vibracija: [trajanje, pauza, trajanje, …] kao u navigator.vibrate.
  const haptics = plugin('Haptics');
  if (haptics) {
    navigator.vibrate = (pattern) => {
      const list = Array.isArray(pattern) ? pattern : [pattern];
      let t = 0;
      list.forEach((ms, i) => {
        if (i % 2 === 0 && ms > 0) {
          setTimeout(() => {
            if (ms <= 25) haptics.impact?.({ style: 'LIGHT' });
            else if (ms <= 60) haptics.impact?.({ style: 'MEDIUM' });
            else haptics.vibrate?.({ duration: ms });
          }, t);
        }
        t += Number(ms) || 0;
      });
      return true;
    };
  }

  // Lagan „klik“ pod prstom na dugmićima, kao u pravim aplikacijama (igre imaju svoje vibracije).
  if (haptics) {
    document.addEventListener('pointerdown', (event) => {
      const el = event.target?.closest?.('button, a, .btn, .mode-card, summary');
      if (!el || el.disabled || el.closest('.tap-zone')) return;
      haptics.impact?.({ style: 'LIGHT' })?.catch?.(() => {});
    }, { capture: true, passive: true });
  }

  // Deljenje (pozivnica, slika rezultata) kroz meni telefona, ako ga webview nema.
  const share = plugin('Share');
  if (share && !navigator.share) {
    navigator.share = ({ title, text, url } = {}) => share.share({ title, text, url, dialogTitle: title });
  }

  // Universal Links: dodir na pozivnicu (ludnica.app/?room=ABCD) otvara aplikaciju — pravo u tu sobu.
  const appPlugin = plugin('App');
  const openLink = (url) => {
    try {
      const room = new URL(url).searchParams.get('room');
      if (!room || !/^[A-Za-z]{4}$/.test(room)) return;
      const here = new URLSearchParams(location.search).get('room');
      if (here?.toUpperCase() === room.toUpperCase()) return; // već smo u toj sobi
      location.href = `${location.pathname}?room=${room.toUpperCase()}`;
    } catch { /* nije naš link */ }
  };
  appPlugin?.addListener?.('appUrlOpen', ({ url }) => openLink(url));
  appPlugin?.getLaunchUrl?.().then((r) => r?.url && openLink(r.url)).catch?.(() => {});

  // Na početnoj ekran sme normalno da se ugasi; dok je soba otvorena — ne (vidi keepScreenOn).
  plugin('KeepAwake')?.allowSleep?.().catch?.(() => {});

  // Plava traka gore, belo pismo (style DARK = svetlo pismo; isto piše u capacitor.config.json).
  plugin('StatusBar')?.setStyle?.({ style: 'DARK' }).catch?.(() => {});
}

// Ekran ne sme da se ugasi dok je soba otvorena (posebno kod onog ko vodi online sobu).
export function keepScreenOn() {
  if (isNative()) plugin('KeepAwake')?.keepAwake?.().catch?.(() => {});
}

// ⭐ Ocena u App Store-u: Apple-ov prozor „Oceni aplikaciju“. Pitamo posle završene žurke (kad je raspoloženje
// najbolje), najviše jednom u 60 dana po telefonu; Apple ionako sam odlučuje da li će prozor stvarno
// prikazati (najviše 3 puta godišnje) i nikad ga ne ponavlja onome ko je već ocenio.
// ?review u adresi (probe) broji poziv i bez aplikacije.
const REVIEW_KEY = 'ludnica:review';
const REVIEW_EVERY = 60 * 86400 * 1000;
export function askReview() {
  const test = new URLSearchParams(location.search).has('review');
  if (!isNative() && !test) return false;
  try {
    if (Date.now() - Number(localStorage.getItem(REVIEW_KEY) ?? 0) < REVIEW_EVERY) return false;
    localStorage.setItem(REVIEW_KEY, String(Date.now()));
  } catch { return false; }
  if (test) window.__ludnicaReview = (window.__ludnicaReview ?? 0) + 1;
  plugin('InAppReview')?.requestReview?.().catch?.(() => {});
  return true;
}
