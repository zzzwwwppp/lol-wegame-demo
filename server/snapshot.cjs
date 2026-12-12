'use strict';
const { readFileSync, statSync } = require('node:fs');

function loadSnapshot(path) {
  let data;
  try {
    if (statSync(path).size > 5*1024*1024) throw Error();
    data = JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
  } catch {
    throw Error('无法读取 data/matches.json，请检查路径、UTF-8 JSON 格式和 5 MiB 上限。');
  }
  const fail = field => { throw Error('战绩文件字段无效：'+field); };
  if (!Array.isArray(data?.players) || !data.players.length) fail('players');
  const index = new Map();
  const records = new Map();
  const number = n => Number.isSafeInteger(n) && n>=0;
  data.players.forEach((p,i)=>{
    const field = 'players['+i+']';
    if(typeof p?.name!=='string'||!p.name.trim()||p.name.length>80||!number(p.area)||!p.area) fail(field);
    if(p.level!=null&&!number(p.level)) fail(field+'.level');
    const name=p.name.trim(), key=name.toLowerCase();
    const list=index.get(key) || [];
    if(list.some(x=>x.area===p.area)||list.length>=30) fail(field+' 重复角色或同名过多');
    if(!Array.isArray(p.battles)||p.battles.length>100) fail(field+'.battles');
    p.battles.forEach((b,j)=>{
      const at=field+'.battles['+j+']';
      if(!number(b?.champion_id)||!b.champion_id) fail(at+'.champion_id');
      if(b.win!=null&&typeof b.win!=='boolean') fail(at+'.win');
      for(const k of ['game_queue_id','kills','deaths','assists','game_time_played','game_start_time']){
        if(b[k]!=null&&!number(b[k])) fail(at+'.'+k);
      }
    });
    const openid=String(i);
    list.push({name,area:p.area,level:p.level,openid});
    index.set(key,list);
    records.set(openid,p.battles);
  });
  return {find:name=>index.get(name.toLowerCase())||[], rows:id=>records.get(id)};
}
module.exports={loadSnapshot};
