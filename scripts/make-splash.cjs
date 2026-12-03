// Uvodni ekran iPhone aplikacije (2732×2732, iOS ga iseče po sredini): plava podloga i logo.
// Na uspravnom telefonu se vidi samo srednjih ~1250 px širine — zato logo mora biti uži od ~1000 px.
//   node scripts/make-splash.cjs
const { chromium } = require('playwright');
const path = require('path');
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; width: 2732px; height: 2732px; display: grid; place-items: center; background: #1746d1 radial-gradient(rgba(255,255,255,.12) 7px, transparent 8px) 0 0 / 58px 58px; }
  h1 { margin: 0; font: 900 170px/1 Inter, sans-serif; letter-spacing: -3px; color: #ffe600; transform: rotate(-4deg);
    -webkit-text-stroke: 13px #111118; paint-order: stroke fill; text-shadow: 13px 13px 0 #111118; }
  h1 b { color: #ff2d2d; }
</style></head><body><h1>LUDNICA<b>!</b></h1></body></html>`;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 2732, height: 2732 } });
  await page.setContent(html);
  const dir = path.join(__dirname, '..', 'app', 'ios', 'App', 'App', 'Assets.xcassets', 'Splash.imageset');
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) await page.screenshot({ path: path.join(dir, f) });
  await browser.close();
  console.log('splash napravljen');
})();
