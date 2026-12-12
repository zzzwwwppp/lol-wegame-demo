<script setup>
import { ref, computed, onMounted } from 'vue';
const status=ref(null), nickname=ref(''), players=ref([]), selected=ref(''), count=ref(10), result=ref(null), busy=ref(false), error=ref(''), notice=ref('输入游戏昵称，搜索对应大区的角色。');
const current=computed(()=>players.value.find(p=>p.handle===selected.value));
const summary=computed(()=>result.value?.stats);
const page=computed(()=>result.value?Math.floor(result.value.offset/result.value.count)+1:0);
const label=computed(()=>status.value?.mode==='mock'?'模拟模式':status.value?.mode==='live'?'本机联调':status.value?.mode==='snapshot'?'文件战绩':'连接状态未知');
async function api(path,body){
  const signal=AbortSignal.timeout(20000);
  const r=await fetch('/api/'+path,body===undefined?{signal}:{signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  let data;try{data=await r.json();}catch{throw Error('后端响应异常，请检查服务器是否已启动。');}
  if(!r.ok)throw Error(data.message||'请求失败（HTTP '+r.status+'）');
  return data;
}
async function run(fn){if(busy.value)return;busy.value=true;error.value='';try{await fn();}catch(e){error.value=e.name==='TimeoutError'?'查询超时，请稍后再试。':e instanceof TypeError?'无法连接后端，请检查地址和网络。':e.message||'查询失败';}finally{busy.value=false;}}
function check(){return run(async()=>{status.value=null;status.value=await api('status');});}
function clear(){result.value=null;error.value='';notice.value=current.value?'已选择 '+current.value.name+' · '+current.value.areaName+'，点击查询战绩。':'请选择正确角色。';}
async function load(offset){
  if(!selected.value)return;
  result.value=null;notice.value='正在查询战绩…';
  result.value=await api('matches',{handle:selected.value,count:count.value,offset});
  notice.value=result.value.rows.length?'返回 '+result.value.rows.length+' 场对局。':'本页没有可见战绩。';
}
function search(){return run(async()=>{
  players.value=[];selected.value='';result.value=null;notice.value='正在搜索玩家…';
  const data=await api('search',{nickname:nickname.value.trim()});players.value=data.players;
  if(!players.value.length){notice.value='没有找到可查询的玩家，请检查昵称或授权。';return;}
  selected.value=players.value[0].handle;clear();if(players.value.length===1)await load(0);
});}
function query(offset=0){return run(()=>load(offset));}
function date(v){return v?new Date(v).toLocaleString('zh-CN',{hour12:false}):'—';}
function duration(v){return v==null?'—':Math.floor(v/60)+':'+String(v%60).padStart(2,'0');}
function kda(row){return [row.kills,row.deaths,row.assists].map(x=>x??'—').join(' / ');}
onMounted(check);
</script>

<template>
  <div class="shell">
    <header class="header"><a class="brand" href="/"><span class="logo">L</span><span>峡谷战绩<small>LEAGUE OF LEGENDS / CN</small></span></a><span class="mode" :class="{live:status?.mode==='live'&&status.ready}"><i></i>{{label}}</span></header>
    <main>
      <section class="hero"><p class="eyebrow">MATCH HISTORY · WEGAME</p><h1>查找你的<span>峡谷战绩</span></h1><p class="subtitle">查看历史对局、胜率与场均表现。 <a class="link" href="https://www.wegame.com.cn/lol/" target="_blank" rel="noopener noreferrer">前往 WeGame 官方社区 ↗</a></p></section>
      <div v-if="status?.mode==='mock'" class="banner">当前展示模拟数据，仅用于测试网页流程，不代表任何真实玩家战绩。</div>
      <div v-else-if="status?.mode==='snapshot'" class="banner">仅查询管理员导入的文件，请输入完整昵称。文件可能包含示例数据，不会实时同步。</div>
      <div v-else-if="status?.ready" class="banner">已配置本机联调参数，尚不能证明 WeGame 授权有效或接口可用。</div>
      <div v-else class="banner warn">{{status?'本机联调缺少授权配置。':'尚未连接后端。'}}<button class="link" :disabled="busy" @click="check">重新检测</button></div>
      <section class="panel search-panel">
        <div class="section-head"><h2>搜索召唤师</h2><small>国服角色查询</small></div>
        <form class="search" @submit.prevent="search"><label class="field"><span>游戏昵称</span><input v-model="nickname" @input="players=[];selected='';clear()" maxlength="80" placeholder="输入昵称或完整游戏 ID" required :disabled="busy" /></label><label class="field count"><span>查询范围</span><select v-model.number="count" :disabled="busy" @change="clear"><option :value="5">最近 5 场</option><option :value="10">最近 10 场</option><option :value="20">最近 20 场</option></select></label><button class="primary" type="submit" :disabled="busy||!status?.ready||!nickname.trim()">{{busy?'查询中…':'搜索玩家'}}</button></form>
        <div v-if="players.length" class="selection"><label class="field"><span>选择角色与大区</span><select v-model="selected" :disabled="busy" @change="clear"><option v-for="p in players" :key="p.handle" :value="p.handle">{{p.name}} · {{p.areaName}} · Lv.{{p.level??'—'}}</option></select></label><button class="secondary" :disabled="busy" @click="query(0)">查询战绩</button></div>
        <p v-if="error" class="error" role="alert">{{error}}</p><p v-else class="notice" role="status">{{notice}}</p>
      </section>
      <section class="results"><div class="section-head"><h2>战绩概览</h2><small>{{current?current.name+' · '+current.areaName:'等待查询'}}</small></div><div class="metrics"><div><small>当前页对局</small><strong>{{summary?.total??'—'}}</strong></div><div><small>胜 / 负</small><strong>{{summary?summary.wins+' / '+summary.losses:'—'}}</strong></div><div><small>当前页胜率</small><strong class="gold">{{summary?.winRate!=null?summary.winRate.toFixed(1)+'%':'—'}}</strong></div><div><small>场均 K / D / A</small><strong class="average">{{summary?.average?.map(x=>x.toFixed(1)).join(' / ')??'—'}}</strong></div></div></section>
      <section class="panel history"><div class="section-head"><h2>历史对局</h2><small>{{page?'第 '+page+' 页':'尚未查询'}}</small></div><div v-if="!result?.rows?.length" class="empty"><div class="empty-mark">◇</div><p>{{result?'暂无对局记录':'搜索玩家后查看战绩'}}</p><small>胜负、英雄、KDA 与对局时间将在此展示。</small></div><div v-else class="matches"><div v-for="(row,i) in result.rows" :key="row.id+'-'+i" class="match" :class="{victory:row.win===true,defeat:row.win===false}"><span class="outcome">{{row.win===true?'胜利':row.win===false?'失败':'未知'}}</span><div class="champion"><b>{{row.champion}}</b><small>{{row.queue}}</small></div><div class="match-kda"><b>{{kda(row)}}</b><small>K / D / A</small></div><div class="match-time"><b>{{duration(row.duration)}}</b><small>{{date(row.startedAt)}}</small></div></div></div><div class="pagination"><button class="secondary" :disabled="busy||!result||result.offset===0" @click="query(result.offset-result.count)">上一页</button><small>{{page?'第 '+page+' 页':'—'}}</small><button class="secondary" :disabled="busy||!result?.hasMore" @click="query(result.offset+result.count)">下一页</button></div></section>
      <footer>独立测试项目 · 非 WeGame 官方产品 · 仅限公开或已授权数据。统计范围为当前页。</footer>
    </main>
  </div>
</template>

<style>
:root{font-family:Inter,"Microsoft YaHei",system-ui,sans-serif;color:#e7e9ee;background:#0c1018;font-synthesis:none;text-rendering:optimizeLegibility}*{box-sizing:border-box}body{margin:0;min-width:320px}button,input,select{font:inherit}button{cursor:pointer}button:disabled{opacity:.42;cursor:not-allowed}a{color:inherit;text-decoration:none}.shell{max-width:1120px;margin:auto;padding:0 28px}.header{height:76px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #242b38}.brand{display:flex;gap:12px;align-items:center;font-weight:800;font-size:18px;letter-spacing:.5px}.brand small{display:block;color:#7d8798;font-size:9px;letter-spacing:1.8px;margin-top:4px}.logo{display:grid;place-items:center;width:38px;height:42px;color:#d8b975;border:1px solid #b29a67;border-radius:7px;font:700 31px Georgia,serif;background:#24231d}.mode{display:flex;align-items:center;gap:7px;background:#29261e;color:#e5c88b;border:1px solid #55482d;border-radius:20px;padding:7px 12px;font-size:12px}.mode i{width:6px;height:6px;border-radius:50%;background:currentColor}.mode.live{color:#79dcb1;background:#183127;border-color:#2c5945}.hero{padding:48px 0 27px}.eyebrow{font-size:11px;letter-spacing:2.5px;color:#b7a06d;font-weight:700}.hero h1{font-size:clamp(28px,5vw,47px);letter-spacing:-1px;margin:12px 0;font-weight:800}.hero h1 span{color:#d9bd83}.subtitle{color:#a0a9b8;font-size:14px;margin:0;line-height:1.7}.banner{border:1px solid #574b30;background:#242119;color:#e3c991;padding:11px 15px;border-radius:9px;margin-bottom:18px;font-size:13px;line-height:1.6}.banner.warn{color:#ffb8ad;background:#352322;border-color:#663d37}.link{border:0;background:transparent;color:inherit;text-decoration:underline;margin-left:10px}.panel{background:#131a26;border:1px solid #283140;border-radius:14px;padding:22px}.section-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}.section-head h2{font-size:17px;margin:0}.section-head small,small{color:#9ba6b6;font-size:12px;font-weight:400}.search,.selection{display:flex;gap:12px;align-items:end}.selection{margin-top:14px}.field{display:flex;flex-direction:column;gap:7px;flex:1;min-width:0}.field span{font-size:12px;color:#9ba6b6}input,select{width:100%;background:#0d1420;color:#e7e9ee;border:1px solid #384354;border-radius:8px;padding:12px;outline:none;height:44px}input:focus,select:focus{border-color:#cbb17b;box-shadow:0 0 0 2px #cbb17b25}.count{flex:0 0 136px}.primary,.secondary{border-radius:8px;padding:0 18px;height:44px;font-weight:700;font-size:13px;white-space:nowrap}.primary{background:#d9bd83;color:#191a20;border:1px solid #d9bd83}.primary:hover:not(:disabled){background:#e6cd99}.secondary{background:#202b3a;color:#dce4ee;border:1px solid #374557}.secondary:hover:not(:disabled){background:#2d3b4f}.notice,.error{font-size:12px;line-height:1.6;margin:14px 0 0;color:#a0b0c2;overflow-wrap:anywhere}.error{color:#ffadb9;background:#38212b;padding:10px;border-radius:7px}.results{margin:26px 0 22px}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.metrics>div{padding:16px 18px;background:#131a26;border:1px solid #283140;border-radius:12px;min-width:0}.metrics strong{display:block;font-size:27px;font-variant-numeric:tabular-nums;margin-top:9px}.metrics .gold{color:#d9bd83}.metrics .average{font-size:20px}.history{margin-top:0}.empty{padding:32px 0;text-align:center;color:#a1adbd}.empty-mark{font-size:30px;color:#b7a06d}.empty p{margin:10px 0;font-size:14px}.match{display:grid;grid-template-columns:70px 1.1fr 1fr 1.4fr;gap:12px;align-items:center;background:#171f2c;border-left:3px solid #687385;border-radius:8px;margin:9px 0;padding:15px 12px;font-size:14px}.match.victory{border-left-color:#61c89d}.match.defeat{border-left-color:#df8795}.outcome{font-size:13px;font-weight:800;color:#a4aebe}.victory .outcome{color:#79dcb1}.defeat .outcome{color:#ffacb8}.match b{display:block;font-weight:650;overflow-wrap:anywhere}.match small{display:block;margin-top:5px}.match-time{text-align:right;font-variant-numeric:tabular-nums}.match-kda{font-variant-numeric:tabular-nums}.pagination{display:flex;justify-content:center;align-items:center;gap:14px;margin-top:18px}.pagination button{height:35px;font-size:12px}footer{color:#7f8999;text-align:center;padding:26px 0;font-size:11px;line-height:1.7}@media(max-width:700px){.shell{padding:0 14px}.header{height:64px}.hero{padding:32px 0 22px}.panel{padding:16px}.search,.selection{flex-wrap:wrap}.search .field:first-child{flex-basis:100%}.search .count{flex:1}.selection .field{flex-basis:100%}.selection button{width:100%}.metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.metrics>div{padding:13px}.metrics strong{font-size:24px}.match{grid-template-columns:42px 1fr 1fr;gap:7px;padding:11px 8px}.match-time{grid-column:2 / 4;display:flex;gap:8px;align-items:baseline;justify-content:space-between;text-align:left}.match-kda{text-align:right}.match-time small{margin:0}.section-head{align-items:baseline}.section-head small{text-align:right}.brand small{font-size:8px}}
</style>
