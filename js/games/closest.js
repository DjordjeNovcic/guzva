// 🎯 Najbliži
// Pitanje čiji je odgovor broj. Svako upiše procenu, a TV ih postavi na brojevnu liniju
// oko tačnog odgovora. Najbliži +3, drugi +2, treći +1.
import { esc, shuffle, store } from '../ui.js';
import { L, byLang, fmtNum, getLang } from '../i18n.js';
import { P, intro, introPhone, startTimer, stopTimer, takeDraft, textForm, timerHost, timerPhone } from './common.js';

export const meta = {
  id: 'closest',
  get name() { return L('Najbliži', 'Closest'); },
  emoji: '🎯',
  get rules() { return L('Pitanje — odgovor je <b>broj</b>. Upiši procenu. Najbliži tačnom <b>+3</b>, drugi <b>+2</b>, treći <b>+1</b>.', 'The answer is a <b>number</b>. Type your guess. Closest gets <b>+3</b>, second <b>+2</b>, third <b>+1</b>.'); },
};

const ROUNDS = 5;
const GUESS_MS = 30000;
const POINTS = [3, 2, 1];
// Samo proverene vrednosti.
const QUESTIONS_SR = [
  // --- LUDNICA: pitanja koja niko ne zna napamet ---
  // Jugo, ćevapi i naše gluposti
  ['Koliko konjskih snaga ima Jugo 45?', 45],
  ['Koliko kubika ima motor Juga 45?', 903],
  ['Koliko Juga (dugačkih 3,5 m) stane branik do branika od Beograda do Novog Sada (80 km), otprilike?', 22857],
  ['Koliko ćevapa ima u porciji „deset u pola“?', 10],
  ['Ako svaki dan pojedeš 3 ćevapa, koliko je to ćevapa za godinu dana?', 1095],
  ['Koliko nula je imala novčanica od 500 milijardi dinara iz 1993?', 11],
  ['Koliko brojeva ima u bubnju našeg Lota (7 od …)?', 39],
  ['Koliko različitih kombinacija postoji u Lotu 7 od 39?', 15380937],
  ['Koliko poslanika sedi u Skupštini Srbije?', 250],
  ['Koliko gradskih opština ima Beograd?', 17],
  ['Koliko litara piva ima u gajbi od 20 flaša od pola litra?', 10],
  ['Koliko čašica rakije od 0,03 l možeš da natočiš iz jedne litre (cele čašice)?', 33],
  ['Koliko epizoda ima serija „Vruć vetar“?', 10],
  ['Koliko slova ima reč „otorinolaringolog“?', 17],
  ['Koliko slova ima reč „prestolonaslednikovica“?', 22],
  ['Koliko slova ima u rečenici „Riba ribi grize rep“ (bez razmaka)?', 16],
  ['Ako piješ 2 kafe dnevno od 18. do 80. rođendana, koliko je to kafa (bez prestupnih godina)?', 45260],
  ['Koliko kilometara ima autoputem od Beograda do Niša, otprilike?', 237],
  // Životinje, ali one čudne stvari
  ['Koliko očiju ima većina paukova?', 8],
  ['Koliko komora ima kravlji želudac?', 4],
  ['Koliko kostiju ima vrat žirafe?', 7],
  ['Koliko zuba ima odrastao pas?', 42],
  ['Koliko zuba ima odrasla mačka?', 30],
  ['Koliko prstiju ukupno ima mačka (na sve četiri šape)?', 18],
  ['Koliko krakova ima lignja (sa dva duga pipka)?', 10],
  ['Koliko nogu ima jastog (sa kleštima)?', 10],
  ['Koliko očnih kapaka ima kamila na svakom oku?', 3],
  ['Koliko km/h može da trči noj, otprilike?', 70],
  ['Koliko kilograma je težak odrastao mužjak afričkog slona, otprilike?', 6000],
  ['Koliko sati dnevno prespava mačka, otprilike?', 15],
  ['Koliko dana živi kućna muva, otprilike?', 28],
  ['Koliko puta u sekundi kolibri zamahne krilima, otprilike?', 50],
  ['Koliko semenki ima na jednoj jagodi, otprilike?', 200],
  // Telo
  ['Koliko kostiju ima ljudsko stopalo?', 26],
  ['Koliko kostiju ima beba kad se rodi, otprilike?', 300],
  ['Koliko litara krvi ima odrastao čovek, otprilike?', 5],
  ['Koliko metara je dugačko tanko crevo odraslog čoveka, otprilike?', 6],
  ['Koliko dlaka ima na glavi prosečan čovek, otprilike?', 100000],
  ['Koliko puta u minuti čovek trepne, otprilike?', 15],
  ['Koliko godina prespava čovek koji živi 75 godina, a spava 8 sati dnevno?', 25],
  ['Koliko kalorija ima u kilogramu sala, otprilike?', 7700],
  // Rekordi i ludaci
  ['Koliko godina je živela najstarija osoba ikad (Žana Kalman)?', 122],
  ['Koliko dece je rodila žena sa najviše dece ikad (po Ginisu)?', 69],
  ['Koliko kilograma je imao najteži čovek ikad?', 635],
  ['Koliko centimetara je bio visok najniži odrastao čovek ikad, otprilike?', 55],
  ['Koliko hot-dogova je Džoi Česnat pojeo za 10 minuta (rekord iz 2021)?', 76],
  ['Koliko minuta je svetski rekord u zadržavanju daha (Budimir Šobat, 2021)?', 24],
  ['Koliko sati je trajao najduži poljubac na svetu (Tajland, 2013)?', 58],
  ['Koliko decimala broja pi je napamet izgovorio rekorder (2015)?', 70000],
  ['Koliko centimetara je svetski rekord u skoku uvis (Sotomajor)?', 245],
  ['Koliko centimetara je svetski rekord u skoku udalj (Pauel)?', 895],
  ['Koliko km/h je išao najbrži zvanično izmeren servis u tenisu (Izner)?', 253],
  ['Koliko stepenika ima trka uz Empajer Stejt Bilding?', 1576],
  // Sport, ali cepidlačenje
  ['Koliko centimetara je širok fudbalski gol?', 732],
  ['Koliko centimetara je visok fudbalski gol?', 244],
  ['Koliko centimetara je visoka teniska mreža na sredini, otprilike?', 91],
  ['Koliko grama je teška teniska loptica, otprilike?', 58],
  ['Koliko rupica ima loptica za golf (najčešće)?', 336],
  ['Koliko čunjeva se ruši u boulingu?', 10],
  ['Koliko kugli ima na stolu za bilijar „osmicu“, sa belom?', 16],
  ['Koliko polja sa brojevima ima tabla za pikado?', 20],
  ['Koliko igrača jednog tima je u vodi u vaterpolu (sa golmanom)?', 7],
  ['Koliko utakmica se odigra u ligi od 16 klubova ako svako igra sa svakim dvaput?', 240],
  // Igre i kocka
  ['Koliki je zbir svih brojeva na ruletu?', 666],
  ['Koliko polja ima evropski rulet (sa nulom)?', 37],
  ['Koliko tačkica ukupno ima komplet domina (do dupla šest)?', 168],
  ['Koliko figura ima na šahovskoj tabli na početku partije?', 32],
  ['Koliko kvadrata svih veličina ima na šahovskoj tabli?', 204],
  ['Koliko preseka ima tabla za igru go (19 × 19)?', 361],
  ['Koliko karata u špilu vredi 10 (desetke, žandari, dame, kraljevi)?', 16],
  ['Koliko pokemona ima prva generacija?', 151],
  // Tehnika
  ['Koliko sekundi traje prvi video ikad postavljen na Jutjub?', 19],
  ['Koliko znakova staje u jedan SMS?', 160],
  ['Koliko kilobajta staje na disketu od 3,5 inča?', 1440],
  ['Koliko tastera ima standardna tastatura?', 104],
  ['Koliko pesama je obećavao prvi iPod „u džepu“?', 1000],
  ['Koliko grama šećera ima u litri koka-kole?', 106],
  // Filmovi i bajke
  ['Koliko zvaničnih filmova o Džejmsu Bondu postoji (do 2021)?', 25],
  ['Koliko filmova ima glavni serijal „Brzi i žestoki“ (do 2023)?', 10],
  ['Koliko epizoda ima glavna saga „Ratovi zvezda“?', 9],
  ['Koliko „Roki“ filmova postoji (bez „Krida“)?', 6],
  ['Koliko prstenova moći ima u „Gospodaru prstenova“ (3 + 7 + 9 + 1)?', 20],
  ['Koliko godina je spavala Uspavana lepotica?', 100],
  ['Saberi: patuljci iz Snežane + Ali-Babini razbojnici + dalmatinci + praseta iz bajke. Koliko je to?', 151],
  ['Koliko crnih dirki ima klavir?', 36],
  ['Koliko belih dirki ima klavir?', 52],
  ['Koliko žica imaju zajedno gitara, violina, bas-gitara i koncertna harfa?', 61],
  // Računaj, majstore
  ['Koliko nogu imaju zajedno 3 pauka, 2 kokoške i jedna krava?', 32],
  ['Koliko prstiju (ruke i noge) ima fudbalski tim od 11 igrača?', 220],
  ['Koliko točkova imaju zajedno 7 bicikala, 4 tricikla i 3 automobila?', 38],
  ['Koliko ušiju ima u autobusu sa 52 putnika i vozačem?', 106],
  ['Koliko zuba imaju zajedno četiri odrasla čoveka sa svim umnjacima?', 128],
  ['Koliko minuta ima februar u prestupnoj godini?', 41760],
  ['Koliko sati ima prestupna godina?', 8784],
  ['Koliko sekundi traje film od 2 sata i 17 minuta?', 8220],
  ['Koliko sekundi ima mesec od 30 dana?', 2592000],
  ['Koliko dana traje milion sekundi (zaokruženo)?', 12],
  ['Koliko godina bi brojao do milijardu, jedan broj u sekundi (zaokruženo)?', 32],
  ['Koliko je 99 × 99?', 9801],
  ['Koliko je 12 × 12 × 12?', 1728],
  ['Koliko je 1 × 2 × 3 × 4 × 5 × 6 × 7?', 5040],
  ['Koliko je 2 na šesnaesti stepen?', 65536],
  ['Koliki je zbir svih brojeva od 1 do 100?', 5050],
  ['Koliko prostih brojeva ima manjih od 100?', 25],
  ['Koliko puta se cifra 7 pojavi u brojevima od 1 do 100?', 20],
  ['Koliko nula ima gugol?', 100],
  ['Koliko rukovanja ima kad se 20 ljudi rukuje svako sa svakim?', 190],
  ['Koliko puta za 24 sata otkuca sat koji kuca samo pune sate (u 3 sata — 3 puta)?', 156],
  ['Koliko minuta ima do ponoći ako je 17:23?', 397],
  ['Koliko dana ima od 1. januara do 31. avgusta u običnoj godini?', 243],
  ['Koliko koraka od 80 cm napraviš na 5 kilometara?', 6250],
  ['Koliko kocki šećera od 5 g ima u kilogramu?', 200],
  ['Koliko čaša od 2 dl možeš da napuniš iz bureta od 50 litara?', 250],
  ['Koliko čokolada od 100 g je teško kao slon od 5 tona?', 50000],
  ['Koliko litara vode ode na tuširanje od 10 minuta, ako curi 12 litara u minuti?', 120],
  // --- ostala pitanja ---
  ['Koliko kostiju ima odrastao čovek?', 206],
  ['Koliko država ima Evropska unija?', 27],
  ['Koliko sekundi ima jedan dan?', 86400],
  ['Koliko kilometara je obim Zemlje oko ekvatora?', 40075],
  ['Koliko metara je visok Mont Everest?', 8849],
  ['Koliko tipki ima klavir?', 88],
  ['Koliko polja ima šahovska tabla?', 64],
  ['Koliko kilometara je u proseku Mesec udaljen od Zemlje?', 384400],
  ['Koliko metara je visok Burdž Kalifa?', 828],
  ['Koliko država ima Afrika?', 54],
  ['Koliko godina je imao Nikola Tesla kad je umro?', 86],
  ['Koliko metara je dug maraton?', 42195],
  ['Koliko godina je trajao Stogodišnji rat?', 116],
  ['Koliko stanovnika ima Srbija po popisu iz 2022?', 6647003],
  ['Koliko zuba ima odrastao čovek (sa umnjacima)?', 32],
  ['Koliko metara u sekundi prelazi zvuk u vazduhu na 20 °C?', 343],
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
  ['Koliko minuta je trajao najkraći rat u istoriji (Anglo-zanzibarski)?', 38],
  ['Koliko godina je vladala kraljica Elizabeta II?', 70],
  ['Koliko godina je imala kraljica Elizabeta II kad je umrla?', 96],
  // --- tehnologija ---
  // --- sport ---
  ['Koliko puta je Brazil bio svetski prvak u fudbalu?', 5],
  ['Koliko puta je Jugoslavija/Srbija bila svetski prvak u košarci (muški)?', 5],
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
  // --- istorija i kultura ---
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
  ['Koliko olimpijskih zlata u vaterpolu je osvojila Srbija (od 2006)?', 3],
  // --- svakodnevica ---
  ['Koliko kalorija ima jedan gram masti?', 9],
  ['Koliko piksela u širinu ima Full HD ekran?', 1920],
  ['Koliko znakova je bilo dozvoljeno u tvitu na početku Tvitera?', 140],
  ['Koliko cifara ima JMBG?', 13],
  ['Koji je međunarodni pozivni broj Srbije?', 381],
  ['Koji je broj hitne pomoći u Srbiji?', 194],
];

