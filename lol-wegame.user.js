// ==UserScript==
// @name         LOL 国服战绩查询 · WeGame Demo
// @namespace    local.lol.wegame.demo
// @version      1.0.0
// @description  使用当前 WeGame 网页登录会话查询有权访问的英雄联盟国服战绩。
// @match        https://www.wegame.com.cn/*
// @match        https://wegame.com.cn/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==
(() => {
  'use strict';
  const BASE = '/api/v1/wegame.pallas.game.LolBattle/';
  const AREA = {1:'艾欧尼亚',2:'比尔吉沃特',3:'祖安',4:'诺克萨斯',5:'班德尔城',6:'德玛西亚',7:'皮尔特沃夫',8:'战争学院',9:'弗雷尔卓德',10:'巨神峰',11:'雷瑟守备',12:'无畏先锋',13:'裁决之地',14:'黑色玫瑰',15:'暗影岛',16:'恕瑞玛',17:'钢铁烈阳',18:'水晶之痕',19:'均衡教派',20:'扭曲丛林',21:'教育网专区',22:'影流',23:'守望之海',24:'征服之海',25:'卡拉曼达',26:'巨龙之巢',27:'皮城警备',30:'男爵领域'};
  const QUEUE = {2:'自定义',4:'排位',6:'匹配',31:'人机',33:'大乱斗',42:'无限火力',65:'极地大乱斗',76:'云顶排位',78:'云顶匹配',170:'斗魂竞技场',400:'匹配',420:'单双排位',430:'匹配',440:'灵活排位',450:'极地大乱斗',900:'无限火力',1700:'斗魂竞技场'};
  const HERO = {1:'安妮',2:'奥拉夫',3:'加里奥',4:'崔斯特',5:'赵信',6:'厄加特',7:'乐芙兰',8:'弗拉基米尔',11:'易',12:'阿利斯塔',15:'希维尔',16:'索拉卡',17:'提莫',18:'崔丝塔娜',21:'厄运小姐',22:'艾希',24:'贾克斯',25:'莫甘娜',29:'图奇',38:'卡萨丁',40:'迦娜',51:'凯特琳',55:'卡特琳娜',64:'李青',67:'薇恩',81:'伊泽瑞尔',84:'阿卡丽',86:'盖伦',89:'蕾欧娜',91:'泰隆',99:'拉克丝',103:'阿狸',104:'格雷福斯',110:'韦鲁斯',119:'德莱文',122:'德莱厄斯',157:'亚索',202:'烬',222:'金克丝',235:'赛娜',236:'卢锡安',238:'劫',245:'艾克',266:'亚托克斯',412:'锤石',517:'塞拉斯',555:'派克',777:'永恩',895:'尼菈'};
  const areaName = n => AREA[n] || `大区 ${n}`;
  const decode = s => { try { return decodeURIComponent(String(s ?? '')); } catch { return String(s ?? ''); } };
  const finite = n => n == null || n === '' || !Number.isFinite(Number(n)) ? null : Number(n);
  const winValue = v => v === true || v === 1 || v === '1' || v === 'true' || v === 'win' ? true : v === false || v === 0 || v === '0' || v === 'false' || v === 'lose' ? false : null;
  function normalize(b) {
    const k = finite(b.kills), d = finite(b.deaths), a = finite(b.assists);
    const t = finite(b.game_start_time), duration = finite(b.game_time_played);
    const date = t != null && t > 0 ? new Date(t >= 1e12 ? t : t * 1000) : null;
    return {id: String(b.game_id ?? ''), champion: HERO[b.champion_id] || (b.champion_id ? `英雄 #${b.champion_id}` : '—'), queue: QUEUE[b.game_queue_id] || (b.game_queue_id ? `模式 #${b.game_queue_id}` : '—'), win:winValue(b.win), k,d,a, duration: duration == null ? '—' : `${Math.floor(duration/60)}:${String(Math.floor(duration%60)).padStart(2,'0')}`, time: date && !isNaN(date) ? date.toLocaleString('zh-CN',{hour12:false}) : '—'};
  }
  function stats(rows) {
    const decided = rows.filter(r=>r.win !== null); const won = decided.filter(r=>r.win).length;
    const complete = rows.filter(r=>[r.k,r.d,r.a].every(v=>v!==null));
    const sum = key => complete.reduce((a,r)=>a+r[key],0);
    return {total:rows.length, won, lost:decided.length-won, winRate:decided.length ? `${(100*won/decided.length).toFixed(1)}%`:'—', avg:complete.length ? ['k','d','a'].map(key=>(sum(key)/complete.length).toFixed(1)).join(' / '):'—'};
  }
  async function post(method, payload, fetcher = fetch) {
    if (!['SearchPlayer','GetBattleList'].includes(method)) throw Error('不支持的接口');
    const r = await fetcher(BASE + method, {method:'POST',credentials:'same-origin',redirect:'error',headers:{'Content-Type':'application/json','trpc-caller':'wegame.pallas.web.LolBattle'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
    if (!r.ok) throw Error(`WeGame HTTP ${r.status}：请确认已在官网登录，且有权查询该玩家。`);
    let json; try { json = await r.json(); } catch { throw Error('WeGame 返回非 JSON 数据，请确认网页登录状态。'); }
    if (!json || typeof json !== 'object') throw Error('返回数据格式异常');
    const code = json.result?.error_code ?? json.error_code ?? json.code;
    if (code != null && Number(code) !== 0) {
      const msg = String(json.result?.error_message ?? json.error_message ?? json.message ?? json.msg ?? '');
      const hint = [8000102,8025009].includes(Number(code)) ? '请在 WeGame 官网重新登录。' : Number(code)===8000120 ? '请通过官方页面完成人机验证后再试；本 Demo 不绕过验证。' : '可能受查询权限或接口变更限制。';
      throw Error(`WeGame ${code} ${msg} ${hint}`);
    }
    return {data:json.data ?? json,raw:json};
  }
  async function search(nickname, fetcher) {
    const {data,raw} = await post('SearchPlayer',{nickname,from_src:'lol_helper'},fetcher);
    if (!Array.isArray(data.players)) throw Error('SearchPlayer 未返回 players 字段：接口结构可能已变更。');
    return {raw,players:data.players.filter(p=>p && p.openid && Number(p.area)>0).map(p=>({area:Number(p.area),id:String(p.openid),name:decode(p.name || p.nickname || nickname),level:p.level ?? '—'}))};
  }
  async function battles(p,count=10,offset=0,fetcher) {
    const {data,raw}=await post('GetBattleList',{account_type:2,area:p.area,id:p.id,from_src:'lol_helper',count,offset},fetcher);
    if (!Array.isArray(data.battles)) throw Error('GetBattleList 未返回 battles 字段：接口结构可能已变更或数据不可见。');
    return {rows:data.battles.filter(b=>b && typeof b==='object').map(normalize),raw};
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports={post,search,battles,normalize,stats}; return; }
  if (!['www.wegame.com.cn','wegame.com.cn'].includes(location.hostname) || window.top !== window.self || document.getElementById('lol-wegame-demo-host')) return;
  const host=document.createElement('div'); host.id='lol-wegame-demo-host'; document.body.append(host);
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<style>
    :host{all:initial;font-family:system-ui,'Microsoft YaHei',sans-serif;color:#e6ecf6}*{box-sizing:border-box}button,input,select{font:inherit}button{cursor:pointer;border:1px solid #38485e;border-radius:8px;padding:9px 13px;background:#25354c;color:#e6ecf6}button:hover{background:#334965}button:disabled{opacity:.45;cursor:default}button.primary{background:#9ac3ff;color:#101d30;border-color:#9ac3ff;font-weight:700}button.primary:hover{background:#c0daff}#launcher{position:fixed;right:20px;bottom:24px;z-index:2147483646;background:#9ac3ff;color:#101d30;box-shadow:0 5px 24px #0006;font-weight:700}#panel{position:fixed;right:20px;bottom:78px;width:min(760px,calc(100vw - 40px));max-height:calc(100vh - 106px);overflow:auto;z-index:2147483647;background:#101926;border:1px solid #34445c;border-radius:16px;padding:22px;box-shadow:0 16px 70px #0009;font-size:14px;line-height:1.5}#panel[hidden]{display:none}.header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.eyebrow{font-size:10px;letter-spacing:2px;color:#9ac3ff;font-weight:700}h2{margin:4px 0;font-size:23px}p{margin:8px 0;color:#a9b6c9}.small{font-size:12px;color:#a9b6c9}.line{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:14px 0}input,select{border:1px solid #34445c;background:#172334;color:#e6ecf6;padding:10px;border-radius:8px;min-width:0}input{flex:1;min-width:170px}select{max-width:180px}#status{white-space:pre-wrap;padding:10px 12px;background:#182639;border-radius:8px;color:#b6cee8;overflow-wrap:anywhere}#status.error{background:#3d2230;color:#ffc1cd}.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0}.card{background:#182639;border-radius:10px;padding:10px}.card span{display:block;color:#a9b6c9;font-size:11px}.card strong{display:block;font-size:17px;margin-top:4px}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap;font-size:12px}th,td{padding:10px 6px;border-bottom:1px solid #29364a}th{color:#a9b6c9;font-weight:500}.win{color:#72d9b2}.loss{color:#ff9eae}pre{max-height:240px;overflow:auto;background:#0b111b;padding:10px;border-radius:8px;font-size:11px;white-space:pre-wrap;overflow-wrap:anywhere}details{margin-top:14px}summary{cursor:pointer;color:#9ac3ff}a{color:#9ac3ff} @media(max-width:520px){#panel{padding:14px;right:8px;width:calc(100vw - 16px)}.cards{grid-template-columns:repeat(2,1fr)}}
  </style><button id="launcher">LOL 战绩查询</button><section id="panel" hidden><div class="header"><div><div class="eyebrow">WEGAME / CHINA</div><h2>英雄联盟国服战绩</h2><p class="small">同源请求 · 不读取或导出 Cookie · 不需要游戏客户端</p></div><button id="close" aria-label="关闭">关闭</button></div><p>先在 <a href="https://www.wegame.com.cn/" target="_blank" rel="noopener">WeGame 官网</a> 正常登录 QQ，再搜索有权查询的玩家。</p><form id="form" class="line"><input id="nick" placeholder="输入游戏昵称（可尝试完整 ID）" maxlength="80" required><select id="count" aria-label="查询场数"><option value="5">最近 5 场</option><option value="10" selected>最近 10 场</option><option value="20">最近 20 场</option></select><button class="primary" id="search" type="submit">搜索玩家</button></form><div id="status" role="status">等待搜索。首次测试建议查询自己的账号。</div><div class="line" id="playerline" hidden style="display:none"><select id="players" aria-label="玩家与大区" style="flex:1;max-width:none"></select><button class="primary" id="query">查询战绩</button></div><div class="cards"><div class="card"><span>当前页场次</span><strong id="total">—</strong></div><div class="card"><span>胜 / 负</span><strong id="record">—</strong></div><div class="card"><span>胜率</span><strong id="rate">—</strong></div><div class="card"><span>场均 K / D / A</span><strong id="average">—</strong></div></div><div class="table-wrap"><table><thead><tr><th>结果</th><th>英雄</th><th>模式</th><th>K / D / A</th><th>时长</th><th>时间（本地）</th></tr></thead><tbody id="rows"></tbody></table></div><div class="line"><button id="prev" disabled>上一页</button><span id="page" class="small">未查询</span><button id="next" disabled>下一页</button></div><details><summary>原始接口 JSON（仅本页显示，不上传）</summary><pre id="raw">暂无</pre></details><p class="small">非正式公开 API；遇到权限限制、登录过期、人机验证或接口变更时需通过官网处理。大区名和英雄名为本地映射，未知项显示 ID。</p></section>`;
  const $=id=>root.getElementById(id); let players=[], offset=0, pageSize=10, lastLength=0, busy=false;
  const state=(msg,error=false)=>{$('status').textContent=msg;$('status').classList.toggle('error',error);};
  const raw=x=>{$('raw').textContent=JSON.stringify(x,null,2);};
  const buttons=()=>{$('search').disabled=busy;$('query').disabled=busy||!players.length;$('prev').disabled=busy||!players.length||offset===0;$('next').disabled=busy||!players.length||lastLength<pageSize;$('players').disabled=busy;$('count').disabled=busy;};
  const render=rows=>{const s=stats(rows);$('total').textContent=s.total;$('record').textContent=`${s.won} / ${s.lost}`;$('rate').textContent=s.winRate;$('average').textContent=s.avg; const target=$('rows');target.replaceChildren();for(const r of rows){const tr=document.createElement('tr');const vals=[r.win===true?'胜利':r.win===false?'失败':'未知',r.champion,r.queue,[r.k,r.d,r.a].map(x=>x??'—').join(' / '),r.duration,r.time];for(let i=0;i<vals.length;i++){const td=document.createElement('td');td.textContent=vals[i];if(i===0)td.className=r.win===true?'win':r.win===false?'loss':'';tr.append(td);}target.append(tr);}};
  function resetResults(){offset=0;lastLength=0;render([]);$('page').textContent='未查询';}
  async function run(task){if(busy)return;busy=true;buttons();try{await task();}catch(e){state(e.message||String(e),true);}finally{busy=false;buttons();}}
  async function queryAt(nextOffset){const p=players[Number($('players').value)];if(!p)return;const size=Number($('count').value);state(`正在查询 ${p.name} · ${areaName(p.area)} …`); const data=await battles(p,size,nextOffset);offset=nextOffset;pageSize=size;lastLength=data.rows.length;render(data.rows);raw(data.raw);$('page').textContent=`第 ${Math.floor(offset/pageSize)+1} 页 · 偏移 ${offset}`;state(data.rows.length?`${p.name} · ${areaName(p.area)} · 返回 ${data.rows.length} 场战绩`:'接口返回空战绩；可能无记录、已到末页或不可见。');}
  $('launcher').onclick=()=>{$('panel').hidden=!$('panel').hidden;};$('close').onclick=()=>{$('panel').hidden=true;};
  $('form').onsubmit=e=>{e.preventDefault();run(async()=>{players=[];$('players').replaceChildren();$('playerline').style.display='none';resetResults();$('raw').textContent='暂无';state('正在搜索玩家 …');const s=await search($('nick').value.trim());players=s.players;raw(s.raw);if(!players.length){state('未搜索到玩家。请检查昵称或查询权限。');return;}for(let i=0;i<players.length;i++){const p=players[i];const o=document.createElement('option');o.value=String(i);o.textContent=`${p.name} · ${areaName(p.area)} (${p.area}) · Lv.${p.level}`;$('players').append(o);}$('playerline').style.display='flex';$('playerline').hidden=false;state(`找到 ${players.length} 个角色，请选择正确的大区后查询。`);if(players.length===1)await queryAt(0);});};
  $('query').onclick=()=>run(()=>queryAt(0));$('prev').onclick=()=>run(()=>queryAt(Math.max(0,offset-pageSize)));$('next').onclick=()=>run(()=>queryAt(offset+pageSize));$('players').onchange=()=>{resetResults();buttons();};$('count').onchange=()=>{resetResults();buttons();};buttons();
})();
