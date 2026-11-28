// Firebase config — nalepi ovde vrednosti iz Firebase konzole:
// Project settings → General → Your apps → Web app (</>) → SDK setup and configuration → Config.
// Ove vrednosti nisu tajne (vide se u svakom web sajtu koji koristi Firebase); zaštitu daju
// pravila baze u database.rules.json.
//
// Dok je ovde null, igra radi u lokalnom režimu (kartice istog browsera).
//
// Primer:
// export const firebaseConfig = {
//   apiKey: 'AIza…',
//   authDomain: 'guzva-xxxx.firebaseapp.com',
//   databaseURL: 'https://guzva-xxxx-default-rtdb.europe-west1.firebasedatabase.app',
//   projectId: 'guzva-xxxx',
//   storageBucket: 'guzva-xxxx.appspot.com',
//   messagingSenderId: '…',
//   appId: '1:…:web:…',
// };
export const firebaseConfig = null;
