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
