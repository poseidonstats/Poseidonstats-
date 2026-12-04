import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const dossier = readFileSync(new URL('../assets/member-dossier.js', import.meta.url), 'utf8');
const source = dossier.slice(dossier.indexOf('  async function tacticalRevision('), dossier.indexOf('  async function showEditorial('));
const day = '2026-12-04';
const match = {match:{fixture_id:10},provenance:{inputs:{picks:[{rol:'Principal'}]}}};

async function run({tier,edition=day,query='',preview=false,error=false}) {
  const calls = [];
  const scope = {
    URLSearchParams, AbortSignal, location:{search:query}, tier:()=>tier,
    root:{PoseidonMembers:{getProtected:async path=>{
      calls.push(path);
      if (error) throw Error('Unavailable');
      return {ok:true,json:async()=>({day,published_at:'2026-12-04T11:35:00Z',revisions:{},preview})};
    }}},
  };
  const display = runInNewContext(source+'\ntacticalRevision',scope);
  const target = {isConnected:true,childNodes:['original']};
  await display(target,match,edition,'ro',()=>true);
  assert.deepEqual(target.childNodes,['original']);
  return calls;
}

test('tactical supplement is never requested by guests, Basic or for another edition',async()=>{
  for(const tier of ['','basic']) assert.deepEqual(await run({tier}),[]);
  assert.deepEqual(await run({tier:'pro',edition:'2026-12-05'}),[]);
});

test('missing match, service error and private preview all preserve the published original',async()=>{
  const publicPath='/api/analize/2026-12-04?fisa=b';
  assert.deepEqual(await run({tier:'pro'}),[publicPath]);
  assert.deepEqual(await run({tier:'pro',error:true}),[publicPath]);
  assert.deepEqual(await run({tier:'pro',query:'?previzualizare=fisa-b-0412',preview:true}),[publicPath+'&preview=1']);
  assert.deepEqual(await run({tier:'pro',query:'?previzualizare=other'}),[publicPath]);
});
