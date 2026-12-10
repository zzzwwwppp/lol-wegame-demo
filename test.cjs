const assert = require('node:assert/strict');
const {search,battles,stats,post} = require('./lol-wegame.user.js');
(async()=>{
 const mock=(method,body,data)=>(url,opt)=>{assert.equal(url,`/api/v1/wegame.pallas.game.LolBattle/${method}`);assert.equal(opt.credentials,'same-origin');assert.equal(opt.headers['trpc-caller'],'wegame.pallas.web.LolBattle');assert.deepEqual(JSON.parse(opt.body),body);return Promise.resolve({ok:true,json:async()=>({result:{error_code:0},data})});};
 const p=await search('Demo',mock('SearchPlayer',{nickname:'Demo',from_src:'lol_helper'},{players:[{area:1,openid:'mock-id',name:'Demo',level:22}]}));
 assert.equal(p.players[0].name,'Demo');
 const b=await battles(p.players[0],10,0,mock('GetBattleList',{account_type:2,area:1,id:'mock-id',from_src:'lol_helper',count:10,offset:0},{battles:[{game_id:'1',champion_id:157,game_queue_id:420,kills:5,deaths:2,assists:7,win:1,game_time_played:1800,game_start_time:1700000000},{game_id:'2',kills:1,deaths:6,assists:2,win:0}]}));
 assert.equal(b.rows[0].champion,'亚索');assert.equal(b.rows[0].duration,'30:00');assert.equal(stats(b.rows).winRate,'50.0%');assert.equal(stats(b.rows).avg,'3.0 / 4.0 / 4.5');
 await assert.rejects(post('SearchPlayer',{},async()=>({ok:true,json:async()=>({result:{error_code:8000120}})})),/人机验证/);
 await assert.rejects(search('Demo',async()=>({ok:true,json:async()=>({data:{}})})),/players/);
 console.log('PASS: 请求参数、战绩解析、统计和错误处理（模拟响应）');
})().catch(e=>{console.error(e);process.exitCode=1});
