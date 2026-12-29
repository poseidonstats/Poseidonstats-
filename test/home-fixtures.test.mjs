import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {editionRows,editionSummary,section,selections}=createRequire(import.meta.url)('../assets/home-fixtures.js');
const time=h=>'2026-12-04T'+h+':00:00Z';
const make=(id,h,attrs={})=>({fixture_id:id,home_team:'Köln',away_team:'City',match_date:time(h),country:'A',league:'League',...attrs});
test('schedule includes absent predictions, preserves the five flags, and never reuses a moved kickoff',()=>{
  const base=make(1,'09',{free:true,prob_home:.6,prob_draw:.2,prob_away:.2});
  const feed={generated_at:time('05'),matches:[base,make(2,'12',{locked:true})],
    schedule:[make(1,'09'),make(2,'13'),make(3,'14'),make(4,'15',{match_date:'2026-12-05T00:00:00Z'})]};
  const rows=editionRows(feed);
  assert.deepEqual(rows.map(r=>[r.fixture_id,r.free,!!r.forecast]),[[1,true,true],[2,false,false],[3,false,false]]);
  assert.equal(rows[0].forecast,base);
  assert.deepEqual(editionRows({...feed,schedule:undefined}).map(r=>r.fixture_id),[1,2]);
});
test('edition counts all scheduled games once, and only visible 1X2 triples, independently of dossiers and filters',()=>{
  const odds={prob_home:0,prob_draw:.4,prob_away:.6};
  const rows=editionRows({generated_at:time('05'),matches:[
    make(1,'09',{...odds,free:true}),make(2,'11',{...odds,locked:true}),
    make(3,'12',{...odds,prob_draw:null}),make(4,'13',{...odds,prob_home:1.2}),
    make(5,'14',odds),make(7,'22',odds)
  ],schedule:[make(1,'09'),make(1,'09'),make(5,'15'),make(6,'17')]});
  // 22:00 UTC belongs to the next day in Bucharest. Fixture 5 moved, 6 has no forecast.
  const before=editionSummary(rows,'ro');
  assert.deepEqual(before,{scheduled:[6,'meciuri în program'],predictions:[2,'cu predicții 1X2 gratuite'],dossiers:'1 dosar gratuit'});
  assert.equal(selections(rows,'city',true,Date.parse(time('08'))).next.size,1);
  assert.deepEqual(editionSummary(rows,'ro'),before);
});

test('edition copy covers empty, singular and plural editions in all supported languages',()=>{
  const row={free:true,forecast:{prob_home:.5,prob_draw:.25,prob_away:.25}};
  assert.deepEqual(editionSummary([],'ro'),{scheduled:[0,'meciuri în program'],predictions:[0,'cu predicții 1X2 gratuite'],dossiers:'0 dosare gratuite'});
  assert.equal(editionSummary([row],'ro').scheduled.join(' '),'1 meci în program');
  assert.equal(editionSummary(Array(20).fill(row),'ro').scheduled.join(' '),'20 de meciuri în program');
  for(const [language,term] of Object.entries({ro:'predicții',en:'predictions',es:'pronósticos',it:'pronostici',fr:'pronostics',id:'prediksi'})) {
    for(const n of [1,3]) {
      const result=editionSummary(Array(n).fill(row),language);
      assert.equal(result.scheduled[0],n);
      assert.equal(result.predictions[0],n);
      assert.ok(result.predictions[1].includes(term) && result.predictions[1].includes('1X2'));
      assert.ok(result.dossiers.startsWith(n+' '));
    }
  }
});

test('search both teams with accents, separate identical leagues in different countries and list upcoming first',()=>{
  const now=Date.parse(time('10'));
  const r=[make(1,'09',{free:true}),make(2,'12',{free:true}),make(3,'12',{country:'B'}),make(4,'13',{status:'CANC'}),make(5,'16',{status:'HT'})];
  const groups=selections(r,' koln ',false,now);
  assert.deepEqual(Object.keys(groups),['next','elapsed','other']);assert.equal(groups.next.size,2);
  assert.deepEqual([...groups.elapsed.values()][0].map(x=>x.fixture_id),[1,5]);
  assert.equal(section(r[3],now),'other');assert.equal(selections(r,'city',true,now).next.size,1);
  assert.equal(selections(r,'missing',false,now).next.size,0);
});
const {verifiedFinals}=createRequire(import.meta.url)('../assets/home-fixtures.js');
const day='2026-12-04';
const record=(fixture_id,ft_h,ft_a,status='FT')=>({fixture_id,status,ft_h,ft_a});
const results=(items)=>({day,updated_at:time('11'),results:items});

