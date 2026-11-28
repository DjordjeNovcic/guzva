// Provera rasporeda: kači se na bilo koju probu i javlja ekrane koji ne staju.
//   VIEW_PHONE=360x640 VIEW_HOST=1280x720 node --require ./tests/audit-hook.cjs tests/play.cjs
// - Telefoni (uži od 700 px) dobijaju VIEW_PHONE, glavni ekran VIEW_HOST.
// - Na svakoj stranici se stalno proverava: širi sadržaj od ekrana (horizontalni skrol),
//   a na telefonu u igri i sadržaj viši od ekrana. Svaki ekran se prijavi jednom.
const { chromium } = require('playwright');

const size = (s) => { const [w, h] = String(s).split('x').map(Number); return { width: w, height: h }; };
const PHONE = process.env.VIEW_PHONE ? size(process.env.VIEW_PHONE) : null;
const HOST = process.env.VIEW_HOST ? size(process.env.VIEW_HOST) : null;
const found = new Map();

const detector = () => {
  const seen = new Set();
  setInterval(() => {
    const doc = document.documentElement;
    const where = () => {
      const top = document.querySelector('#app > *');
      return `${document.body.className.trim() || 'body'} › ${top ? `${top.tagName.toLowerCase()}.${[...top.classList].join('.')}` : '?'}`;
    };
    const problems = [];
    if (doc.scrollWidth > window.innerWidth + 2) {
      const wide = [...document.querySelectorAll('#app *')].filter((el) => el.getBoundingClientRect().right > window.innerWidth + 2)
        .slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`);
      problems.push(`širina ${doc.scrollWidth}>${window.innerWidth} (${wide.join(', ')})`);
    }
    if (document.body.classList.contains('in-game') && doc.scrollHeight > window.innerHeight + 2) {
      problems.push(`visina ${doc.scrollHeight}>${window.innerHeight}`);
    }
    for (const p of problems) {
      const key = `${where()} | ${p.split(' ')[0]}`;
      if (!seen.has(key)) { seen.add(key); console.log(`__LAYOUT__ ${window.innerWidth}x${window.innerHeight} | ${where()} | ${p}`); }
    }
  }, 300);
};

const origLaunch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const browser = await origLaunch(...args);
  const origNewContext = browser.newContext.bind(browser);
  browser.newContext = async (opts = {}) => {
    const ctx = await origNewContext(opts.viewport && opts.viewport.width < 700 && PHONE ? { ...opts, viewport: PHONE } : opts);
    await ctx.addInitScript(detector);
    const origNewPage = ctx.newPage.bind(ctx);
    ctx.newPage = async () => {
      const page = await origNewPage();
      const origSet = page.setViewportSize.bind(page);
      page.setViewportSize = (vs) => origSet(vs.width < 700 ? (PHONE ?? vs) : (HOST ?? vs));
      page.on('console', (m) => {
        const t = m.text();
        if (t.startsWith('__LAYOUT__')) found.set(t.replace(/\(.*\)$/, '').trim(), t);
      });
      return page;
    };
    return ctx;
  };
  const origClose = browser.close.bind(browser);
  browser.close = async () => {
    for (const t of found.values()) console.log(t.replace('__LAYOUT__', '⚠️ raspored:'));
    return origClose();
  };
  return browser;
};
