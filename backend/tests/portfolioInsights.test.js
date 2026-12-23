import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizePortfolio, toAIContext, makeLimiter } from '../services/portfolioInsights.js';
import { explain } from '../services/learningAssistant.js';

const now = Date.parse('2026-01-01T12:00:00Z');
test('prices known holdings, excludes missing, flags stale', () => {
  const snapshot = summarizePortfolio([{symbol:'A',quantity:2,avgPrice:100},{symbol:'B',quantity:1,avgPrice:50},{symbol:'C',quantity:5,avgPrice:10}],
    [{symbol:'A',price:120,lastUpdated:new Date(now)},{symbol:'B',price:60,lastUpdated:new Date(now-7200000)}], now);
  assert.equal(snapshot.pricedValue, 300);
  assert.equal(snapshot.unrealizedPL, 50);
  assert.equal(snapshot.largestWeight, 80);
  assert.equal(snapshot.returnPercent, 20);
  assert.equal(snapshot.missingQuotes, 1);
  assert.equal(snapshot.staleQuotes, 1);
  assert.equal('allocation' in toAIContext(snapshot), false);
});
test('empty and invalid prices do not fabricate returns', () => {
  const empty = summarizePortfolio([], [], now);
  assert.equal(empty.returnPercent, null);
  assert.equal(empty.largestWeight, null);
  assert.equal(summarizePortfolio([{symbol:'A',quantity:1,avgPrice:10}],[{symbol:'A',price:0}],now).missingQuotes,1);
});
test('rate limit is per-user and global with expiry', () => {
  const allow = makeLimiter({perUser:1,global:2,windowMs:100});
  assert.equal(allow('a',1000),true);
  assert.equal(allow('a',1001),false);
  assert.equal(allow('b',1002),true);
  assert.equal(allow('c',1003),false);
  assert.equal(allow('a',1100),true);
});
test('Gemini adapter uses key header, excludes private fields, handles provider failure', async () => {
  const snapshot = summarizePortfolio([],[],now);
  const response = await explain({question:'Explain risk',mode:'portfolio',snapshot}, {key:'test-key',model:'test-model',fetcher:async (url,opts)=>{
    assert.match(url,/test-model:generateContent$/);
    assert.equal(opts.headers['x-goog-api-key'],'test-key');
    assert.equal(JSON.stringify(opts.body).includes('allocation'),false);
    return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'Educational answer'}]}}]})};
  }});
  assert.equal(response,'Educational answer');
  await assert.rejects(explain({mode:'concept',question:'Risk'}, {key:'a',model:'test',fetcher:async()=>({ok:false})}),/AI_PROVIDER_ERROR/);
});
