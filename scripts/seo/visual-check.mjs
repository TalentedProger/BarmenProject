import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';

const port = await new Promise((resolve,reject) => { const server=createServer(); server.on('error',reject); server.listen(0,'127.0.0.1',()=>{const value=server.address().port;server.close(()=>resolve(value));}); });
const base = `http://localhost:${port}`;
const child = spawn(process.execPath,['dist/index.js'],{cwd:process.cwd(),env:{...process.env,DATABASE_URL:'',PORT:String(port),NODE_ENV:'production',SESSION_SECRET:'local-seo-qa-only'},stdio:'ignore'});
let browser;
try {
  let ready=false;
  for (let i=0;i<50;i++) {
    try { const res=await fetch(`${base}/`); if (res.ok) {ready=true;break;} } catch {}
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  if (!ready) throw new Error('Local production server did not start');
  browser=await puppeteer.launch({headless:true});
  const screenshots=path.resolve('client/dist/seo-qa');
  fs.mkdirSync(screenshots,{recursive:true});
  const cases=[
    ['/articles/','journal'],
    ['/articles/kak-podobrat-kokteyl-po-ingredientam/','article'],
    ['/articles/category/create-your-own/','category'],
    ['/collections/new-year/','new-year'],
    ['/catalog','catalog'],
    ['/recipe/1','recipe'],
    ['/generator?mode=nonalcoholic&source=new-year','generator'],
    ['/constructor','constructor'],
  ];
  const failures=[];
  for (const width of [360,390,768,1280]) {
    const page=await browser.newPage();
    await page.setCacheEnabled(false);
    await page.setViewport({width,height:850,deviceScaleFactor:1});
    for (const [url,name] of cases) {
      const response=await page.goto(`${base}${url}`,{waitUntil:'domcontentloaded',timeout:15000});
      await page.waitForSelector('h1',{timeout:8000}).catch(()=>{});
      await new Promise(resolve=>setTimeout(resolve,500));
      const result=await page.evaluate(()=>({h1:document.querySelector('h1')?.textContent?.trim(),overflow:document.documentElement.scrollWidth-window.innerWidth,canonical:document.querySelector('link[rel="canonical"]')?.getAttribute('href')}));
      if (response.status()!==200) failures.push(`${width} ${url}: HTTP ${response.status()}`);
      if (!result.h1) failures.push(`${width} ${url}: no H1`);
      if (result.overflow>3) failures.push(`${width} ${url}: horizontal overflow ${result.overflow}px`);
      if (width===390 && ['article','new-year','recipe','generator'].includes(name)) await page.screenshot({path:path.join(screenshots,`${name}-${width}.png`),fullPage:true});
    }
    await page.close();
  }
  const funnelPage=await browser.newPage();
  await funnelPage.evaluateOnNewDocument(() => {
    window.__seoGoals=[];
    window.ym=(...args)=>window.__seoGoals.push(args);
  });
  await funnelPage.goto(`${base}/articles/kak-podobrat-kokteyl-po-ingredientam/`,{waitUntil:'domcontentloaded'});
  await funnelPage.waitForFunction(() => window.__seoGoals?.some(x=>x[1]==='reachGoal' && x[2]==='article_view'),{timeout:5000}).catch(()=>{});
  const funnel=await funnelPage.evaluate(() => {
    const link=document.querySelector('[data-seo-cta]');
    link?.addEventListener('click',event=>event.preventDefault(),{capture:true});
    link?.click();
    return {events:window.__seoGoals?.map(x=>x[2])||[],attribution:window.sessionStorage.getItem('cocktailo_seo_attribution')};
  });
  if (!funnel.events.includes('article_view') || !funnel.events.includes('article_cta_click') || !funnel.attribution?.includes('article-choose-ingredients')) failures.push('article tracking or attribution failed');
  await funnelPage.goto(`${base}/generator?source=article`,{waitUntil:'domcontentloaded'});
  await funnelPage.waitForFunction(() => window.__seoGoals?.some(x=>x[2]==='generator_open'),{timeout:8000}).catch(()=>{});
  const generatorEvent=await funnelPage.evaluate(() => window.__seoGoals?.find(x=>x[2]==='generator_open'));
  if (!generatorEvent || generatorEvent[3]?.article_id!=='article-choose-ingredients') failures.push('generator attribution failed');
  await funnelPage.close();
  const unknown=await fetch(`${base}/seo-unknown-url-12345`);
  const robots=await fetch(`${base}/robots.txt`);
  const sitemap=await fetch(`${base}/sitemap.xml`);
  if (unknown.status!==404) failures.push(`unknown URL: HTTP ${unknown.status}`);
  if (robots.status!==200) failures.push(`robots: HTTP ${robots.status}`);
  if (sitemap.status!==200) failures.push(`sitemap: HTTP ${sitemap.status}`);
  for (const url of ['/auth','/home','/profile','/favorites','/admin','/user-recipe/fake-id']) {
    const response=await fetch(`${base}${url}`);
    if (!response.headers.get('x-robots-tag')?.includes('noindex')) failures.push(`${url}: noindex header missing`);
  }
  for (const [method,url] of [['POST','/api/ingredients'],['POST','/api/glass-types'],['PUT','/api/recipes/fake-id'],['DELETE','/api/recipes/fake-id'],['POST','/api/admin/force-seed']]) {
    const response=await fetch(`${base}${url}`,{method,headers:{'content-type':'application/json'},body:'{}'});
    if (response.status!==401) failures.push(`${method} ${url}: expected 401, got ${response.status}`);
  }
  const generated=await fetch(`${base}/api/recipes/generate`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'nonalcoholic'})});
  if (generated.status!==200) failures.push(`nonalcoholic generation: HTTP ${generated.status}`);
  else {
    const data=await generated.json();
    if (!Array.isArray(data.ingredients) || data.ingredients.some(x=>Number(x.ingredient.abv)!==0)) failures.push('nonalcoholic generation returned nonzero ABV');
  }
  if (failures.length) {console.error(failures.join('\n'));process.exitCode=1;}
  else console.log(`Visual smoke passed: ${cases.length} routes at 4 widths; article CTA attribution, API security/generation and 404/robots/sitemap checked; screenshots in ${screenshots}`);
} finally { if (browser) await browser.close(); child.kill(); }
