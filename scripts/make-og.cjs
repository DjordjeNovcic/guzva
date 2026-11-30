// Pravi sličicu za deljenje linka (Viber, WhatsApp, Facebook…): icons/og.png, 1200×630.
//   node scripts/make-og.cjs
const { chromium } = require('playwright');
const path = require('path');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; font-family: Inter, system-ui, sans-serif;
    background: #1746d1 radial-gradient(rgba(255,255,255,.13) 3px, transparent 3.5px) 0 0 / 26px 26px; color: #fff; }
  .rays { position: absolute; inset: -400px; background: repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,.06) 0 10deg, transparent 10deg 20deg); }
  .wrap { position: relative; height: 100%; display: grid; place-items: center; text-align: center; }
  h1 { margin: 0; font: 900 176px/1 Inter, sans-serif; letter-spacing: -4px; color: #ffe600; transform: rotate(-4deg);
    -webkit-text-stroke: 12px #111118; paint-order: stroke fill; text-shadow: 12px 12px 0 #111118; }
  h1 b { color: #ff2d2d; }
  .bubble { display: inline-block; margin-top: 26px; background: #fff; color: #111118; border: 6px solid #111118; border-radius: 26px;
    box-shadow: 8px 8px 0 #111118; padding: 14px 30px; font: 800 40px/1.2 Inter, sans-serif; }
  .row { display: flex; gap: 16px; justify-content: center; margin-top: 30px; }
  .row span { width: 78px; height: 78px; display: grid; place-items: center; font-size: 46px; background: #fff; border: 5px solid #111118; border-radius: 18px; box-shadow: 5px 5px 0 #111118; }
  .row span:nth-child(odd) { transform: rotate(-5deg); } .row span:nth-child(even) { transform: rotate(4deg); }
</style></head><body><div class="rays"></div><div class="wrap"><div>
  <h1>LUDNICA<b>!</b></h1>
  <div class="bubble">Igre za žurku · telefon je dugme, TV je tabla</div>
  <div class="row"><span>💣</span><span>🤠</span><span>🐔</span><span>🍾</span><span>🪑</span><span>🎨</span><span>🎣</span><span>🤥</span></div>
</div></div></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(__dirname, '..', 'icons', 'og.png') });
  // JPG je manji (WhatsApp ne prikazuje velike slike); PNG se posle pretvori: python3 -c "from PIL import Image; Image.open('icons/og.png').convert('RGB').save('icons/og.jpg', quality=88)" && rm icons/og.png
  await browser.close();
  console.log('icons/og.png');
})();
