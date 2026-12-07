import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const keys=[...read('track-record.html').matchAll(/data-i18n="(ds\.col\.[^"]+)"/g)].map(m=>m[1]);
for(const [lang,dict] of Object.entries(JSON.parse(read('assets/i18n.json')))){
 test('Complete dataset glossary '+lang,()=>{
  assert.ok(keys.length>=24);
  assert.deepEqual(keys.filter(k=>!dict[k]?.trim()),[]);
 });
}