// English: universal facts translated, Serbia-specific ones swapped for international/UK/US ones.
const QUESTIONS_EN = [
  ["How many bones does an adult human have?", 206],
  ["How many countries are in the European Union?", 27],
  ["How many seconds are there in a day?", 86400],
  ["About how many kilometres is the Earth's circumference at the equator?", 40075],
  ["How many metres tall is Mount Everest?", 8849],
  ["How many keys does a standard piano have?", 88],
  ["In what year did humans first walk on the Moon?", 1969],
  ["How many squares are on a chessboard?", 64],
  ["On average, about how many kilometres away is the Moon?", 384400],
  ["How many metres tall is the Burj Khalifa?", 828],
  ["How many countries are there in Africa?", 54],
  ["How old was Nikola Tesla when he died?", 86],
  ["How many metres long is a marathon?", 42195],
  ["In what year did the Titanic sink?", 1912],
  ["How many years did the Hundred Years' War actually last?", 116],
  ["How many teeth does an adult have (including wisdom teeth)?", 32],
  ["How many metres per second does sound travel in air at 20 °C, roughly?", 343],
  ["In what year did Alexander Graham Bell patent the telephone?", 1876],
  ["How many stars are on the US flag?", 50],
  ["About how many metres tall is the Eiffel Tower today?", 330],
  ["How many steps lead to the top of the Eiffel Tower?", 1665],
  ["In what year did the Berlin Wall fall?", 1989],
  ["In what year did Novak Djokovic win Wimbledon for the first time?", 2011],
  ["How many Grand Slam singles titles had Novak Djokovic won by the end of 2024?", 24],
  ["How many minutes did the longest tennis match in history last (Isner vs Mahut)?", 665],
  ["How many metres tall is Kilimanjaro?", 5895],
  ["How many metres tall is Angel Falls, the world's highest waterfall?", 979],
  ["About how many metres tall was the Great Pyramid of Giza when it was built?", 147],
  ["How many metres tall is the Statue of Liberty, including its pedestal?", 93],
  ["How many metres tall is Christ the Redeemer in Rio (without the pedestal)?", 30],
  ["How many metres tall is Big Ben's tower (the Elizabeth Tower)?", 96],
  ["About how many kilometres long is the Panama Canal?", 82],
  ["About how many kilometres long is the Channel Tunnel?", 50],
  ["About how many kilometres long is the Nile?", 6650],
  ["How many kilometres per second does light travel (rounded down)?", 299792],
  ["On average, about how many million kilometres is the Earth from the Sun?", 150],
  ["About how many seconds does light take to travel from the Sun to the Earth?", 499],
  ["How many people have walked on the Moon?", 12],
  ["How many countries are members of the United Nations?", 193],
  ["How many bones are in the human hand (including the wrist)?", 27],
  ["How many seconds are there in a week?", 604800],
  ["How many days are in a leap year?", 366],
  ["How many minutes are in a day?", 1440],
  ["How many hours are in a week?", 168],
  ["How many hours are in a (non-leap) year?", 8760],
  ["How many hours ahead of New York is London (most of the year)?", 5],
  ["How many chromosomes does a human have?", 46],
  ["How many baby teeth does a child have?", 20],
  ["How many centimetres tall was the tallest man ever (Robert Wadlow)?", 272],
  ["About what percentage of the Earth's surface is covered by water?", 71],
  ["How many planets are in our Solar System?", 8],
  ["How many Earth days does it take Mars to orbit the Sun?", 687],
  ["About how many kilometres is the Earth's diameter at the equator?", 12756],
  ["Roughly how many kilometres up does the International Space Station orbit?", 400],
  ["In what year did Yuri Gagarin become the first person in space?", 1961],
  ["About how many days did the Apollo 11 mission last?", 8],
  ["Roughly how many billion people lived on Earth in 2024?", 8],
  ["How many elements are in the periodic table?", 118],
  ["What is the atomic number of gold?", 79],
  ["At how many degrees Fahrenheit does water boil (at sea level)?", 212],
  ["How many metres are in a mile (rounded)?", 1609],
  ["How many grams are in a pound (rounded)?", 454],
  ["How many millilitres are in a US gallon (rounded)?", 3785],
  ["What is 37 × 23?", 851],
  ["What is 17 × 17?", 289],
  ["What is 2 to the power of 10?", 1024],
  ["In what year did Columbus reach the Americas?", 1492],
  ["In what year did World War II begin?", 1939],
  ["In what year did World War I end?", 1918],
  ["In what year was Nikola Tesla born?", 1856],
  ["About how many minutes did the shortest war in history (Anglo-Zanzibar War) last?", 38],
  ["How many years did Queen Elizabeth II reign?", 70],
  ["How old was Queen Elizabeth II when she died?", 96],
  ["In what year was Google founded?", 1998],
  ["In what year was Facebook founded?", 2004],
  ["In what year was YouTube founded?", 2005],
  ["In what year was the first iPhone released?", 2007],
  ["In what year was the first PlayStation released in Japan?", 1994],
  ["How many times have Brazil won the men's football World Cup?", 5],
  ["How many centimetres high is a basketball hoop?", 305],
  ["Usain Bolt's 100 m world record is 9.xx seconds. What is it in hundredths of a second?", 958],
  ["How many Olympic medals did Michael Phelps win in total?", 28],
  ["How many teams play in the NBA?", 30],
  ["How many teams play at the 2026 FIFA World Cup?", 48],
  ["How many balls are on a snooker table at the start of a frame (including the cue ball)?", 22],
  ["How many cards are in a standard deck (without jokers)?", 52],
  ["How many spaces are there around a Monopoly board?", 40],
  ["How many tiles are in a standard double-six set of dominoes?", 28],
  ["What do all the dots on a standard die add up to?", 21],
  ["How many small cubes are visible from the outside of a 3×3 Rubik's Cube?", 26],
  ["How many metres tall is the Empire State Building (to the roof)?", 381],
  ["About how many metres tall is the Leaning Tower of Pisa?", 56],
  ["How many metres long is the Golden Gate Bridge in total?", 2737],
  ["How many floors does the Burj Khalifa have?", 163],
  ["How many metres tall is the Burj Al Arab hotel?", 321],
  ["About how many kilometres long is the Suez Canal?", 193],
  ["How many kilometres long is the Great Wall of China with all its branches (2012 survey)?", 21196],
  ["About how many metres deep is the Mariana Trench, the deepest point in the ocean?", 10935],
  ["How many cantons does Switzerland have?", 26],
  ["How many countries are there in South America?", 12],
  ["How many countries were in NATO in 2024?", 32],
  ["About how many metres tall is Mount Olympus?", 2918],
  ["About how many metres tall is Mount Vesuvius?", 1281],
  ["About how many metres tall is Mont Blanc?", 4806],
  ["How many symphonies did Beethoven write?", 9],
  ["How many episodes of Friends are there?", 236],
  ["How many minutes long is the film Titanic (1997)?", 194],
  ["How many Oscars did the film Titanic win?", 11],
  ["How many hearts does an octopus have?", 3],
  ["Roughly how many months does an elephant pregnancy last?", 22],
  ["Roughly what top speed can a cheetah reach, in km/h?", 110],
  ["How many time zones does Russia have?", 11],
  ["How many metres deep is Lake Baikal, the deepest lake in the world?", 1642],
  ["How many metres tall is Mount Fuji?", 3776],
  ["How many metres tall is Mount Elbrus, the highest peak in Europe?", 5642],
  ["How many metres tall is Aconcagua, the highest peak in South America?", 6961],
  ["About how many metres high is Niagara's Horseshoe Falls?", 51],
  ["How many bones are in the human skull?", 22],
  ["How many pairs of ribs does a human have?", 12],
  ["Roughly what percentage of the human body is water?", 60],
  ["Roughly how many times does a human heart beat in a day?", 100000],
  ["How many eyes does a honeybee have?", 5],
  ["Roughly how many hours a day does a koala sleep?", 20],
  ["Roughly how fast can a peregrine falcon dive, in km/h?", 320],
  ["Roughly at what temperature in °C does water boil on the summit of Everest?", 70],
  ["Roughly how many hours long is a day on Jupiter?", 10],
  ["Roughly how many thousand Earths could fit inside the Sun?", 1300],
  ["Roughly how hot is the surface of Venus, in °C?", 465],
  ["In what year was the Hubble Space Telescope launched?", 1990],
  ["In what year was Pluto demoted from being a planet?", 2006],
  ["In what year did Constantinople fall to the Ottomans?", 1453],
  ["In what year was the Bastille stormed?", 1789],
  ["In what year did the USA declare independence?", 1776],
  ["In what year was Archduke Franz Ferdinand assassinated in Sarajevo?", 1914],
  ["In what year were the first modern Olympic Games held?", 1896],
  ["In what year was the first Harry Potter film released?", 2001],
  ["In what year did the Beatles release their first single, “Love Me Do”?", 1962],
  ["How old was Mozart when he died?", 35],
  ["How many books are in the main Harry Potter series?", 7],
  ["How many seasons does Game of Thrones have?", 8],
  ["How many strings does a concert harp have?", 47],
  ["How many letters are in the Greek alphabet?", 24],
  ["How many players does a rugby union team have on the pitch?", 15],
  ["How many holes are on a standard golf course?", 18],
  ["What is the highest score possible with three darts?", 180],
  ["What is the maximum break in snooker (without a free ball)?", 147],
  ["What is a perfect score in ten-pin bowling?", 300],
  ["How many centimetres high is a men's volleyball net?", 243],
  ["Paris 2024 was the Games of which Olympiad (what number)?", 33],
  ["How many times did Rafael Nadal win the French Open?", 14],
  ["How many Grand Slam singles titles did Roger Federer win?", 20],
  ["How many minutes long is an NBA game (without overtime)?", 48],
  ["How many calories are in one gram of fat?", 9],
  ["How many pixels wide is a Full HD screen?", 1920],
  ["How many characters were allowed in a tweet when Twitter started?", 140],
  ["How many letters are in the English alphabet?", 26],
  ["In what year did England win the football World Cup?", 1966],
  ["In what year was the Battle of Hastings?", 1066],
  ["In what year was Magna Carta sealed?", 1215],
  ["In what year was the Great Fire of London?", 1666],
  ["How many senators sit in the US Senate?", 100],
  ["How many members sit in the US House of Representatives?", 435],
  ["How many metres tall is Ben Nevis, the UK's highest mountain?", 1345],
  ["About how many metres tall is the Shard in London?", 310],
  ["How many metres tall is the London Eye?", 135],
  ["In what year did the Channel Tunnel open?", 1994],
  ["How many years did Queen Victoria reign?", 63],
  ["Abraham Lincoln was which number US president?", 16],
  ["How many players does a baseball team have on the field?", 9],
  ["How many points is a touchdown worth in American football (before the extra point)?", 6],
  ["How many yards are there between the goal lines of an American football field?", 100],
  ["In what year was the first Wimbledon Championship held?", 1877],
  ["How many feet are in a mile?", 5280],
  ["How many ounces are in a pound?", 16],
  ["How many millilitres are in a British pint (rounded)?", 568],
  ["In what year was the first Star Wars film released?", 1977],
  ["In what year did Disneyland open in California?", 1955],
  ["How many dwarfs are there in Snow White?", 7],
  ["How many players per team are on the ice in ice hockey (including the goalie)?", 6],
  ["In what year did the Wright brothers make their first powered flight?", 1903],
  ["In what year did euro banknotes and coins go into circulation?", 2002],
  ["In what year was Wikipedia launched?", 2001],
  ["In what year was Amazon founded?", 1994],
  ["In what year was Microsoft founded?", 1975],
  ["In what year was Apple founded?", 1976],
  ["In what year was Instagram launched?", 2010],
  ["How many sides does a British 50p coin have?", 7],
  ["How many squares are on a Scrabble board?", 225],
  ["How many tiles are in a standard English Scrabble set?", 100],
  ["How many pieces are on the board at the start of a chess game?", 32],
  ["How many black keys does a standard piano have?", 36],
  ["How many strings does a violin have?", 4],
  ["How many countries share a land border with Germany?", 9],
  ["How many US states border Canada?", 13],
  ["In what year did Hawaii become a US state?", 1959],
  ["In what year was the Eiffel Tower completed?", 1889],
  ["In what year was the first FIFA World Cup held?", 1930],
  ["How many times have Germany (including West Germany) won the men's football World Cup?", 4],
  ["How many World Cups did Pelé win?", 3],
  ["In what year did Usain Bolt set his 100 m world record?", 2009],
  ["Absolute zero is minus how many degrees Celsius (rounded)?", 273],
  ["Roughly how many litres of blood does an adult have?", 5],
  ["In what year was the first Harry Potter book published?", 1997],
  ["How many Oscars did The Lord of the Rings: The Return of the King win?", 11],
  ["In what year did the Beatles break up?", 1970],
  ["How old was Elvis Presley when he died?", 42],
  ["In what year was William Shakespeare born?", 1564],
  ["How many sonnets did Shakespeare write?", 154],
  ["How many degrees are there in a full circle?", 360],
  ["What is 12 × 12?", 144],
  ["How many metres tall is Denali, the highest peak in North America?", 6190],
  ["How many metres tall is Mount Kosciuszko, Australia's highest peak?", 2228],
  ["In what year did the Sydney Opera House open?", 1973],
  ["How many provinces does Canada have?", 10],
  ["How many Olympic gold medals did Michael Phelps win?", 23],
  ["In what year did the Chernobyl disaster happen?", 1986],
  ["How many years did Nelson Mandela spend in prison?", 27],
  ["In what year did the Soviet Union break up?", 1991],
  ["In what year was President John F. Kennedy assassinated?", 1963],
  ["How many Apollo missions landed people on the Moon?", 6],
  ["How many moons does Mars have?", 2],
  ["In what year was Sputnik 1, the first satellite, launched?", 1957],
  ["How many bones are in a human foot?", 26],
  ["How many neck vertebrae does a giraffe have?", 7],
  ["How many minutes does a rugby union match last (without stoppages)?", 80],
  ["How many balls are bowled in an over in cricket?", 6],
  ["How many Pokémon were in the original Pokémon Red and Blue?", 151],
  ["In what year was Super Mario Bros. first released in Japan?", 1985],
  ["In what year was the first Toy Story film released?", 1995],
  ["What is the international dialling code for the UK?", 44],
  ["What is the emergency phone number in the UK?", 999],
  ["What is the emergency phone number in the USA?", 911],
  ["How many digits are in a standard Visa or Mastercard card number?", 16],
];

