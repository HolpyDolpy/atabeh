import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read=(path)=>readFileSync(new URL(`../${path}`,import.meta.url),'utf8');

test('scheduled media copy stays within a small background budget',()=>{
  const cron=read('workers/mediaCron.mjs');
  assert.match(cron,/const MAX_ITEMS_PER_RUN=3;/);
  assert.match(cron,/const MAX_STEPS=24;/);
  assert.match(cron,/const MAX_BYTES=40\*1024\*1024;/);
  assert.match(cron,/const stored=await bucket\.head\(key\);/);
  assert.doesNotMatch(cron,/createHash|const checkHash|bucket\.get\(key\)/);

  const config=read('wrangler.jsonc');
  assert.match(config,/"\*\/15 \* \* \* \*"/);
});
