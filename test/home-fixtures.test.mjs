import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {editionRows,section,selections}=createRequire(import.meta.url)('../assets/home-fixtures.js');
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