const fmt = (n) => fmtNum(n);

// Srpski: „.“ je hiljada, „,“ decimala. Engleski: „,“ je hiljada, „.“ decimala.
const parseNum = (raw) => Number(getLang() === 'en'
  ? String(raw ?? '').replace(/[\s,]/g, '')
  : String(raw ?? '').replace(/\s|\./g, '').replace(',', '.'));

export function start(ctx) {
  ctx.state.game = { id: 'closest', nonce: Math.random().toString(36).slice(2, 7), round: 0, rounds: ROUNDS, step: 'intro', qs: pickQuestions(ROUNDS) };
  ctx.broadcast();
  ctx.after(6000, () => nextRound(ctx));
}

let answer = 0;

// Pitanja se ne ponavljaju dok ne prođu sva: pamtimo koja su bila (na uređaju koji vodi igru).
function pickQuestions(n) {
  const lang = getLang();
  const KEY = lang === 'sr' ? 'ludnica:closest:seen' : `ludnica:closest:seen:${lang}`;
  const QUESTIONS = byLang({ sr: QUESTIONS_SR, en: QUESTIONS_EN });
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
  const n = parseNum(payload.value);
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
  if (g.step === 'intro') return intro(meta, L(`${g.rounds} pitanja · samo brojevi · nema guglanja 😄`, `${g.rounds} questions · numbers only · no googling 😄`));
  const label = `<div class="round-label">${L('Runda', 'Round')} ${g.round}/${g.rounds}</div>`;
  const q = `<h1 class="big-question">${esc(g.question)}</h1>`;
  if (g.step === 'guess') {
    return `
      <section class="talk-live">${label}${q}
        <p class="rules">${L('Upiši procenu na telefonu', 'Type your guess on your phone')} · ${Object.keys(g.guesses).length}/${g.ids.length}</p>
        ${timerHost(g)}
      </section>`;
  }
  // Brojevna linija: tačan odgovor u sredini, procene relativno (±100% od odgovora).
  const pos = (v) => 50 + Math.max(-1, Math.min(1, (v - g.answer) / (Math.abs(g.answer) || 1))) * 45;
  return `
    <section class="talk-live">${label}${q}
      <div class="answer-big">${L('Tačno', 'Answer')}: <b>${fmt(g.answer)}</b></div>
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
  if (g.step === 'intro') return introPhone(meta, L('Kucaš samo broj. Ne mora tačno — samo bliže od ostalih!', 'Just type a number. It doesn’t have to be exact — just closer than everyone else!'));
  const key = `${g.nonce}:${g.round}`;
  if (local.key !== key) { local.key = key; local.draft = {}; local.sent = null; }
  if (g.step === 'guess') {
    const mine = g.guesses?.[id] ?? local.sent;
    if (mine != null) return `<section class="tap-zone intro"><div class="huge">🤞</div><h2>${fmt(mine)}</h2><p class="muted">${L('Čekamo ostale…', 'Waiting for the others…')}</p>${timerPhone(g, local)}</section>`;
    return `
      <section class="tap-zone talk-phone">
        <h2>${esc(g.question)}</h2>
        ${timerPhone(g, local)}
        ${textForm(local, { name: 'g-num', placeholder: L('Tvoja procena (broj)', 'Your guess'), button: L('Pošalji', 'Send'), max: 12, mode: 'numeric' })}
      </section>`;
  }
  const r = g.result.find((x) => x.id === id);
  return `
    <section class="tap-zone result">
      <div class="huge">${r?.pts === 3 ? '🎯' : r?.pts ? '👌' : '🙈'}</div>
      <h2>${L('Tačno', 'Answer')}: ${fmt(g.answer)}</h2>
      <p>${r ? `${L('Ti', 'You')}: ${fmt(r.v)}` : L('Nisi poslao/la procenu', 'You didn’t send a guess')}</p>
      <p class="pts-big">+${r?.pts ?? 0}</p>
    </section>`;
}

export function playerSubmit(pc, form) {
  const g = pc.state.game;
  if (form.dataset.form !== 'g-num' || g.step !== 'guess') return;
  const raw = takeDraft(pc.local, 'g-num').trim();
  const n = parseNum(raw);
  if (!raw || !Number.isFinite(n)) return;
  pc.local.sent = n;
  pc.send('guess', { nonce: g.nonce, round: g.round, value: raw });
  pc.render();
}
