'use strict';
const { randomUUID } = require('node:crypto');
const BASE = 'https://www.wegame.com.cn/api/v1/wegame.pallas.game.LolBattle/';
const AREAS = {1:'艾欧尼亚',2:'比尔吉沃特',3:'祖安',4:'诺克萨斯',5:'班德尔城',6:'德玛西亚',7:'皮尔特沃夫',8:'战争学院',9:'弗雷尔卓德',10:'巨神峰',11:'雷瑟守备',12:'无畏先锋',13:'裁决之地',14:'黑色玫瑰',15:'暗影岛',16:'恕瑞玛',17:'钢铁烈阳',18:'水晶之痕',19:'均衡教派',20:'扭曲丛林',21:'教育网专区',22:'影流',23:'守望之海',24:'征服之海',25:'卡拉曼达',26:'巨龙之巢',27:'皮城警备',30:'男爵领域'};
const HEROES = {1:'安妮',2:'奥拉夫',3:'加里奥',4:'崔斯特',5:'赵信',7:'乐芙兰',11:'易',17:'提莫',22:'艾希',24:'贾克斯',25:'莫甘娜',51:'凯特琳',55:'卡特琳娜',64:'李青',67:'薇恩',81:'伊泽瑞尔',84:'阿卡丽',86:'盖伦',99:'拉克丝',103:'阿狸',104:'格雷福斯',110:'韦鲁斯',119:'德莱文',122:'德莱厄斯',157:'亚索',202:'烬',222:'金克丝',236:'卢锡安',238:'劫',245:'艾克',266:'亚托克斯',412:'锤石',517:'塞拉斯',777:'永恩'};
const QUEUES = {2:'自定义',4:'排位',6:'匹配',31:'人机',33:'大乱斗',42:'无限火力',65:'极地大乱斗',76:'云顶排位',78:'云顶匹配',170:'斗魂竞技场',400:'匹配',420:'单双排位',430:'匹配',440:'灵活排位',450:'极地大乱斗',900:'无限火力',1700:'斗魂竞技场'};
const MAX_OFFSET = 100;
class ServiceError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
function integer(v) { return v !== null && v !== undefined && v !== '' && Number.isSafeInteger(Number(v)) && Number(v) >= 0 ? Number(v) : null; }
function win(v) { return [true,1,'1','true','win'].includes(v) ? true : [false,0,'0','false','lose'].includes(v) ? false : null; }
function decode(v) { try { return decodeURIComponent(String(v)); } catch { return String(v); } }
function normalize(b) {
  const ts = integer(b.game_start_time);
  const date = ts ? new Date(ts >= 1e12 ? ts : ts * 1000) : null;
  const duration = integer(b.game_time_played);
  return { id:String(b.game_id ?? ''), champion:HEROES[b.champion_id] || (b.champion_id ? '英雄 #' + b.champion_id : '未知'), queue:QUEUES[b.game_queue_id] || (b.game_queue_id ? '模式 #' + b.game_queue_id : '未知'), win:win(b.win), kills:integer(b.kills), deaths:integer(b.deaths), assists:integer(b.assists), duration, startedAt:date && !isNaN(date.getTime()) ? date.toISOString() : null };
}
function summarize(rows) {
  const decided = rows.filter(x=>x.win !== null), wins = decided.filter(x=>x.win).length;
  const full = rows.filter(x=>[x.kills,x.deaths,x.assists].every(v=>v !== null));
  return { total:rows.length, wins, losses:decided.length-wins, winRate:decided.length ? Math.round(wins/decided.length*1000)/10 : null, average:full.length ? ['kills','deaths','assists'].map(k=>Math.round(full.reduce((a,x)=>a+x[k],0)/full.length*10)/10) : null };
}
function mockBattles(offset,count) {
  const heroes = [157,103,64,238,222,777,99,81];
  return Array.from({length:Math.min(count,Math.max(0,26-offset))},(_,i)=>{
    const n = i+offset;
    return {game_id:'demo-'+n, champion_id:heroes[n%heroes.length], game_queue_id:n%4===0?450:420, win:n%3!==2, kills:5+n%9, deaths:2+n%5, assists:4+n%11, game_time_played:1200+n%12*74, game_start_time:Date.UTC(2026,0,1,12)/1000-n*3600};
  });
}
function createGateway({mode='mock', snapshot, authorized=false, cookie='', fetcher=globalThis.fetch, now=Date.now}={}) {
  if (!['mock','snapshot','live'].includes(mode)) throw Error('WEGAME_MODE must be mock, snapshot or live');
  if(mode==='snapshot'&&!snapshot) throw Error('缺少战绩文件');
  const ready = mode!=='live' || (authorized===true && typeof cookie==='string' && !!cookie.trim() && !/[\r\n]/.test(cookie));
  const selections=new Map(); let windowAt=now(), requests=0;
  function status() { return {mode,ready,localOnly:mode==='live'}; }
  async function upstream(method,payload) {
    if (!ready) throw new ServiceError(503,'NOT_CONFIGURED','真实模式尚未配置获准服务端使用的授权。');
    if (now()-windowAt>=60000) { windowAt=now(); requests=0; }
    if (requests>=12) throw new ServiceError(429,'RATE_LIMIT','真实接口测试频率过高，请一分钟后再试。');
    requests++;
    let r;
    try { r=await fetcher(BASE+method,{method:'POST',headers:{'Content-Type':'application/json','trpc-caller':'wegame.pallas.web.LolBattle','Referer':'https://www.wegame.com.cn/ioi','Cookie':cookie},body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(15000)}); }
    catch { throw new ServiceError(502,'UPSTREAM_NETWORK','无法连接 WeGame 服务或请求超时。'); }
    if ([401,403].includes(r.status)) throw new ServiceError(403,'ACCESS_DENIED','WeGame 拒绝访问，请核对授权范围。');
    if (r.status===429) throw new ServiceError(429,'RATE_LIMIT','WeGame 已限流，请稍后再试。');
    if (!r.ok) throw new ServiceError(r.status===429?429:502,'UPSTREAM_HTTP','WeGame HTTP '+r.status+'，请检查授权及服务状态。');
    let json; try { json=await r.json(); } catch { throw new ServiceError(502,'UPSTREAM_FORMAT','WeGame 未返回 JSON，接口可能已变更。'); }
    if (!json || typeof json!=='object') throw new ServiceError(502,'UPSTREAM_FORMAT','WeGame 数据结构异常。');
    const code=json.result?.error_code ?? json.error_code ?? json.code;
    if (code!=null && Number(code)!==0) {
      const n=Number(code);
      if ([8000102,8025009].includes(n)) throw new ServiceError(503,'AUTH_EXPIRED','WeGame 授权无效或过期，请通过获准的授权渠道更新。');
      if (n===8000120) throw new ServiceError(403,'VERIFICATION_REQUIRED','WeGame 要求官方验证，本 Demo 不绕过验证。');
      throw new ServiceError(502,'UPSTREAM_REJECTED','WeGame 拒绝请求（错误码 '+(Number.isSafeInteger(n)?n:'未知')+'），请检查查询权限或接口变更。');
    }
    return json.data ?? json;
  }
  function addPlayer(p,nickname) {
    const area=integer(p.area), id=String(p.openid??'');
    if (!area || !id || id.length>512) return null;
    const handle=randomUUID();
    for (const [k,v] of selections) if(v.expires<=now()) selections.delete(k);
    if(selections.size>=512) selections.delete(selections.keys().next().value);
    selections.set(handle,{area,id,expires:now()+600000});
    return {handle,area,areaName:AREAS[area]||'大区 '+area,name:mode==='snapshot'?p.name:decode(p.name||p.nickname||nickname).slice(0,120),level:integer(p.level)};
  }
  async function search(nickname) {
    if(typeof nickname!=='string'||!nickname.trim()||nickname.trim().length>80) throw new ServiceError(400,'INVALID_NICKNAME','请输入 1–80 个字符的游戏昵称。');
    nickname=nickname.trim();
    const data=mode==='snapshot'?{players:snapshot.find(nickname)}:mode==='mock'?{players:[{area:1,openid:'demo-1',name:'演示·'+nickname,level:168},{area:14,openid:'demo-14',name:'演示·'+nickname,level:98}]}:await upstream('SearchPlayer',{nickname,from_src:'lol_helper'});
    if(!Array.isArray(data.players)) throw new ServiceError(502,'UPSTREAM_FORMAT','SearchPlayer 未返回 players 字段。');
    return {players:data.players.slice(0,30).filter(p=>p&&typeof p==='object').map(p=>addPlayer(p,nickname)).filter(Boolean)};
  }
  async function matches(handle,count=10,offset=0) {
    if(typeof handle!=='string'||!selections.has(handle)) throw new ServiceError(400,'INVALID_PLAYER','请先搜索并选择玩家。');
    const p=selections.get(handle);
    if(p.expires<=now()){selections.delete(handle);throw new ServiceError(400,'PLAYER_EXPIRED','选择已过期，请重新搜索。');}
    if(![5,10,20].includes(count)||!Number.isInteger(offset)||offset<0||offset>MAX_OFFSET||offset%count!==0) throw new ServiceError(400,'INVALID_PAGE','分页参数无效。');
    const data=mode==='snapshot'?{battles:snapshot.rows(p.id)}:mode==='mock'?{battles:mockBattles(offset,count)}:await upstream('GetBattleList',{account_type:2,area:p.area,id:p.id,from_src:'lol_helper',count,offset});
    if(!Array.isArray(data.battles)) throw new ServiceError(502,'UPSTREAM_FORMAT','GetBattleList 未返回 battles 字段。');
    const rows=data.battles.slice(mode==='snapshot'?offset:0,mode==='snapshot'?offset+count:count).filter(b=>b&&typeof b==='object').map(normalize);
    return {rows,stats:summarize(rows),count,offset,hasMore:mode==='snapshot'?offset+count<data.battles.length:rows.length===count&&offset+count<=MAX_OFFSET};
  }
  return {status,search,matches};
}
module.exports={createGateway,ServiceError,normalize,summarize};
