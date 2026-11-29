// 🎯 Najbliži
// Pitanje čiji je odgovor broj. Svako upiše procenu, a TV ih postavi na brojevnu liniju
// oko tačnog odgovora. Najbliži +3, drugi +2, treći +1.
import { esc, shuffle, store } from '../ui.js';
import { P, intro, introPhone, startTimer, stopTimer, takeDraft, textForm, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'closest',
  name: 'Najbliži',
  emoji: '🎯',
  rules: 'Pitanje — odgovor je <b>broj</b>. Upiši procenu. Najbliži tačnom <b>+3</b>, drugi <b>+2</b>, treći <b>+1</b>.',
};

const ROUNDS = 5;
const GUESS_MS = 30000;
const POINTS = [3, 2, 1];
// Samo proverene vrednosti.
const QUESTIONS = [
  ['Koliko kostiju ima odrastao čovek?', 206],
  ['Koliko država ima Evropska unija?', 27],
  ['Koliko sekundi ima jedan dan?', 86400],
  ['Koliko kilometara je obim Zemlje oko ekvatora?', 40075],
  ['Koliko metara je visok Mont Everest?', 8849],
  ['Koliko tipki ima klavir?', 88],
  ['Koje godine je čovek prvi put stao na Mesec?', 1969],
  ['Koliko polja ima šahovska tabla?', 64],
  ['Koliko kilometara je u proseku Mesec udaljen od Zemlje?', 384400],
  ['Koliko metara je visok Burdž Kalifa?', 828],
  ['Koliko država ima Afrika?', 54],
  ['Koliko godina je imao Nikola Tesla kad je umro?', 86],
  ['Koliko metara je dug maraton?', 42195],
  ['Koje godine je potonuo Titanik?', 1912],
  ['Koliko godina je trajao Stogodišnji rat?', 116],
  ['Koliko stanovnika ima Srbija po popisu iz 2022?', 6647003],
  ['Koliko zuba ima odrastao čovek (sa umnjacima)?', 32],
  ['Koliko metara u sekundi prelazi zvuk u vazduhu na 20 °C?', 343],
  ['Koje godine je Bel patentirao telefon?', 1876],
  ['Koliko zvezdica ima na zastavi SAD?', 50],
  ['Koliko metara je visok Ajfelov toranj?', 330],
  ['Koliko stepenika vodi do vrha Ajfelovog tornja?', 1665],
  ['Koliko metara je visok Rtanj?', 1565],
  ['Koliko metara je visok Pančićev vrh na Kopaoniku?', 2017],
  ['Koliko metara je visok Midžor na Staroj planini?', 2169],
  ['Koliko kilometara je duga Drina?', 346],
  ['Koliko kilometara Dunava teče kroz Srbiju?', 588],
  ['Koliko kilometara je duga Velika Morava?', 185],
  ['Koliko metara je visoka Beograđanka?', 101],
  ['Koliko metara je visok Avala toranj?', 205],
  ['Koliko stanovnika ima grad Beograd po popisu iz 2022?', 1681405],
  ['Koje godine je počeo Prvi srpski ustanak?', 1804],
  ['Koje godine je bila Kosovska bitka?', 1389],
  ['Koje godine je pao Berlinski zid?', 1989],
  ['Koje godine je Srbija pobedila na Evroviziji?', 2007],
  ['Koje godine je Novak Đoković prvi put osvojio Vimbldon?', 2011],
  ['Koliko grend slem titula je Novak Đoković osvojio zaključno sa 2024?', 24],
  ['Koliko je minuta trajao najduži teniski meč u istoriji (Isner – Mahut)?', 665],
  ['Koliko metara je visok Kilimandžaro?', 5895],
  ['Koliko metara je visok vodopad Anđeo, najviši na svetu?', 979],
  ['Koliko metara je bila visoka Keopsova piramida kad je izgrađena?', 147],
  ['Koliko metara je visoka Statua slobode zajedno sa postoljem?', 93],
  ['Koliko metara je visoka statua Hrista u Riju (bez postolja)?', 30],
  ['Koliko metara je visok Big Ben (Elizabetina kula)?', 96],
  ['Koliko kilometara je dug Panamski kanal?', 82],
  ['Koliko kilometara je dug tunel ispod Lamanša?', 50],
  ['Koliko kilometara je dug Nil?', 6650],
  ['Koliko kilometara u sekundi prelazi svetlost?', 299792],
  ['Koliko miliona kilometara je Zemlja u proseku udaljena od Sunca?', 150],
  ['Koliko sekundi putuje svetlost od Sunca do Zemlje?', 499],
  ['Koliko ljudi je hodalo po Mesecu?', 12],
  ['Koliko država su članice Ujedinjenih nacija?', 193],
  ['Koliko kostiju ima u ljudskoj šaci (sa ručnim zglobom)?', 27],
  ['Koliko sekundi ima jedna nedelja?', 604800],
  // --- vreme i kalendar ---
  ['Koliko dana ima prestupna godina?', 366],
  ['Koliko minuta ima jedan dan?', 1440],
  ['Koliko sati ima jedna nedelja?', 168],
  ['Koliko sati ima jedna godina (koja nije prestupna)?', 8760],
  ['Koliko je sati vremenska razlika između Beograda i Njujorka?', 6],
  // --- ljudsko telo ---
  ['Koliko hromozoma ima čovek?', 46],
  ['Koliko mlečnih zuba ima dete?', 20],
  ['Koliko centimetara je bio visok najviši čovek ikad (Robert Vadlou)?', 272],
  ['Koliko procenata Zemljine površine pokriva voda?', 71],
  // --- svemir ---
  ['Koliko planeta ima Sunčev sistem?', 8],
  ['Koliko dana traje jedna godina na Marsu (obilazak oko Sunca)?', 687],
  ['Koliko kilometara je prečnik Zemlje na ekvatoru?', 12756],
  ['Na kojoj visini (u km), otprilike, leti Međunarodna svemirska stanica?', 400],
  ['Koje godine je Gagarin prvi poleteo u svemir?', 1961],
  ['Koliko dana je trajao let Apola 11 (prvo sletanje na Mesec)?', 8],
  ['Koliko milijardi ljudi živi na Zemlji (2024)?', 8],
  // --- nauka i mere ---
  ['Koliko elemenata ima periodni sistem?', 118],
  ['Koji je atomski broj zlata?', 79],
  ['Na koliko stepeni Farenhajta ključa voda?', 212],
  ['Koliko metara ima jedna milja?', 1609],
  ['Koliko grama ima jedna funta?', 454],
  ['Koliko mililitara ima jedan američki galon?', 3785],
  ['Koliko je 37 × 23?', 851],
  ['Koliko je 17 × 17?', 289],
  ['Koliko je 2 na deseti stepen?', 1024],
  // --- istorija ---
  ['Koje godine je Kolumbo stigao do Amerike?', 1492],
  ['Koje godine je počeo Drugi svetski rat?', 1939],
  ['Koje godine je završen Prvi svetski rat?', 1918],
  ['Koje godine je Srbija dobila nezavisnost na Berlinskom kongresu?', 1878],
  ['Koje godine je osnovana Velika škola, preteča Beogradskog univerziteta?', 1808],
  ['Koje godine je rođen Nikola Tesla?', 1856],
  ['Koje godine je Ivo Andrić dobio Nobelovu nagradu?', 1961],
  ['Koliko minuta je trajao najkraći rat u istoriji (Anglo-zanzibarski)?', 38],
  ['Koliko godina je vladala kraljica Elizabeta II?', 70],
  ['Koliko godina je imala kraljica Elizabeta II kad je umrla?', 96],
  // --- tehnologija ---
  ['Koje godine je osnovan Gugl?', 1998],
  ['Koje godine je osnovan Fejsbuk?', 2004],
  ['Koje godine je osnovan Jutjub?', 2005],
  ['Koje godine je izašao prvi iPhone?', 2007],
  ['Koje godine je u Japanu izašao prvi PlayStation?', 1994],
  // --- sport ---
  ['Koje godine je Crvena zvezda osvojila Kup šampiona?', 1991],
  ['Koliko puta je Brazil bio svetski prvak u fudbalu?', 5],
  ['Koliko puta je Jugoslavija/Srbija bila svetski prvak u košarci (muški)?', 5],
  ['Koje godine je Jugoslavija prvi put postala prvak Evrope u košarci?', 1973],
  ['Koliko centimetara je visok košarkaški koš?', 305],
  ['Koliko stotinki traje svetski rekord na 100 m (Jusein Bolt, 9,…)?', 958],
  ['Koliko nedelja je Novak Đoković ukupno bio prvi na ATP listi?', 428],
  ['Koliko olimpijskih medalja ima Majkl Felps?', 28],
  ['Koliko timova igra u NBA ligi?', 30],
  ['Koliko reprezentacija igra na Svetskom prvenstvu u fudbalu 2026?', 48],
  ['Koliko kuglica ima na stolu na početku partije snukera (sa belom)?', 22],
  // --- igre ---
  ['Koliko karata ima standardni špil (bez džokera)?', 52],
  ['Koliko polja ima tabla za Monopol?', 40],
  ['Koliko pločica ima komplet domina (do dupla šest)?', 28],
  ['Koliko je zbir svih tačkica na jednoj kockici za igru?', 21],
  ['Koliko malih kockica se vidi spolja na Rubikovoj kocki 3×3?', 26],
  // --- građevine i mesta ---
  ['Koliko metara je visok Empajer Stejt Bilding (do krova)?', 381],
  ['Koliko metara je visok Krivi toranj u Pizi?', 56],
  ['Koliko metara je dug most Golden Gejt?', 2737],
  ['Koliko spratova ima Burdž Kalifa?', 163],
  ['Koliko metara je visok hotel Burdž al Arab?', 321],
  ['Koliko kilometara je dug Suecki kanal?', 193],
  ['Koliko kilometara je dug Kineski zid sa svim ograncima (merenje iz 2012)?', 21196],
  ['Koliko metara je dubok Marijanski rov, najdublje mesto u okeanu (otprilike)?', 10935],
  ['Koliko metara je visok Hram Svetog Save zajedno sa krstom?', 82],
  ['Koje godine je otvoren Most na Adi?', 2012],
  ['Koliko kantona ima Švajcarska?', 26],
  ['Koliko država ima Južna Amerika?', 12],
  ['Koliko zemalja je u NATO savezu (2024)?', 32],
  ['Koliko kvadratnih kilometara ima Srbija (sa Kosovom i Metohijom)?', 88499],
  ['Koliko stanovnika ima grad Novi Sad po popisu iz 2022?', 368967],
  ['Koliko stanovnika ima grad Niš po popisu iz 2022?', 249501],
  ['Koliko metara je visok Triglav?', 2864],
  ['Koliko metara je visok Olimp?', 2918],
  ['Koliko metara je visok Vezuv?', 1281],
  ['Koliko metara je visok Mon Blan (otprilike)?', 4806],
  // --- kultura ---
  ['Koliko simfonija je napisao Betoven?', 9],
  ['Koliko epizoda ima serija Prijatelji?', 236],
  ['Koliko minuta traje film Titanik (1997)?', 194],
  ['Koliko Oskara je osvojio film Titanik?', 11],
  ['Koliko slova ima srpska azbuka?', 30],
  // --- životinje ---
  ['Koliko srca ima hobotnica?', 3],
  ['Koliko meseci traje trudnoća slonice, otprilike?', 22],
  ['Kolika je najveća brzina geparda u km/h, otprilike?', 110],
  // --- još geografije ---
  ['Sa koliko država se graniči Srbija?', 8],
  ['Koliko vremenskih zona ima Rusija?', 11],
  ['Koliko metara je duboko Bajkalsko jezero, najdublje na svetu?', 1642],
  ['Koliko kilometara je duga Tisa?', 966],
  ['Koliko metara je visok Fudži?', 3776],
  ['Koliko metara je visok Elbrus, najviši vrh Evrope?', 5642],
  ['Koliko metara je visok Akonkagva, najviši vrh Južne Amerike?', 6961],
  ['Koliko metara je visok Bobotov kuk na Durmitoru?', 2523],
  ['Koliko metara je visoka Đeravica?', 2656],
  ['Koliko metara je dubok kanjon Tare na najdubljem mestu (otprilike)?', 1300],
  ['Koliko metara je visok Nijagarin vodopad Potkovica (otprilike)?', 51],
  // --- telo i životinje ---
  ['Koliko kostiju ima ljudska lobanja?', 22],
  ['Koliko pari rebara ima čovek?', 12],
  ['Koliko procenata ljudskog tela čini voda, otprilike?', 60],
  ['Koliko puta dnevno otkuca srce, otprilike?', 100000],
  ['Koliko očiju ima pčela?', 5],
  ['Koliko sati dnevno spava koala, otprilike?', 20],
  ['Koliko km/h postiže sivi soko u obrušavanju, otprilike?', 320],
  // --- svemir ---
  ['Na koliko stepeni Celzijusa ključa voda na vrhu Everesta, otprilike?', 70],
  ['Koliko sati traje jedan dan na Jupiteru, otprilike?', 10],
  ['Koliko hiljada Zemalja bi stalo u Sunce, otprilike?', 1300],
  ['Koliko stepeni Celzijusa je na površini Venere, otprilike?', 465],
  ['Koje godine je lansiran teleskop Habl?', 1990],
  ['Koje godine je Pluton prestao da se računa kao planeta?', 2006],
  // --- istorija i kultura ---
  ['Koje godine je pao Carigrad (Konstantinopolj)?', 1453],
  ['Koje godine je pala Bastilja?', 1789],
  ['Koje godine je proglašena nezavisnost SAD?', 1776],
  ['Koje godine je u Sarajevu ubijen Franc Ferdinand?', 1914],
  ['Koje godine je Vuk Karadžić objavio prvo izdanje Srpskog rječnika?', 1818],
  ['Koje godine je Srpska crkva dobila samostalnost (Sveti Sava arhiepiskop)?', 1219],
  ['Koje godine je rođen Mihajlo Pupin?', 1858],
  ['Koje godine je rođen Milutin Milanković?', 1879],
  ['Koje godine su održane prve moderne Olimpijske igre?', 1896],
  ['Koje godine je Beograd bio domaćin Evrovizije?', 2008],
  ['Koje godine je izašao prvi film o Hariju Poteru?', 2001],
  ['Koje godine su Bitlsi izdali prvi singl „Love Me Do“?', 1962],
  ['Koliko godina je imao Mocart kad je umro?', 35],
  ['Koliko knjiga ima serijal o Hariju Poteru?', 7],
  ['Koliko sezona ima serija Igra prestola?', 8],
  ['Koliko žica ima koncertna harfa?', 47],
  ['Koliko slova ima grčki alfabet?', 24],
  // --- sport ---
  ['Koliko igrača ima ragbi tim na terenu?', 15],
  ['Koliko rupa ima standardni golf teren?', 18],
  ['Koliko je najviše poena moguće jednom serijom od 3 strelice u pikadu?', 180],
  ['Koliki je najveći mogući brejk u snukeru?', 147],
  ['Koliki je savršen rezultat u kuglanju (bouling)?', 300],
  ['Koliko centimetara je visoka odbojkaška mreža za muškarce?', 243],
  ['Koji redni broj su imale Olimpijske igre u Parizu 2024?', 33],
  ['Koliko puta je Rafael Nadal osvojio Rolan Garos?', 14],
  ['Koliko grend slem titula je osvojio Rodžer Federer?', 20],
  ['Koliko minuta traje NBA utakmica (bez produžetaka)?', 48],
  ['Koje godine je Partizan postao prvak Evrope u košarci?', 1992],
  ['Koliko olimpijskih zlata u vaterpolu je osvojila Srbija (od 2006)?', 3],
  // --- svakodnevica ---
  ['Koliko kalorija ima jedan gram masti?', 9],
  ['Koliko piksela u širinu ima Full HD ekran?', 1920],
  ['Koliko znakova je bilo dozvoljeno u tvitu na početku Tvitera?', 140],
  ['Koliko cifara ima JMBG?', 13],
  ['Koji je međunarodni pozivni broj Srbije?', 381],
  ['Koji je broj hitne pomoći u Srbiji?', 194],
];

