// Firebase config — nalepi ovde vrednosti iz Firebase konzole:
// Project settings → General → Your apps → Web app (</>) → SDK setup and configuration → Config.
// Ove vrednosti nisu tajne (vide se u svakom web sajtu koji koristi Firebase); zaštitu daju
// pravila baze u database.rules.json.
//
// Kad je ovde null, igra radi u lokalnom režimu (kartice istog browsera).
// Za probe bez interneta: dodaj ?local u adresu.
export const firebaseConfig = {
  apiKey: 'AIzaSyAhKQA0lAUwgk3hdjxI29CtH6NEj2OYSB0',
  // ID Firebase projekta ostaje „guzva-…“ iz vremena kad se igra zvala Gužva — Firebase ne dozvoljava promenu ID-ja.
  authDomain: 'guzva-a515a.firebaseapp.com',
  databaseURL: 'https://guzva-a515a-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'guzva-a515a',
  storageBucket: 'guzva-a515a.firebasestorage.app',
  messagingSenderId: '840942346388',
  appId: '1:840942346388:web:9173d25f2d5df683369481',
};
