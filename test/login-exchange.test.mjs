import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../membru-v2.html',import.meta.url),'utf8').match(/<script>([\s\S]+?)<\/script>/)[1];
for(const result of ['ok','refused','expired','legacy']){
 test('member landing / '+result,async()=>{
  const writes=[], status={}, key='poseidon_members_token';
  const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
  const localStorage=storage(),sessionStorage=storage(),legacy=result==='legacy';
  const location={pathname:'/membru-v2.html',hash:legacy?'':'#exchange=abc',search:legacy?'?members_token=unsafe':'',replace:u=>writes.push(u)};
  await runInNewContext(src,{location,localStorage,sessionStorage,URLSearchParams,AbortSignal,navigator:{language:'en'},window:{},
   history:{replaceState:(_,__,path)=>writes.push(path)},document:{documentElement:{},querySelector:()=>status},
   fetch:async(url,o)=>{writes.push([url,o.method,o.body].join(' '));return {ok:result!=='expired',json:async()=>result==='refused'?{tier:'none'}:{token:'signed.session'}}}});
  assert.equal(writes[0],'/membru-v2.html');
  assert.equal(localStorage.getItem(key),null);
  assert.equal(sessionStorage.getItem(key),result==='ok'?'signed.session':null);
  if(!legacy)assert.match(writes[1],/login\/exchange POST {"ticket":"abc"}/);
  if(result==='refused')assert.equal(writes[2],'/?members=none');
  if(result==='expired')assert.match(status.textContent,/again/);
 });
}