const fmt = (n) => Number(n).toLocaleString('sr-RS');

export function start(ctx) {
  ctx.state.game = { id: 'closest', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', qs: pickQuestions(ROUNDS) };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

let answer = 0;

// Pitanja se ne ponavljaju dok ne prođu sva: pamtimo koja su bila (na uređaju koji vodi igru).
function pickQuestions(n) {
  const KEY = 'guzva:closest:seen';
  let seen = [];
  try { seen = JSON.parse(store.get(KEY) ?? '[]'); } catch { /* */ }
  let fresh = QUESTIONS.filter(([q]) => !seen.includes(q));
  if (fresh.length < n) { seen = []; fresh = QUESTIONS; } // sva su viđena — kreće ispočetka
  const picked = shuffle(fresh).slice(0, n);
  store.set(KEY, JSON.stringify([...seen, ...picked.map(([q]) => q)]));
  return picked;
}

function nextRound(ctx) {
  const g = ctx.state.game;
  g.round += 1;
  const [question, value] = g.qs[g.round - 1];
  answer = value;
  Object.assign(g, { question, answer: null, guesses: {}, result: null, step: 'guess' });
  g.ids = ctx.activePlayers().map((p) => p.id);
  startTimer(ctx, g, GUESS_MS);
  ctx.sound('go');
  ctx.broadcast();
  ctx.after(GUESS_MS, () => reveal(ctx, g.round));
}

export function onMessage(ctx, from, type, payload) {
  const g = ctx.state.game;
  if (type !== 'guess' || g.step !== 'guess' || payload.nonce !== g.nonce || payload.round !== g.round || !g.ids.includes(from)) return;
  const n = Number(String(payload.value ?? '').replace(/\s|\./g, '').replace(',', '.'));
  if (!Number.isFinite(n)) return;
  g.guesses[from] = n;
  ctx.sound('pass');
  if (g.ids.every((id) => id in g.guesses || !ctx.player(id)?.connected)) reveal(ctx, g.round);
  else ctx.broadcast();
}

function reveal(ctx, round) {
  const g = ctx.state.game;
  if (g.round !== round || g.step !== 'guess') return;
  ctx.clearTimers();
  stopTimer(g);
  const rows = Object.entries(g.guesses).map(([id, v]) => ({ id, v, diff: Math.abs(v - answer) })).sort((a, b) => a.diff - b.diff);
  // Isti razmak = isti poeni.
  let place = 0;
  rows.forEach((r, i) => {
    if (i > 0 && r.diff !== rows[i - 1].diff) place = i;
    r.pts = POINTS[place] ?? 0;
  });
  for (const r of rows) {
    const p = ctx.player(r.id);
    if (p) p.score += r.pts;
  }
  g.answer = answer;
  g.result = rows;
  g.step = 'reveal';
  ctx.sound('end');
  ctx.broadcast();
  ctx.after(8000, () => (g.round < g.rounds ? nextRound(ctx) : ctx.finish()));
}

export function renderHost(ctx) {
  const g = ctx.state.game;
  const players = ctx.state.players;
  if (g.step === 'intro') return intro(meta, `${g.rounds} pitanja · samo brojevi · nema guglanja 😄`);
  const label = `<div class="round-label">Runda ${g.round}/${g.rounds}</div>`;
  const q = `<h1 class="big-question">${esc(g.question)}</h1>`;
  if (g.step === 'guess') {
    return `
      <section class="talk-live">${label}${q}
        <p class="rules">Upiši procenu na telefonu · ${Object.keys(g.guesses).length}/${g.ids.length}</p>
        ${timerHost(g)}
      </section>`;
  }
  // Brojevna linija: tačan odgovor u sredini, procene relativno (±100% od odgovora).
  const pos = (v) => 50 + Math.max(-1, Math.min(1, (v - g.answer) / (Math.abs(g.answer) || 1))) * 45;
  return `
    <section class="talk-live">${label}${q}
      <div class="answer-big">Tačno: <b>${fmt(g.answer)}</b></div>
      <div class="timeline num-line">
        <div class="axis"></div>
        <div class="target-line"><span>🎯</span></div>
        ${g.result.map((r, i) => `<div class="mark ${i === 0 ? 'best' : ''}" style="left:${pos(r.v)}%; --row:${i % 3}"><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span><span class="t">${fmt(r.v)}</span></div>`).join('')}
      </div>
      <ol class="results">${g.result.map((r, i) => `
        <li class="result-row" style="--i:${i}">
          <span class="place">${i + 1}</span><span class="avatar">${P(players, r.id)?.avatar ?? ''}</span>
          <span class="name">${esc(P(players, r.id)?.name ?? '')}</span>
          <span class="ms">${fmt(r.v)} <small class="muted">(±${fmt(r.diff)})</small></span>
          <span class="pts ${r.pts ? 'plus' : ''}">+${r.pts}</span>
        </li>`).join('')}</ol>
    </section>`;
}

export function renderPlayer(pc) {
  const g = pc.state.game;
  const { local, id } = pc;
  if (g.step === 'intro') return introPhone(meta, 'Kucaš samo broj. Ne mora tačno — samo bliže od ostalih!');
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.draft = {}; local.sent = null; }
  if (g.step === 'guess') {
    const mine = g.guesses?.[id] ?? local.sent;
    if (mine != null) return `<section class="tap-zone intro"><div class="huge">🤞</div><h2>${fmt(mine)}</h2><p class="muted">Čekamo ostale…</p>${timerPhone(g, local)}</section>`;
    return `
      <section class="tap-zone talk-phone">
        <h2>${esc(g.question)}</h2>
        ${timerPhone(g, local)}
        ${textForm(local, { name: 'g-num', placeholder: 'Tvoja procena (broj)', button: 'Pošalji', max: 12, mode: 'numeric' })}
      </section>`;
  }
  const r = g.result.find((x) => x.id === id);
  return `
    <section class="tap-zone result">
      <div class="huge">${r?.pts === 3 ? '🎯' : r?.pts ? '👌' : '🙈'}</div>
      <h2>Tačno: ${fmt(g.answer)}</h2>
      <p>${r ? `Ti: ${fmt(r.v)}` : 'Nisi poslao/la procenu'}</p>
      <p class="pts-big">+${r?.pts ?? 0}</p>
    </section>`;
}

export function playerSubmit(pc, form) {
  const g = pc.state.game;
  if (form.dataset.form !== 'g-num' || g.step !== 'guess') return;
  const raw = takeDraft(pc.local, 'g-num').trim();
  const n = Number(raw.replace(/\s|\./g, '').replace(',', '.'));
  if (!raw || !Number.isFinite(n)) return;
  pc.local.sent = n;
  pc.send('guess', { nonce: g.nonce, round: g.round, value: raw });
  pc.render();
}
