import fs from 'node:fs';
import path from 'node:path';
import { cocktailsDatabase } from '../../client/src/data/cocktails.ts';
import { fullCocktailsData } from '../../client/src/data/cocktails-full.ts';

const root = process.cwd();
const out = path.join(root, 'client', 'dist');
const contentDir = path.join(root, 'content', 'seo');
const site = 'https://cocktailomaker.ru';
const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const published = item => item.status === 'published';
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const escapeXml = escapeHtml;
const jsonScript = data => JSON.stringify(data).replace(/</g, '\\u003c');
const absolute = p => new URL(p, site).toString();
const readJson = name => JSON.parse(fs.readFileSync(path.join(contentDir, name), 'utf8'));
const articles = readJson('articles.json');
const categories = readJson('categories.json');
const collections = readJson('collections.json');
const articleById = new Map(articles.map(x => [x.id, x]));
const categoryBySlug = new Map(categories.map(x => [x.slug, x]));
const collectionById = new Map(collections.map(x => [x.id, x]));
const outputs = [];
const recipeNames = new Map(cocktailsDatabase.map(recipe => [recipe.id,recipe.name]));

function assert(condition, message) { if (!condition) throw new Error(`SEO content: ${message}`); }
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0,10) === value;
}
function validate() {
  const ids = new Set(); const urls = new Set(); const titles = new Set(); const slugs = new Set();
  for (const [type,group] of [['article',articles],['category',categories],['collection',collections]]) for (const item of group) {
    assert(['draft','review','published','archived'].includes(item.status), `invalid status ${item.id || item.slug}`);
    assert(slugRe.test(item.slug), `invalid slug ${item.slug}`);
    assert(!slugs.has(`${type}:${item.slug}`), `duplicate slug ${type}:${item.slug}`); slugs.add(`${type}:${item.slug}`);
    if (item.id) { assert(!ids.has(item.id), `duplicate ID ${item.id}`); ids.add(item.id); }
    if (!published(item)) continue;
    assert(item.title && item.seoTitle && item.seoDescription, `missing SEO fields ${item.slug}`);
    assert(!titles.has(item.seoTitle), `duplicate SEO title ${item.seoTitle}`); titles.add(item.seoTitle);
    assert(validDate(item.updatedAt), `missing updatedAt ${item.slug}`);
    const url = articles.includes(item) ? `/articles/${item.slug}/` : categories.includes(item) ? `/articles/category/${item.slug}/` : `/collections/${item.slug}/`;
    assert(!urls.has(url), `duplicate URL ${url}`); urls.add(url);
  }
  for (const article of articles.filter(published)) {
    assert(article.author && validDate(article.publishedAt), `author/date missing ${article.slug}`);
    assert(article.cover?.src?.startsWith('/') && article.cover?.alt && article.cover?.credit, `cover incomplete ${article.slug}`);
    assert(fs.existsSync(path.join(root,'client','public',article.cover.src.slice(1))), `cover file missing ${article.slug}`);
    assert(Array.isArray(article.sources) && article.sources.length, `sources missing ${article.slug}`);
    assert(Array.isArray(article.sections) && article.sections.length >= 2, `content too short ${article.slug}`);
    assert(categoryBySlug.has(article.category), `category missing ${article.slug}`);
    for (const id of article.relatedArticleIds || []) assert(articleById.get(id)?.status === 'published', `broken related article ${id}`);
    for (const id of article.relatedRecipeIds || []) assert(recipeNames.has(id), `unknown recipe ${id}`);
    for (const id of article.collectionIds || []) assert(collectionById.get(id)?.status === 'published', `broken collection ${id}`);
    assert(article.cta?.href?.startsWith('/'), `CTA missing ${article.slug}`);
  }
  for (const category of categories.filter(published)) assert(articles.filter(x => published(x) && x.category === category.slug).length >= 2, `category needs two articles ${category.slug}`);
  for (const collection of collections.filter(published)) {
    assert(collection.cover?.src && collection.cover.alt && collection.cover.credit, `cover missing ${collection.slug}`);
    assert(fs.existsSync(path.join(root,'client','public',collection.cover.src.replace(/^\//,''))), `cover file missing ${collection.slug}`);
    assert(validDate(collection.publishedAt) && collection.recipeIds?.length, `collection incomplete ${collection.slug}`);
    for (const id of collection.articleIds || []) assert(articleById.get(id)?.status === 'published', `broken collection article ${id}`);
    for (const id of collection.recipeIds || []) assert(recipeNames.has(id), `unknown collection recipe ${id}`);
  }
}

function breadcrumbs(items) {
  const links = [{name:'Главная',url:'/'}, ...items];
  const html = `<nav class="seo-breadcrumbs" aria-label="Хлебные крошки">${links.map((x,i) => i === links.length - 1 ? `<strong aria-current="page">${escapeHtml(x.name)}</strong>` : `<a href="${escapeHtml(x.url)}">${escapeHtml(x.name)}</a><span aria-hidden="true">›</span>`).join('')}</nav>`;
  const schema = {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:links.map((x,i)=>({'@type':'ListItem',position:i+1,name:x.name,item:absolute(x.url)}))};
  return {html,schema};
}
function header() {
  const links = [['/','Главная'],['/articles/','Журнал'],['/collections/','Подборки'],['/catalog','Каталог'],['/generator','Генератор'],['/constructor','Конструктор']];
  const nav = links.map(([href,label])=>`<a href="${href}">${label}</a>`).join('');
  return `<a class="seo-skip" href="#content">К содержанию</a><header class="seo-header"><div class="seo-container seo-header-inner"><a class="seo-brand" href="/"><span class="seo-mark" aria-hidden="true">◈</span>Cocktailo Maker</a><nav class="seo-nav" aria-label="Основная навигация">${nav}</nav><details class="seo-menu"><summary>Меню</summary><nav class="seo-menu-links" aria-label="Мобильная навигация">${nav}</nav></details></div></header>`;
}
function footer() { return `<footer class="seo-footer"><div class="seo-container seo-footer-inner"><span>© Cocktailo Maker</span><nav aria-label="Сведения о сайте"><a href="/about/">О проекте</a><a href="/editorial-policy/">Редакционная политика</a><a href="/articles/">Журнал</a></nav></div></footer>`; }
function cover(data) { return data?.src ? `<figure><img class="seo-cover" src="${escapeHtml(data.src)}" alt="${escapeHtml(data.alt)}" width="1200" height="630" loading="eager"><figcaption class="seo-credit">${escapeHtml(data.credit)}</figcaption></figure>` : ''; }
function cta(data, article) {
  const attrs = article ? ` data-seo-cta="1" data-article-id="${escapeHtml(article.id)}" data-article-slug="${escapeHtml(article.slug)}" data-cluster="${escapeHtml(article.category)}" data-cta-type="${escapeHtml(data.type)}" data-cta-position="${escapeHtml(data.position || 'end')}"` : '';
  return `<aside class="seo-cta"><h2>Перейти к действию</h2><p>Используйте инструменты сайта, чтобы подобрать состав или изменить пропорции.</p><a class="seo-button" href="${escapeHtml(data.href)}"${attrs}>${escapeHtml(data.label)}</a></aside>`;
}
function card(url,title,description,label='Читать') { return `<article class="seo-card"><h3>${escapeHtml(title)}</h3><p>${escapeHtml(description)}</p><a class="seo-link" href="${escapeHtml(url)}">${escapeHtml(label)} →</a></article>`; }
function page({url,title,description,body,type='website',image='/og-image.png',schemas=[],article}) {
  const canonical = absolute(url);
  const meta = `<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${canonical}"><meta property="og:type" content="${type}"><meta property="og:url" content="${canonical}"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:image" content="${absolute(image)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escapeHtml(title)}"><meta name="twitter:description" content="${escapeHtml(description)}"><meta name="twitter:image" content="${absolute(image)}">`;
  const jsonLd = schemas.map(s => `<script type="application/ld+json">${jsonScript(s)}</script>`).join('');
  const articleAttrs = article ? ` data-seo-article-id="${escapeHtml(article.id)}" data-seo-article-slug="${escapeHtml(article.slug)}" data-seo-cluster="${escapeHtml(article.category)}"` : '';
  const metrika = `<script>(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,'script','https://mc.yandex.ru/metrika/tag.js?id=106880970','ym');ym(106880970,'init',{ssr:true,accurateTrackBounce:true,trackLinks:true});</script>`;
  const html = `<!doctype html><html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="/seo.css">${meta}${jsonLd}${metrika}</head><body>${header()}<main id="content" class="seo-container"${articleAttrs}>${body}</main>${footer()}<script defer src="/seo.js"></script></body></html>`;
  const file = path.join(out, url.replace(/^\//,''), 'index.html');
  fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file,html,'utf8');
  outputs.push({url,file,title});
}
function sectionText(section) { return `<section class="seo-section"><h2>${escapeHtml(section.heading)}</h2>${(section.paragraphs||[]).map(p=>`<p>${escapeHtml(p)}</p>`).join('')}${section.items?.length ? `<ol>${section.items.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ol>` : ''}</section>`; }
function articleUrl(item) { return `/articles/${item.slug}/`; }
function articleCard(item) { return card(articleUrl(item),item.title,item.excerpt); }
function itemList(urls) { return {'@context':'https://schema.org','@type':'ItemList',itemListElement:urls.map((url,i)=>({'@type':'ListItem',position:i+1,url:absolute(url)}))}; }

validate();
assert(fs.existsSync(out), 'client/dist missing; run Vite build first');
const liveArticles = articles.filter(published);
const liveCollections = collections.filter(published);

for (const article of liveArticles) {
  const category = categoryBySlug.get(article.category);
  const categoryTrail = published(category) ? [{name:category.title,url:`/articles/category/${category.slug}/`}] : [];
  const crumb = breadcrumbs([{name:'Журнал',url:'/articles/'},...categoryTrail,{name:article.title,url:articleUrl(article)}]);
  const related = (article.relatedArticleIds||[]).map(id=>articleById.get(id));
  const recipes = (article.relatedRecipeIds||[]).map(id=>card(`/recipe/${id}`,recipeNames.get(id),'Открыть состав и приготовление','Открыть рецепт')).join('');
  const sources = `<section class="seo-sources"><h2>Источники и страницы проекта</h2><ul>${article.sources.map(s=>`<li><a href="${escapeHtml(s.url)}">${escapeHtml(s.label)}</a></li>`).join('')}</ul></section>`;
  const body = `${crumb.html}<article class="seo-article"><header class="seo-hero"><span class="seo-eyebrow">${escapeHtml(category.title)}</span><h1>${escapeHtml(article.title)}</h1><p class="seo-lead">${escapeHtml(article.excerpt)}</p><p class="seo-meta">${escapeHtml(article.author)} · ${escapeHtml(article.publishedAt)}</p>${cover(article.cover)}</header>${article.sections.map((section,index)=>sectionText(section)+(index===0?cta({...article.cta,position:'inline'},article):'')).join('')}${sources}${cta({...article.cta,position:'end'},article)}</article>${recipes ? `<section class="seo-section"><h2>Связанные рецепты</h2><div class="seo-grid">${recipes}</div></section>` : ''}${related.length ? `<section class="seo-section"><h2>Читайте также</h2><div class="seo-grid">${related.map(articleCard).join('')}</div></section>` : ''}${(article.collectionIds||[]).map(id=>`<p><a href="/collections/${collectionById.get(id).slug}/">Открыть связанную подборку</a></p>`).join('')}`;
  const schema = {'@context':'https://schema.org','@type':'Article',headline:article.title,description:article.seoDescription,image:absolute(article.cover.src),author:{'@type':'Organization',name:article.author},datePublished:article.publishedAt,dateModified:article.updatedAt,mainEntityOfPage:absolute(articleUrl(article))};
  page({url:articleUrl(article),title:article.seoTitle,description:article.seoDescription,body,type:'article',image:article.cover.src,schemas:[crumb.schema,schema],article});
}

for (const category of categories.filter(published)) {
  const list = liveArticles.filter(x=>x.category===category.slug);
  const url = `/articles/category/${category.slug}/`;
  const crumb = breadcrumbs([{name:'Журнал',url:'/articles/'},{name:category.title,url}]);
  page({url,title:category.seoTitle,description:category.seoDescription,body:`${crumb.html}<header class="seo-hero"><h1>${escapeHtml(category.title)}</h1><p class="seo-lead">${escapeHtml(category.intro)}</p></header><div class="seo-grid">${list.map(articleCard).join('')}</div>`,schemas:[crumb.schema,itemList(list.map(articleUrl))]});
}

const journalCrumb = breadcrumbs([{name:'Журнал',url:'/articles/'}]);
page({url:'/articles/',title:'Журнал о коктейлях и напитках | Cocktailo Maker',description:'Полезные материалы о выборе ингредиентов, пропорциях и создании коктейлей с инструментами Cocktailo Maker.',body:`${journalCrumb.html}<header class="seo-hero"><h1>Журнал о коктейлях и напитках</h1><p class="seo-lead">Инструкции по использованию ингредиентов, генератора и конструктора. Материалы обновляются после проверки.</p></header><aside class="seo-banner"><h2>Новый год 2027</h2><p>Подборка существующих рецептов и способ создать свой вариант для праздничного стола.</p><a href="/collections/new-year/">Открыть подборку →</a></aside><section class="seo-section"><h2>Рубрики</h2><div class="seo-grid">${categories.filter(published).map(c=>card(`/articles/category/${c.slug}/`,c.title,c.intro,'Перейти в рубрику')).join('')}</div></section><section class="seo-section"><h2>Материалы</h2><div class="seo-grid">${liveArticles.map(articleCard).join('')}</div></section><p><a href="/catalog">Каталог рецептов</a> · <a href="/generator">Подобрать свой вариант</a></p>`,schemas:[journalCrumb.schema,itemList(liveArticles.map(articleUrl))]});

for (const collection of liveCollections) {
  const url = `/collections/${collection.slug}/`;
  const crumb = breadcrumbs([{name:'Подборки',url:'/collections/'},{name:collection.title,url}]);
  const recipes = collection.recipeIds.map(id=>card(`/recipe/${id}`,recipeNames.get(id),'Состав и инструкция из каталога','Открыть рецепт')).join('');
  const list = collection.articleIds.map(id=>articleById.get(id));
  page({url,title:collection.seoTitle,description:collection.seoDescription,image:collection.cover.src,body:`${crumb.html}<header class="seo-hero"><span class="seo-eyebrow">Сезонная подборка</span><h1>${escapeHtml(collection.title)}</h1><p class="seo-lead">${escapeHtml(collection.intro)}</p>${cover(collection.cover)}</header><section class="seo-section"><h2>Готовые рецепты</h2><p class="seo-note">Рецепты приведены по данным существующего каталога. Перед приготовлением проверьте состав в карточке.</p><div class="seo-grid">${recipes}</div></section><section class="seo-section"><h2>Без алкоголя</h2><p>В генераторе есть отдельный безалкогольный режим. Проверьте состав результата и маркировку каждого продукта.</p><a href="/generator?mode=nonalcoholic&source=new-year">Подобрать напиток без алкоголя →</a></section><section class="seo-section"><h2>Планирование</h2><div class="seo-grid">${list.map(articleCard).join('')}</div></section>${cta(collection.cta)}`,schemas:[crumb.schema,itemList([...collection.recipeIds.map(id=>`/recipe/${id}`),...list.map(articleUrl)])]});
}
const collectionsCrumb = breadcrumbs([{name:'Подборки',url:'/collections/'}]);
page({url:'/collections/',title:'Подборки коктейлей | Cocktailo Maker',description:'Тематические подборки существующих рецептов и инструкции по созданию собственного напитка.',body:`${collectionsCrumb.html}<header class="seo-hero"><h1>Подборки коктейлей</h1><p class="seo-lead">Подборки для конкретного повода с переходом к полноценным карточкам рецептов.</p></header><div class="seo-grid">${liveCollections.map(c=>card(`/collections/${c.slug}/`,c.title,c.intro,'Открыть подборку')).join('')}</div>`,schemas:[collectionsCrumb.schema,itemList(liveCollections.map(c=>`/collections/${c.slug}/`))]});

const aboutCrumb = breadcrumbs([{name:'О проекте',url:'/about/'}]);
page({url:'/about/',title:'О проекте | Cocktailo Maker',description:'Cocktailo Maker — каталог рецептов, генератор и конструктор коктейлей. Узнайте, как устроены инструменты сайта.',body:`${aboutCrumb.html}<article class="seo-article"><header class="seo-hero"><h1>О проекте Cocktailo Maker</h1><p class="seo-lead">Cocktailo Maker помогает изучать рецепты и составлять собственные варианты напитков.</p></header><section class="seo-section"><h2>Что доступно на сайте</h2><p>В <a href="/catalog">каталоге</a> размещены готовые рецепты. <a href="/generator">Генератор</a> подбирает вариант по режиму и фильтрам. В <a href="/constructor">конструкторе</a> можно вручную менять ингредиенты и количества.</p><p>Расчёты крепости, стоимости и вкусового профиля приблизительны и зависят от данных об ингредиентах.</p></section><section class="seo-section"><h2>Как мы описываем материалы</h2><p>Для статей действуют правила, изложенные в <a href="/editorial-policy/">редакционной политике</a>. Материалы, требующие проверки, не появляются в публичном журнале.</p></section></article>`,schemas:[aboutCrumb.schema]});

const policyCrumb = breadcrumbs([{name:'Редакционная политика',url:'/editorial-policy/'}]);
page({url:'/editorial-policy/',title:'Редакционная политика | Cocktailo Maker',description:'Принципы подготовки материалов Cocktailo Maker: источники, даты, редакционная проверка и применение автоматизации.',body:`${policyCrumb.html}<article class="seo-article"><header class="seo-hero"><h1>Редакционная политика</h1><p class="seo-lead">Публичные материалы должны быть полезны посетителю и соответствовать фактическим возможностям сайта.</p></header><section class="seo-section"><h2>Источники и проверка</h2><p>Для инструкций по работе с сайтом источником служат реализованные функции Cocktailo Maker. Сведения о классических рецептах и напитках требуют проверки по достоверным источникам до публикации. Непроверенные материалы остаются в редакционном статусе и не включаются в sitemap.</p></section><section class="seo-section"><h2>Исправления и даты</h2><p>Статьи имеют дату первой редакционной публикации и дату существенного обновления. При обнаружении ошибки материал исправляется, а существенное обновление отражается в его данных.</p></section><section class="seo-section"><h2>Автоматизация</h2><p>Автоматические инструменты могут помогать с подготовкой структуры и технической проверкой. Факты, источники и актуальность текста проверяются перед публикацией. Изображения не выдаются за фотографию реального приготовления, если это не подтверждено.</p></section></article>`,schemas:[policyCrumb.schema]});

// Keep the current React experience on existing routes. The server sends useful
// semantic content first; createRoot replaces this snapshot when JS starts.
const templateBackup = path.join(out,'.seo-vite-template.html');
if (!fs.existsSync(templateBackup)) fs.copyFileSync(path.join(out,'index.html'),templateBackup);
const appTemplate = fs.readFileSync(templateBackup,'utf8');
function staticSpaPage({url,title,description,content,image='/og-image.png',schema}) {
  const canonical = absolute(url);
  let html = appTemplate
    .replace(/<title>[\s\S]*?<\/title>/,`<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="title"[^>]*>/,`<meta name="title" content="${escapeHtml(title)}">`)
    .replace(/<meta name="description"[^>]*>/,`<meta name="description" content="${escapeHtml(description)}">`)
    .replace(/<link rel="canonical"[^>]*>/,`<link rel="canonical" href="${canonical}">`)
    .replace(/<meta property="og:url"[^>]*>/,`<meta property="og:url" content="${canonical}">`)
    .replace(/<meta property="og:title"[^>]*>/,`<meta property="og:title" content="${escapeHtml(title)}">`)
    .replace(/<meta property="og:description"[^>]*>/,`<meta property="og:description" content="${escapeHtml(description)}">`)
    .replace(/<meta property="og:image"[^>]*>/,`<meta property="og:image" content="${absolute(image)}">`)
    .replace(/<meta name="twitter:url"[^>]*>/,`<meta name="twitter:url" content="${canonical}">`)
    .replace(/<meta name="twitter:title"[^>]*>/,`<meta name="twitter:title" content="${escapeHtml(title)}">`)
    .replace(/<meta name="twitter:description"[^>]*>/,`<meta name="twitter:description" content="${escapeHtml(description)}">`)
    .replace(/<meta name="twitter:image"[^>]*>/,`<meta name="twitter:image" content="${absolute(image)}">`)
    .replace(/<noscript>\s*<div style="padding: 20px;[\s\S]*?<\/noscript>/,'')
    .replace(/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g,'');
  const loaderStart = html.indexOf('<div id="initial-loader"');
  const rootStart = html.indexOf('<div id="root"></div>');
  assert(loaderStart !== -1 && rootStart > loaderStart,'Vite HTML structure changed');
  html = html.slice(0,loaderStart) + html.slice(rootStart);
  html = html.replace('<div id="root"></div>',`<div id="root"><main id="content" class="seo-container">${content}</main></div>`);
  const schemaId = schema ? (url === '/' ? 'website-structured-data' : `recipe-structured-data-${url.split('/').filter(Boolean).at(-1)}`) : '';
  html = html.replace('</head>',`<link rel="stylesheet" href="/seo.css">${schema?`<script id="${schemaId}" type="application/ld+json">${jsonScript(schema)}</script>`:''}</head>`);
  const file = url === '/' ? path.join(out,'index.html') : path.join(out,url.replace(/^\//,''),'index.html');
  fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file,html,'utf8');
  outputs.push({url,file,title});
}
staticSpaPage({url:'/',title:'Cocktailo Maker — рецепты и конструктор коктейлей',description:'Каталог рецептов, генератор по ингредиентам и конструктор коктейлей Cocktailo Maker.',content:`<header class="seo-hero"><h1>Создай свой идеальный коктейль за пару минут</h1><p class="seo-lead">Изучайте готовые рецепты, подбирайте состав по ингредиентам и меняйте пропорции в конструкторе.</p></header><div class="seo-grid">${card('/catalog','Каталог рецептов','Готовые составы и инструкции','Открыть каталог')}${card('/generator','Генератор','Подбор по доступным продуктам и фильтрам','Подобрать рецепт')}${card('/constructor','Конструктор','Настройка ингредиентов и пропорций','Собрать напиток')}</div><section class="seo-section"><h2>Читайте и выбирайте</h2><p><a href="/articles/">Журнал о коктейлях и напитках</a> · <a href="/collections/new-year/">Идеи к Новому году 2027</a></p></section>`,schema:{'@context':'https://schema.org','@type':'WebSite',name:'Cocktailo Maker',url:absolute('/')}});
staticSpaPage({url:'/catalog',title:'Каталог рецептов коктейлей | Cocktailo Maker',description:'Готовые рецепты коктейлей с составом и инструкциями. Поиск и фильтры доступны в каталоге Cocktailo Maker.',content:`<header class="seo-hero"><h1>Каталог рецептов коктейлей</h1><p class="seo-lead">Выберите рецепт и откройте его состав и способ приготовления.</p></header><div class="seo-grid">${cocktailsDatabase.map(r=>card(`/recipe/${r.id}`,r.name,r.description,'Открыть рецепт')).join('')}</div><p><a href="/articles/">Инструкции в журнале</a></p>`});
staticSpaPage({url:'/generator',title:'Генератор коктейлей по ингредиентам | Cocktailo Maker',description:'Подберите вариант рецепта по режиму, ингредиентам и вкусовым фильтрам.',content:`<header class="seo-hero"><h1>Генератор коктейлей</h1><p class="seo-lead">Выберите режим и продукты, которые хотите использовать. После генерации проверьте состав, количество ингредиентов и примерные показатели.</p></header><p><a href="/articles/kak-podobrat-kokteyl-po-ingredientam/">Как подобрать рецепт по продуктам</a></p>`});
staticSpaPage({url:'/constructor',title:'Конструктор коктейлей | Cocktailo Maker',description:'Соберите собственный рецепт: выберите бокал, добавьте ингредиенты и настройте количества.',content:`<header class="seo-hero"><h1>Конструктор коктейлей</h1><p class="seo-lead">Выберите бокал, добавьте ингредиенты и настройте пропорции. Система покажет примерный объём, крепость и стоимость.</p></header><p><a href="/articles/kak-nastroit-proporcii-kokteylya/">Как настроить пропорции</a></p>`});
for (const recipe of Object.values(fullCocktailsData)) {
  assert(recipeNames.has(recipe.id),`unknown full recipe ${recipe.id}`);
  const url = `/recipe/${recipe.id}`;
  const ingredients = recipe.ingredients.map(x=>`<li>${escapeHtml(x.amount)} ${escapeHtml(x.name)}</li>`).join('');
  const steps = recipe.steps.map(x=>`<li>${escapeHtml(x.text)}</li>`).join('');
  const content = `<nav class="seo-breadcrumbs" aria-label="Хлебные крошки"><a href="/">Главная</a><span aria-hidden="true">›</span><a href="/catalog">Каталог</a><span aria-hidden="true">›</span><strong aria-current="page">${escapeHtml(recipe.name)}</strong></nav><article class="seo-article"><header class="seo-hero"><h1>${escapeHtml(recipe.name)} — рецепт коктейля</h1><p class="seo-lead">${escapeHtml(recipe.description)}</p><figure><img class="seo-cover" src="${escapeHtml(recipe.image)}" alt="Иллюстрация коктейля ${escapeHtml(recipe.name)}" width="800" height="800" loading="eager"><figcaption class="seo-credit">Иллюстрация из каталога Cocktailo Maker</figcaption></figure></header><section class="seo-section"><h2>Ингредиенты</h2><ul>${ingredients}</ul></section><section class="seo-section"><h2>Приготовление</h2><ol>${steps}</ol></section><p><a href="/catalog">Вернуться в каталог</a> · <a href="/articles/">Читать инструкции</a></p></article>`;
  const schema = {'@context':'https://schema.org','@type':'Recipe',name:recipe.name,description:recipe.description,image:[absolute(recipe.image)],recipeIngredient:recipe.ingredients.map(x=>`${x.amount} ${x.name}`),recipeInstructions:recipe.steps.map(x=>({'@type':'HowToStep',text:x.text}))};
  staticSpaPage({url,title:`${recipe.name} — рецепт коктейля | Cocktailo Maker`,description:recipe.description,content,image:recipe.image,schema});
}

// Existing public paths are retained. No artificial lastmod for unchanged pages.
const legacy = ['/','/constructor','/generator','/catalog','/courses','/course/mixology-basics','/course/mixology-basics/module/1'];
const lastmodByUrl = new Map();
for (const x of liveArticles) lastmodByUrl.set(articleUrl(x),x.updatedAt);
for (const x of categories.filter(published)) lastmodByUrl.set(`/articles/category/${x.slug}/`,x.updatedAt);
for (const x of liveCollections) lastmodByUrl.set(`/collections/${x.slug}/`,x.updatedAt);
const allUrls = [...new Set([...legacy,...outputs.map(x=>x.url)])];
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${allUrls.map(url=>`  <url><loc>${escapeXml(absolute(url))}</loc>${lastmodByUrl.has(url)?`<lastmod>${lastmodByUrl.get(url)}</lastmod>`:''}</url>`).join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.join(out,'sitemap.xml'),xml,'utf8');
fs.writeFileSync(path.join(root,'client','public','sitemap.xml'),xml,'utf8');
fs.copyFileSync(path.join(root,'client','public','robots.txt'),path.join(out,'robots.txt'));
console.log(`SEO: generated ${outputs.length} HTML pages and sitemap with ${allUrls.length} URLs`);
