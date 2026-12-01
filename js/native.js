// 📱 Kad igra radi kao aplikacija (iPhone/Android, Capacitor), uključuje ono što browser nema:
//   - prava vibracija na iPhone-u (navigator.vibrate u Safariju ne postoji),
//   - deljenje pozivnice preko menija telefona,
//   - ekran se ne gasi dok traje igra,
//   - linkovi za ulazak u sobu vode na sajt (da ih otvore i oni bez aplikacije).
// Na sajtu ovaj fajl ne radi ništa.

export const SITE = 'https://djordjenovcic.github.io/ludnica/';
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

  // Deljenje (pozivnica, slika rezultata) kroz meni telefona, ako ga webview nema.
  const share = plugin('Share');
  if (share && !navigator.share) {
    navigator.share = ({ title, text, url } = {}) => share.share({ title, text, url, dialogTitle: title });
  }

  // Ekran ne sme da se ugasi dok traje igra (posebno kod onog ko vodi online sobu).
  plugin('KeepAwake')?.keepAwake?.().catch?.(() => {});

  // Plava traka gore, belo pismo.
  plugin('StatusBar')?.setStyle?.({ style: 'DARK' }).catch?.(() => {});
}
