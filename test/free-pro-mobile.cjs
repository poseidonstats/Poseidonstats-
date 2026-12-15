// Run with the existing Playwright runtime. All external traffic is blocked.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
// Pin real editions so tomorrow's publishing job cannot change the test clock.
const edition = ref => require('node:child_process').execFileSync('git',['show', ref+':data/home-edition.json'],{cwd:root,maxBuffer:5000000});
const boards = {today:edition('65d83432'), archive:edition('5605609c')};
const samples = require('../data/public-pro-samples.json').samples;
const sample = samples.find(s=>s.fixture_id===1550231);
async function check(browser,lang,width,mode) {
  const page=await browser.newPage({viewport:{width,height:width===320?640:844},isMobile:true,hasTouch:true,serviceWorkers:'block',timezoneId:'Europe/Bucharest'});
  page.setDefaultTimeout(4500);
  const errors=[], events=[];
  await page.exposeFunction('captureMetric',d=>events.push(d));
  page.on('pageerror', e=>errors.push(e.message));
  await page.clock.install({time:new Date(mode==='today'?'2026-12-14T10:00:00Z':'2026-12-15T10:00:00Z')});
  await page.context().route('**/*',route=>{
    const url=new URL(route.request().url());
    const file=path.resolve(root,'.'+url.pathname);
    if(url.hostname==='gc.zgo.at' && url.pathname==='/count.js')return route.fulfill({
      contentType:'application/javascript',body:`window.goatcounter=Object.assign(window.goatcounter||{},{
        get_data:args=>({p:args.path,q:location.search}),count(args){window.captureMetric(this.get_data(args));}
      });`});
    if(url.hostname!=='board.invalid'||!file.startsWith(root+path.sep))return route.abort();
    if(url.pathname==='/data/home-edition.json')return route.fulfill({body:boards[mode]||boards.archive,contentType:'application/json'});
    if(url.pathname==='/data/pro-windows.json'){
      const rows=[7,30].map(days=>({days,covered:days,start:days===7?'2026-12-08':'2026-11-15',end:'2026-12-14',n:10,hits:6,misses:4,rate:0.6,lower:0.31}));
      if (!process.env.SHOTS || !process.env.REAL_WINDOWS) return route.fulfill({json:rows});
    }
    if(url.pathname==='/data/public-pro-samples.json'){
      if(mode==='missing')return route.abort();
      return route.fulfill({json:{samples:[sample,{...sample,fixture_id:999,day:'2026-12-16',match_date:'2026-12-16T18:00:00Z'}]}});
    }
    return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.abort();
  });
  await page.goto('https://board.invalid/index.html?utm_source=reddit&utm_campaign=pro-example&lang='+lang);
  const card=page.locator('#free-pro-example');
  await page.locator('.fixture-toggle').first().waitFor();
  if(mode==='missing') {assert(!await card.isVisible());await page.close();return;}
  await card.waitFor();
  assert.match(await card.innerText(),/Juventus.*Monza/);
  if(lang==='en') assert.match(await card.innerText(),mode==='today'?/Today/:/Archive/i);
  const link=card.locator('a');
  const box=await link.boundingBox();
  assert(box.y+box.height<=page.viewportSize().height,JSON.stringify(box));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  if(process.env.SHOTS && mode==='archive')await page.screenshot({path:process.env.SHOTS+'/'+lang+'-home.png'});
  if(mode==='archive'){
    const guide=page.locator('[data-pro-guide]');
    await guide.locator('caption').waitFor();
    await guide.locator('summary').click();
    assert.equal(await guide.locator('details tr').count(),6);
    await guide.evaluate(e=>e.scrollIntoView({block:'center'}));
    assert.equal(await guide.locator('th').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(27, 51, 72)');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+lang+'-guide.png'});
  }
  await page.locator('#team-query').fill('zzzzz');
  assert(!await card.isVisible());
  await page.locator('#team-query').fill('');
  await link.click();
  await page.locator('article .sample-detail[open]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('utm_source'),'reddit');
  assert(new URL(page.url()).pathname.endsWith('/1550231/'+lang+'.html'));
  assert.equal(await page.locator('.report-downloads img').count(),2);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  await page.waitForFunction(()=>window.goatcounter && window.goatcounter.count);
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
  const cta=page.locator('footer .cta');
  assert.equal(await cta.getAttribute('href'),'../../../meciuri.html?lang='+lang+'#abonament-pro');
  await cta.scrollIntoViewIfNeeded();
  if(process.env.SHOTS && mode==='archive')await page.screenshot({path:process.env.SHOTS+'/'+lang+'-article.png'});
  await cta.click();
  await page.locator('#abonament-pro').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('utm_source'),'reddit');
  assert.equal(await page.locator('#abonament-pro a[data-conversion-tier="pro"]').first().getAttribute('href'),'https://www.patreon.com/checkout/PoseidonPredictions?rid=28975836');
  if(mode==='archive'){
    await page.locator('#abonament-pro code:visible').waitFor();
    assert.equal(await page.locator('#abonament-pro code:visible').innerText(),'PRODEC85');
    assert.match(await page.locator('#abonament-pro').innerText(),/2027/);
    assert.equal(await page.locator('#abonament-basic code').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+lang+'-plans.png'});
  }
  if (mode==='archive'){
    await page.locator('#abonament-pro a[data-conversion-tier="pro"]').first().click({timeout:3000});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r(true))));
    for (const name of ['funnel/sample/dashboard','funnel/view/report/sample','funnel/plan-intent/sample/pro','funnel/plan-outbound/planstrip/pro']){
      const found=events.filter(e=>e.p===name);
      assert.equal(found.length,1,JSON.stringify(events));
      assert.equal(found[0].q,'?utm_source=reddit&utm_campaign=pro-example');
    }
  }
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for(const lang of ['ro','en','es','it','fr','id']){
      await check(browser,lang,lang==='ro'?320:390,'archive');
      console.log(lang,'archive OK');
    }
    for(const mode of ['today','missing']){await check(browser,'en',390,mode);console.log(mode,'OK');}
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
