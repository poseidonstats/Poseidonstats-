import assert from 'node:assert/strict';
import test from 'node:test';
import prematch from '../assets/home-prematch.js';

const day='2026-11-29';
const base={fixture_id:10,home_team:'Como',away_team:'Juventus',league:'Serie A',key:'under_2_5',market:{ro:'Sub 2,5 goluri'},home_split:[4,5],away_split:[4,6],published_at:day+'T02:00:00Z'};
const first={...base,match_date:day+'T17:00:00Z'};
const second={...base,fixture_id:20,match_date:day+'T19:45:00Z'};
const feed={day,matches:[second,first]};
test('choose by kickoff, retire exactly at start; do not reuse yesterday or future publications',()=>{
  assert.equal(prematch.eligible(feed,Date.parse(day+'T16:59:59Z'),'ro')[0],first);
  assert.equal(prematch.eligible(feed,Date.parse(first.match_date),'ro')[0],second);
  assert.deepEqual(prematch.eligible(feed,Date.parse(second.match_date),'ro'),[]);
  assert.deepEqual(prematch.eligible(feed,Date.parse(day+'T01:00:00Z'),'ro'),[]);
  assert.deepEqual(prematch.eligible(feed,Date.parse('2026-11-28T22:00:00Z'),'en'),[]);
  assert.deepEqual(prematch.eligible({day:'2026-11-28',matches:[first]},Date.parse(day+'T12:00:00Z'),'ro'),[]);
});
test('reject unknown settlement, missing localized market, malformed split and another match day',()=>{
  for(const changed of [{key:'unknown'},{market:{en:'only'}},{home_split:[6,5]},{match_date:day+'T23:00:00Z'}]){
    assert.deepEqual(prematch.eligible({day,matches:[{...first,...changed}]},Date.parse(day+'T15:00:00Z'),'ro'),[]);
  }
});
test('a current public schedule removes canceled, renamed or rescheduled fixtures',()=>{
  const now=Date.parse(day+'T14:00:00Z');
  const catalog={generated_at:first.published_at,matches:[{...first,match_date:second.match_date}]};
  assert.deepEqual(prematch.eligible(feed,now,'ro',catalog),[]);
  catalog.matches.push(second);
  assert.deepEqual(prematch.eligible(feed,now,'ro',catalog),[second]);
});
