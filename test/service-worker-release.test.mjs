import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';

test('the installed release checks every manifest digest and both production entry points', async () => {
  const script=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  const scope={URL,crypto:webcrypto,self:{registration:{scope:'https://test.invalid/'},addEventListener(){}}};
  const {manifest,previous,cache,previousCache,check}=runInNewContext(script+
    '\n;({manifest:RELEASE_ASSET_SHA256,previous:PREVIOUS_ASSET_SHA256,cache:CACHE,previousCache:PREVIOUS_CACHE,check:matchesRelease})',scope);
  assert.notEqual(cache,previousCache);
  assert.notEqual(manifest['assets/app.js'],previous['assets/app.js']);
  for (const required of ['app.js','citire.js','members.js','i18n-lite.js','home-ticket-search.js','pages-modern.css',
    'archive-pages.js','pro-membership-promo.css','pro-membership-promo.js','app-offer.css']) {
    assert(Object.hasOwn(manifest,'assets/'+required),required);
  }
  for(const path of Object.keys(manifest)){
    const bytes=readFileSync(new URL('../'+path,import.meta.url));
    assert.equal(await check(path,new Response(bytes)),true,path);
    assert.equal(await check(path,new Response(Buffer.concat([bytes,Buffer.from(' ')]))),false,path);
  }
  for(const path of ['index.html','meciuri.html']){
    const html=readFileSync(new URL('../'+path,import.meta.url),'utf8');
    assert.equal(await check(path,new Response(html)),true,path);
    assert.equal(await check(path,new Response(html.replace('assets/pro-membership-promo.js?release=','assets/pro-membership-promo.js?v='))),false,path);
  }
});

test('the active worker fetches future asset versions by their exact URL and keeps old editorial URLs available offline', async () => {
  const script=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  const handlers=new Map(),entries=new Map(),requested=[];
  const base='https://test.invalid/';
  const key=request=>typeof request==='string'?request:request.url;
  const cache={match:async request=>entries.get(key(request))?.clone(),
    put:async(request,response)=>entries.set(key(request),response.clone())};
  let offline=false;
  const context={URL,Response,crypto:webcrypto,self:{registration:{scope:base},addEventListener:(name,fn)=>handlers.set(name,fn)},
    caches:{open:async()=>cache},fetch:async request=>{
      requested.push(key(request));
      if(offline) throw Error('offline');
      return new Response('network bytes for '+key(request));
    }};
  const release=runInNewContext(script+'\n;RELEASE',context);
  const currentDay = release.slice(0, 8);
  const nextDay = String(Number(currentDay) + 1); // Only used as a synthetic asset version.
  entries.set(base+'assets/app.js?release='+release,new Response('installed bytes'));
  entries.set(base+'assets/app.js',new Response('installed bytes'));
  async function get(query){
    const request=new Request(base+'assets/app.js?'+query);
    const tasks=[];let result;
    handlers.get('fetch')({request,waitUntil:task=>tasks.push(task),respondWith:value=>{result=value;}});
    const response=await result;
    await Promise.all(tasks);
    return {status:response.status,body:await response.text()};
  }
  for(const query of ['v=20261119-functions','release=20261120-seo-language','v=20261202']){
    assert.deepEqual(await get(query),{status:200,body:'installed bytes'});
  }
  assert.equal(requested.length,0);
  for(const query of [`release=${currentDay}-next`,`v=${nextDay}-later`,'v=unknown']){
    assert.deepEqual(await get(query),{status:200,body:'network bytes for '+base+'assets/app.js?'+query});
    assert.equal(requested.at(-1),base+'assets/app.js?'+query);
  }
  offline=true;
  assert.equal((await get(`v=${nextDay}-absent`)).status,503);
  assert.equal((await get(`release=${currentDay}-absent`)).status,503);
  assert.match((await get(`release=${currentDay}-next`)).body,/network bytes/);
  assert.equal((await get('v=20261119-functions')).body,'installed bytes');
});
