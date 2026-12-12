'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createGateway}=require('./gateway.cjs');
test('mock search and paginated results are explicitly simulated',async()=>{
  const g=createGateway(); assert.deepEqual(g.status(),{mode:'mock',ready:true,localOnly:false});
  const {players}=await g.search('测试'); assert.equal(players.length,2); assert.equal(players[0].name,'演示·测试'); assert.equal(players[0].areaName,'艾欧尼亚'); assert.equal(players[0].id,undefined);
  const page=await g.matches(players[0].handle,10,0); assert.equal(page.rows.length,10); assert.equal(page.stats.wins,7); assert.equal(page.stats.winRate,70); assert.equal(page.hasMore,true);
  const end=await g.matches(players[0].handle,10,20); assert.equal(end.rows.length,6); assert.equal(end.hasMore,false);
});
test('invalid and expired handles, nickname, count and offset',async()=>{
  let now=0; const g=createGateway({now:()=>now}); await assert.rejects(g.search('  '),{code:'INVALID_NICKNAME'}); await assert.rejects(g.matches('bad'),{code:'INVALID_PLAYER'});
  const {players:[p]}=await g.search('Demo'); await assert.rejects(g.matches(p.handle,50,0),{code:'INVALID_PAGE'}); await assert.rejects(g.matches(p.handle,10,3),{code:'INVALID_PAGE'}); now=600001; await assert.rejects(g.matches(p.handle),{code:'PLAYER_EXPIRED'});
});
test('live mode fails closed without approved authorization',async()=>{
  const g=createGateway({mode:'live',cookie:'test-only',fetcher:()=>assert.fail('must not fetch')}); assert.equal(g.status().ready,false); await assert.rejects(g.search('Demo'),{code:'NOT_CONFIGURED'});
});
test('live request schema and secret stays on server',async()=>{
  const calls=[]; const cookie='test-only-not-a-real-cookie';
  const g=createGateway({mode:'live',authorized:true,cookie,fetcher:async(url,opt)=>{
    calls.push({url,body:JSON.parse(opt.body)}); assert.equal(opt.headers.Cookie,cookie); assert.equal(opt.redirect,'error');
    const data=url.endsWith('SearchPlayer')?{players:[{area:14,openid:'upstream-id',name:'Test',level:22}]}:{battles:[{game_id:'42',champion_id:157,win:1,kills:7,deaths:2,assists:4,game_time_played:1200}]};
    return {ok:true,json:async()=>({result:{error_code:0},data})};
  }});
  const s=await g.search('Test'); const m=await g.matches(s.players[0].handle,5,0); assert.equal(m.rows[0].champion,'亚索'); assert.equal(m.stats.winRate,100); assert.equal(JSON.stringify(s).includes('upstream-id'),false); assert.equal(JSON.stringify([s,m]).includes(cookie),false);
  assert.deepEqual(calls.map(x=>x.url),['https://www.wegame.com.cn/api/v1/wegame.pallas.game.LolBattle/SearchPlayer','https://www.wegame.com.cn/api/v1/wegame.pallas.game.LolBattle/GetBattleList']);
  assert.deepEqual(calls[0].body,{nickname:'Test',from_src:'lol_helper'}); assert.deepEqual(calls[1].body,{account_type:2,area:14,id:'upstream-id',from_src:'lol_helper',count:5,offset:0});
});
test('verification, auth errors and global request cap',async()=>{
  let code=8000120, now=0; const g=createGateway({mode:'live',authorized:true,cookie:'test-only',now:()=>now,fetcher:async()=>({ok:true,json:async()=>({result:{error_code:code,error_message:'secret upstream text'}})})});
  await assert.rejects(g.search('Test'),e=>e.code==='VERIFICATION_REQUIRED'&&!e.message.includes('secret upstream text')); code=8000102; await assert.rejects(g.search('Test'),{code:'AUTH_EXPIRED'});
  for(let i=0;i<10;i++) await assert.rejects(g.search('Test'),{code:'AUTH_EXPIRED'}); await assert.rejects(g.search('Test'),{code:'RATE_LIMIT'}); now=60000; await assert.rejects(g.search('Test'),{code:'AUTH_EXPIRED'});
});
const {loadSnapshot}=require('./snapshot.cjs');
const fs=require('node:fs');
const path=require('node:path');
test('snapshot exact lookup, privacy, stats and pagination without upstream',async t=>{
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'lol-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'file.json');
  const battles=Array.from({length:10},(_,i)=>({champion_id:i<5?103:64,win:i<5}));
  const player={name:'T%20#1',area:1,battles,secret:'private'};
  fs.writeFileSync(file,JSON.stringify({players:[player,{...player,area:2}]}));
  const g=createGateway({mode:'snapshot',snapshot:loadSnapshot(file),fetcher:()=>assert.fail()});
  assert.deepEqual((await g.search('T')).players,[]);
  const {players}=await g.search('t%20#1');
  assert.equal(players.length,2);
  assert.equal(players[0].name,player.name);
  assert(!JSON.stringify(players).includes('private'));
  const first=await g.matches(players[0].handle,5);
  assert.equal(first.hasMore,true);assert.equal(first.stats.winRate,100);
  const last=await g.matches(players[0].handle,5,5);
  assert.equal(last.rows[0].champion,'李青');assert.equal(last.hasMore,false);
  assert.equal(last.stats.winRate,0);
  for(const input of ['{',JSON.stringify({players:[player,player]}),JSON.stringify({players:[{...player,battles:[{champion_id:1,win:'false'}]}]})]){
    fs.writeFileSync(file,input);assert.throws(()=>loadSnapshot(file));
  }
});
test('live rejects HTTP errors, timeout and malformed responses without fallback',async()=>{
  for(const [response,code] of [[{status:403},'ACCESS_DENIED'],[{status:429},'RATE_LIMIT'],[null,'UPSTREAM_NETWORK'],[{ok:true,json:async()=>({})},'UPSTREAM_FORMAT']]){
    const g=createGateway({mode:'live',authorized:true,cookie:'dummy',fetcher:async()=>{if(!response)throw Error('timeout');return response;}});
    await assert.rejects(g.search('demo'),{code});
  }
});
