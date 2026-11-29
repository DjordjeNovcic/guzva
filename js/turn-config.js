// 🛰️ Relej za glas (TURN). Bez njega se telefoni na različitim mrežama (posebno na mobilnim
// podacima) često ne mogu direktno povezati — tada niko nikog ne čuje.
// Besplatan nalog: https://www.metered.ca/tools/openrelay/ → Dashboard → TURN Server →
// napravi „credential“ i prepiši ovde ime aplikacije (deo adrese pre .metered.live) i API ključ.
// Ovaj ključ služi samo da se dobije relej za glas, sme da stoji u sajtu.
export const turnConfig = {
  meteredApp: '', // npr. 'ludnica' za ludnica.metered.live
  meteredKey: '',
};