test('accepts confirmed regulation scores by ID including real nil-nil, rejects malformed or ambiguous rows',()=>{
  const items=[record(1,0,0),record(2,2,1),record(3,null,1),record(4,undefined,0),record(5,'0',0),
    record(6,-1,0),record(7,1,1,'AET'),record(8,0,0,'NS'),record(9,.5,1),record(10,1,1),record(10,1,2),record('11',2,1)];
  assert.deepEqual([...verifiedFinals(results(items),day)],[[1,'0–0'],[2,'2–1']]);
  assert.equal(verifiedFinals(results(items),'2026-12-05'),null);
  assert.equal(verifiedFinals({...results(items),updated_at:'2026-12-04T10:00:00'},day),null);
  assert.equal(verifiedFinals({...results(items),results:{}},day),null);
  assert.deepEqual([...verifiedFinals(results([]),day)],[]);
});
test('started filter includes early fixtures and searches both teams without counting a clock as a final',()=>{
  const now=Date.parse(time('10')), all=[make(1,'03',{home_team:'Monterrey',away_team:'Guadalajara Chivas'}),
    make(2,'07'),make(3,'11'),make(4,'08',{status:'PST'}),make(5,'14',{status:'CANC'})];
  const finals=verifiedFinals(results([record(1,0,0)]),day);
  const ids=g=>Object.values(g).flatMap(m=>[...m.values()].flat().map(x=>x.fixture_id));
  assert.deepEqual(ids(selections(all,'',false,now,null,true,finals)),[1,2,4]);
  assert.deepEqual(ids(selections(all,'chivas',false,now,null,true,finals)),[1]);
  assert.deepEqual(ids(selections(all,'köln',false,now,null,true,finals)),[2,4]);
  assert.equal(finals.has(2),false);assert.equal(section(all[3],now,finals),'other');
  assert.equal(section(all[3],now,new Map([[4,'1–1']])),'elapsed');
});
test('hourly source validates date and timestamp, falls back to local snapshot and never replaces newer evidence',async()=>{
  const {fetchResults}=createRequire(import.meta.url)('../assets/home-fixtures.js');
  const current=results([record(1,0,0)]), earliest=Date.parse(current.updated_at);
  for (const invalid of [null,{...current,day:'2026-12-03'},{...current,updated_at:time('09')},{...current,results:null}]) {
    const paths=[];
    const snapshot=await fetchResults(day,earliest,async (path,timeout)=>{
      assert.ok(timeout>0 && timeout<=8000);paths.push(path);
      if (paths.length!==1) return current;
      if (!invalid) throw new Error('network');
      return invalid;
    });
    assert.equal(paths.length,2);
    assert.ok(paths[0].startsWith('https://raw.githubusercontent.com/'));assert.equal(paths[1],'data/home-results.json');
    assert.equal(snapshot.scores.get(1),'0–0');
  }
  let calls=0;
  assert.equal((await fetchResults(day,earliest,async()=>{calls++;return current;})).updated,earliest);
  assert.equal(calls,1);
  await assert.rejects(fetchResults(day,earliest+1,async()=>current));
});

const {smartMatch,primaryLine}=createRequire(import.meta.url)('../assets/home-fixtures.js');
test('predictions ahead of unavailable rows even across leagues, within each stage',()=>{
 const p={prob_home:.5,prob_draw:.3,prob_away:.2};
 const rows=[make(1,'11'),make(2,'12',{league:'B',forecast:p}),make(3,'13',{forecast:p}),make(4,'14',{league:'B'})];
 const groups=selections(rows,'',false,Date.parse(time('10')));
 assert.deepEqual([...groups.next.values()].flat().map(r=>r.fixture_id),[2,3,1,4]);
});
test('combine minimums, league, kickoff and missing values, no locked fallback',()=>{
 const m=make(9,'12',{forecast:{prob_home:.7,prob_draw:.2,prob_away:.1,locked:true,prob_btts:.85}});
 const settings={league:JSON.stringify(['A','League']),future:true,prob_home:70,prob_btts:55};
 assert.equal(smartMatch(m,settings,null,'next'),false);
 assert.equal(smartMatch(m,settings,{prob_btts:.55},'next'),true);
 assert.equal(smartMatch(m,settings,{prob_btts:.54},'next'),false);
 assert.equal(smartMatch(m,settings,{prob_btts:.65},'elapsed'),false);
 assert.equal(smartMatch(m,{prob_btts:0},null,'next'),false);
 assert.equal(smartMatch(m,{prob_home:70},null,'next'),true);
 assert.equal(smartMatch(m,{league:'other'},null,'next'),false);
});
test('Pro summary requires a single matching original, keeps missing separate from 0 and alternatives',()=>{
 const row=make(9,'12'), picks=[{rol:'Principal',key:'total_goals_2_4'},{rol:'Alternativă',key:'over_1_5',p:87}];
 const item={match:row,analysis:'Archived',provenance:{inputs:{selection_mode:'contextual',picks}}};
 const report=createRequire(import.meta.url)('../assets/pro-report.js');
 const summary=()=>primaryLine(item,row,report,'en');
 assert.equal(summary().probability,'');
 picks[0].p=0;assert.equal(summary().probability,'0%');
 item.match={...row,match_date:time('13')};assert.equal(summary(),null);
});
test('raw estimate requires the original market, day, kickoff and counts',()=>{
 const row=make(7,'12'), key='team_goals_home_2_plus';
 const raw={version:'ft90-mc-v1',fixture_id:7,key,edition:day,kickoff:time('12'),generated_at:time('07'),exported_at:time('08'),numerator:7,denominator:10,probability:.7};
 const pick={rol:'Principal',key,piata:'Köln 2+',raw_simulation:raw};
 const item={match:{...row,home:'Köln'},provenance:{inputs:{selection_mode:'contextual',picks:[pick]}}};
 const render=()=>primaryLine(item,row,createRequire(import.meta.url)('../assets/pro-report.js'),'en');
 assert.equal(render().raw,'70%');assert.equal(render().probability,'');
 for(const change of [{key:'team_goals_away_2_plus'},{exported_at:time('12')},{fixture_id:9},{denominator:0},{numerator:3}]){
   pick.raw_simulation={...raw,...change};assert.equal(render().raw,undefined);
 }
});
