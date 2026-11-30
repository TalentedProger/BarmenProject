import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('client/dist');
const site = 'https://cocktailomaker.ru';
const articles = JSON.parse(fs.readFileSync('content/seo/articles.json','utf8'));
const categories = JSON.parse(fs.readFileSync('content/seo/categories.json','utf8'));
const collections = JSON.parse(fs.readFileSync('content/seo/collections.json','utf8'));
const published = item => item.status === 'published';
const staticUrls = [
  '/', '/catalog', '/generator', '/constructor',
  ...Array.from({length:12},(_,i)=>`/recipe/${i+1}`),
  '/articles/', '/collections/', '/about/', '/editorial-policy/',
  ...articles.filter(published).map(x=>`/articles/${x.slug}/`),
  ...categories.filter(published).map(x=>`/articles/category/${x.slug}/`),
  ...collections.filter(published).map(x=>`/collections/${x.slug}/`),
];
const allowedLegacy = new Set(['/courses','/course/mixology-basics','/course/mixology-basics/module/1','/auth','/profile','/favorites']);
const failures = [];
const fail = message => failures.push(message);
const count = (s,re) => [...s.matchAll(re)].length;
const pathFor = url => url === '/' ? path.join(root,'index.html') : path.join(root,url.replace(/^\//,''),'index.html');

for (const url of staticUrls) {
  const file = pathFor(url);
  if (!fs.existsSync(file)) { fail(`${url}: missing HTML`); continue; }
  const html = fs.readFileSync(file,'utf8');
  const canonical = `${site}${url}`;
  if (!/<html[^>]*lang="ru"/.test(html)) fail(`${url}: lang missing`);
  if (count(html,/<title>[\s\S]*?<\/title>/g) !== 1) fail(`${url}: title count`);
  if (count(html,/<meta name="description"[^>]*>/g) !== 1) fail(`${url}: description count`);
  if (count(html,/<link rel="canonical"[^>]*>/g) !== 1 || !html.includes(`href="${canonical}"`)) fail(`${url}: canonical`);
  if (count(html,/<h1(?:\s|>)[\s\S]*?<\/h1>/g) !== 1) fail(`${url}: H1 count`);
  if (!html.includes('href="/')) fail(`${url}: no HTML links`);
  if (html.includes('content="noindex')) fail(`${url}: unexpected noindex`);
  for (const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(match[1]); } catch { fail(`${url}: invalid JSON-LD`); }
  }
  for (const match of html.matchAll(/href="(\/[^"#?]*)(?:\?[^"#]*)?(?:#[^"]*)?"/g)) {
    const href = match[1];
    if (href.startsWith('/assets/') || /\.(?:css|js|ico|png|jpg|jpeg|svg|webp|webmanifest)$/.test(href)) continue;
    if (!staticUrls.includes(href) && !allowedLegacy.has(href)) fail(`${url}: broken internal link ${href}`);
  }
}

for (const draft of [...articles,...categories,...collections].filter(x=>!published(x))) {
  for (const url of [`/articles/${draft.slug}/`,`/articles/category/${draft.slug}/`,`/collections/${draft.slug}/`]) if (fs.existsSync(pathFor(url))) fail(`${url}: draft became public`);
}
const sitemapFile = path.join(root,'sitemap.xml');
const robotsFile = path.join(root,'robots.txt');
if (!fs.existsSync(sitemapFile)) fail('sitemap missing');
if (!fs.existsSync(robotsFile)) fail('robots missing');
if (fs.existsSync(sitemapFile)) {
  const xml = fs.readFileSync(sitemapFile,'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
  if (new Set(locs).size !== locs.length) fail('sitemap duplicate loc');
  for (const url of staticUrls) if (!locs.includes(`${site}${url}`)) fail(`sitemap missing ${url}`);
  for (const draft of [...articles,...categories,...collections].filter(x=>!published(x))) if (locs.some(x=>x.includes(`/${draft.slug}/`))) fail(`sitemap includes draft ${draft.slug}`);
}
if (fs.existsSync(robotsFile) && !fs.readFileSync(robotsFile,'utf8').includes(`${site}/sitemap.xml`)) fail('robots sitemap URL missing');
if (!fs.existsSync(path.join(root,'seo.css')) || !fs.existsSync(path.join(root,'seo.js'))) fail('SEO assets missing');

if (failures.length) { console.error(`SEO check failed (${failures.length}):\n${failures.join('\n')}`); process.exitCode=1; }
else console.log(`SEO check passed: ${staticUrls.length} static HTML pages, sitemap and robots present`);
