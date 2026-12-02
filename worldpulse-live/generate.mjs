import { writeFileSync, mkdirSync } from 'node:fs';

const FEEDS = [
  ['BBC News – World','https://feeds.bbci.co.uk/news/world/rss.xml','en'],
  ['BBC News – Business','https://feeds.bbci.co.uk/news/business/rss.xml','en'],
  ['BBC News – Technology','https://feeds.bbci.co.uk/news/technology/rss.xml','en'],
  ['BBC News – Science & Environment','https://feeds.bbci.co.uk/news/science_and_environment/rss.xml','en'],
  ['BBC News – Health','https://feeds.bbci.co.uk/news/health/rss.xml','en'],
  ['BBC Sport','https://feeds.bbci.co.uk/sport/rss.xml','en'],
  ['BBC News عربي','https://feeds.bbci.co.uk/arabic/rss.xml','ar'],
  ['Al Jazeera English','https://www.aljazeera.com/xml/rss/all.xml','en'],
  ['France 24 (English)','https://www.france24.com/en/rss','en'],
  ['France 24 (Français)','https://www.france24.com/fr/rss','fr'],
  ['فرانس 24','https://www.france24.com/ar/rss','ar'],
  ['UN News (English)','https://news.un.org/feed/subscribe/en/news/all/rss.xml','en'],
  ['أخبار الأمم المتحدة','https://news.un.org/feed/subscribe/ar/news/all/rss.xml','ar'],
  ['Deutsche Welle','https://rss.dw.com/rdf/rss-en-all','en'],
  ['The Guardian – World','https://www.theguardian.com/world/rss','en'],
  ['NPR News','https://feeds.npr.org/1001/rss.xml','en'],
  ['Le Monde – À la une','https://www.lemonde.fr/rss/une.xml','fr'],
  ['Ars Technica','https://feeds.arstechnica.com/arstechnica/index','en'],
  ['The Hacker News','https://feeds.feedburner.com/TheHackersNews','en'],
  ['Krebs on Security','https://krebsonsecurity.com/feed/','en'],
  ['BleepingComputer','https://www.bleepingcomputer.com/feed/','en'],
  ['NASA','https://www.nasa.gov/feed/','en'],
];

const decode = (s='') => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const esc = (s='') => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const pick = (block, tag) => { const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`,'i')); return m ? decode(m[1]) : ''; };
const pickLink = (block) => { const m = block.match(/<link[^>]*href="([^"]+)"/i); if (m) return m[1]; return pick(block,'link'); };

async function fetchFeed([source,url,lang]) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'WorldPulseAI/1.0' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return [];
    const xml = await res.text();
    const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
    return blocks.slice(0, 15).map(b => ({
      title: pick(b,'title'), summary: (pick(b,'description') || pick(b,'summary') || pick(b,'content')).slice(0, 500),
      url: pickLink(b), date: pick(b,'pubDate') || pick(b,'published') || pick(b,'updated'), source, lang,
    })).filter(a => a.title && a.url);
  } catch { return []; }
}

const all = (await Promise.all(FEEDS.map(fetchFeed))).flat();
const seen = new Set(); const items = [];
for (const a of all) { const k = a.title.toLowerCase().replace(/\s+/g,' '); if (!seen.has(k)) { seen.add(k); items.push(a); } }
items.sort((x,y) => (Date.parse(y.date)||0) - (Date.parse(x.date)||0));
const top = items.slice(0, 120);
const now = new Date().toISOString();
const cards = top.map(a => `<article class="card"><div class="src">${esc(a.source)} · ${esc(a.lang)}</div><h2>${esc(a.title)}</h2><p>${esc(a.summary)}</p><a href="${esc(a.url)}" target="_blank" rel="noopener">المصدر الأصلي</a></article>`).join('\n');
const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WorldPulse AI</title><style>body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#f7f3ea;color:#17130c}header{position:sticky;top:0;background:#fffdf7;border-bottom:1px solid #e5dcc8;padding:16px 20px}h1{margin:0;font-size:28px}.sub{color:#6b6252}.stats{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.pill{background:#fff;border:1px solid #e5dcc8;border-radius:999px;padding:6px 10px}main{max-width:1100px;margin:0 auto;padding:18px;display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}.card{background:#fff;border:1px solid #e5dcc8;border-radius:16px;padding:16px}.card h2{font-size:19px;line-height:1.35;margin:8px 0}.card p{color:#4c463c;line-height:1.6}.src{font-size:12px;color:#9a3b26;font-weight:700}a{color:#9a3b26;font-weight:700;text-decoration:none}</style></head><body><header><h1>WorldPulse AI</h1><div class="sub">منصة أخبار تلقائية تعمل على GitHub Actions وتتحدث كل 30 دقيقة</div><div class="stats"><span class="pill">أخبار: ${top.length}</span><span class="pill">آخر تحديث: ${now}</span></div></header><main>${cards}</main></body></html>`;
mkdirSync('worldpulse', { recursive: true });
writeFileSync('worldpulse/index.html', html);
console.log(`generated ${top.length} articles`);
