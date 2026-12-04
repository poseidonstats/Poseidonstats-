import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const dossier = readFileSync(new URL('../assets/member-dossier.js', import.meta.url), 'utf8');
const renderer = dossier.slice(dossier.indexOf('  const saturdayCopy'), dossier.indexOf('  // Optional web-only'));
const day = '2026-12-05';
const asTime = hour => day + 'T' + hour + ':00Z';

class Element {
  childNodes = [];
  dataset = {};
  isConnected = true;
  constructor(tag, value='') { this.tag = tag; this.value = value; }
  append(...nodes) { this.childNodes.push(...nodes); }
  replaceChildren(...nodes) { this.childNodes = nodes; }
  querySelector() { return null; }
  addEventListener() {}
  get textContent() {return this.value + this.childNodes.map(n => n.textContent).join(' ');}
  set textContent(value) {this.value = value; this.childNodes = [];}
}
async function render({role='pro',rev={},picked={},envelope={},limited=false,originalTime,source=true}={}) {
  const calls = [];
  const league = {k:2,n:3};
  const pick = {key:'market',rol:'Principal',piata:'Piață de test',p:0,context:{competitie:league},...picked};
  const item = {match:{fixture_id:11,match_date:asTime('19:00')},provenance:{prediction_id:'id11',inputs:{
    picks:[pick],selection_mode:'contextual',cifre:{competitie:{market:league}},
  }},site_published_at_utc:originalTime};
  const revision = limited ? {status:'limited',reason_codes:['no_context']} : {
    status:'complete',verdict:'Piață de test',model_probability_pct:0,league:null,
    kickoff:asTime('19:00'),reviewed_at:asTime('08:00'),prepared_at:asTime('08:10'),
    context:'Context sintetic',watch:'Observație sintetică',risk:'Risc sintetic',
    sources:source?[{url:'https://example.org/report',title:'Sursă de test',date:'2026-12-04'}]:[],
  };
  const payload = {day,published_at:asTime('09:00'),revisions:{11:{schema:1,prediction_id:'id11',market:'market',...revision,...rev}},...envelope};
  const target = new Element('article');
  target.append(new Element('p','Original sintetic'));
  const scope = {
    Date:class extends Date {static now(){return Date.parse(asTime('12:00'));}}, AbortSignal, Intl,
    tier:()=>role, text:(tag,value)=>new Element(tag,value),
    document:{createTextNode:value=>new Element('span',value)},
    root:{proAnalysisText:()=>({text:'Original sintetic'}),PoseidonMembers:{getProtected:async path=>{
      calls.push(path);return {ok:true,json:async()=>payload};
    }}},
  };
  const display = runInNewContext(renderer+'\nsaturdayTactical',scope);
  await display(target,item,'ro',()=>true);
  const marker = target.childNodes.find(node=>node.dataset.fixtureId==='11');
  return {state:marker?.dataset.tacticalState,content:target.textContent,calls};
}

test('complete report uses the original exact 0%, accepts absent original timestamp and marks missing baseline',async()=>{
  const result = await render();
  assert.equal(result.state,'complete');
  assert.match(result.content,/0\s?%/);
  assert.match(result.content,/Reper indisponibil/);
  assert.match(result.content,/Original sintetic/);
  assert.match(result.content,/Verificarea rezultatului/);
  assert.deepEqual(result.calls,['/api/analize/2026-12-05?fisa=b']);
});
test('incomplete evidence, future timestamps or mismatched identities keep the original and the limited marker',async()=>{
  for (const options of [{source:false},{rev:{market:'other'}},{rev:{prediction_id:'other'}},
    {rev:{model_probability_pct:47}},{envelope:{published_at:asTime('14:00')}},
    {envelope:{published_at:asTime('19:00')}},{originalTime:asTime('10:00')},
    {envelope:{revisions:{}}},{limited:true},{picked:{p:null}}]) {
    const result = await render(options);
    assert.equal(result.state,'limited',JSON.stringify(options));
    assert.match(result.content,/Original sintetic/);
    if (options.picked) assert.match(result.content,/nu are o estimare arhivată/i);
  }
});
test('guest and Basic skip both the tactical renderer and the protected fetch',async()=>{
  for (const role of ['','basic']) {
    const result=await render({role});
    assert.equal(result.state,undefined);
    assert.equal(result.content,'Original sintetic');
    assert.deepEqual(result.calls,[]);
  }
});
