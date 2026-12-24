export const SYMS={'sh000001':'上证指数','sz399001':'深证成指','sh000300':'沪深300','sz399006':'创业板指','sh000922':'中证红利','sz399986':'中证银行','sh000012':'上证国债','sh000852':'中证1000','sh000688':'科创50'};
const PAIRS=[['股债','sh000300','sh000012'],['成长／红利','sz399006','sh000922'],['小盘／大盘','sh000852','sh000300'],['科创／大盘','sh000688','sh000300'],['银行／创业板','sz399986','sz399006']];
const numeric=v=>Number.isFinite(v)&&v>0;
export const local=clock=>Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(clock).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
export const dateOf=c=>{const t=local(c);return [t.year,t.month,t.day].join('-')};
const fraction=v=>BigInt(Math.round(v*1000));
const change=(a,b)=>a!=null&&b!=null?a-b:null;
const ret=(a,b)=>numeric(a)&&numeric(b)?100*(a/b-1):null;
const periods=[1,5,20,60];
const forward=(a)=>[a?.[1],a?.[2]];
const relDirection=a=>!a.every(Number.isFinite)?'unavailable':a.every(x=>x>0)?'strong':a.every(x=>x<0)?'weak':'mixed';
const hintPct=x=>!Number.isFinite(x)?'暂缺':x===0?'0.00%':(x>0?'+':'')+x.toFixed(Math.abs(x)<0.005?4:2)+'%';
export const SECTORS=[['932077','能源'],['932078','原材料'],['932079','工业'],['932080','可选消费'],['932081','主要消费'],['932082','医药卫生'],['932083','金融'],['932084','信息技术'],['932085','通信服务'],['932086','公用事业'],['931775','房地产']];
export const THEMES=[
 ['930713','人工智能','科技成长'],['931865','半导体产业','科技成长'],['930851','云计算与大数据','科技成长'],['931160','通信设备','科技成长'],
 ['H30590','机器人','制造与能源'],['399808','新能源','制造与能源'],['930997','新能源汽车','制造与能源'],['399967','军工','制造与能源'],['931994','电网设备','制造与能源'],
 ['399975','证券公司','金融与材料'],['930606','钢铁','金融与材料'],
 ['931152','创新药','消费医药与农业'],['399997','白酒','消费医药与农业'],['930697','家用电器','消费医药与农业'],['930662','现代农业','消费医药与农业']
];
export const BENCH='000985';
const BOARD_WINDOWS=[1,5,20];
// Display-only comparison: exact exchange sessions, no compressed series or guessed dates.
export function buildRotation(boardData,date){
 const sessions=sessionsThrough(date,21);
 if(sessions.at(-1)!==date||sessions.length!==21)return null;
 const [t20,t10,t5,t3,t1,t0]=[20,10,5,3,1,0].map(k=>sessions.at(-1-k));
 const ends=new Set([t20,t10,t5,t3,t1,t0]);
 const series=(code)=>{
  const points=new Map();
  for(const [d,v] of boardData[code]??[]){
   if(!ends.has(d)||!numeric(v))continue;
   if(!points.has(d))points.set(d,v);
   else if(points.get(d)!==v)points.set(d,null);
  }
  return points;
 };
 const bench=series(BENCH);
 const pair=(a,b,c)=>{
  const pre=a.get(b),post=a.get(c),bp=bench.get(b),bc=bench.get(c);
  const absolute=ret(post,pre);
  let relative=[pre,post,bp,bc].every(numeric)?ret(post/bc,pre/bp):null;
  // Under double precision two exactly matching returns can leave a tiny signed residue.
  if(Number.isFinite(relative)&&Math.abs(relative)<1e-10)relative=0;
  return {absolute,relative};
 };
 const windows={previous:[t10,t5],current:[t5,t0],background:[t20,t0],day:[t1,t0],three:[t3,t0]};
 const rows=SECTORS.map(([code,name])=>{
  const a=series(code);
  return {code,name,...Object.fromEntries(Object.entries(windows).map(([k,[b,c]])=>[k,pair(a,b,c)]))};
 });
 return {date,windows,rows,expected:SECTORS.length};
}
export function buildBoards(data,dates,date,benchmarkSource='中证指数公司'){
 const i=dates.indexOf(date), benchmark=new Map(data[BENCH]??[]);
 const levels=new Map(Object.entries(data).map(([code,rows])=>[code,new Map(rows)]));
 const at=(series,k)=>i>=k?series?.get(dates[i-k]):null;
 const ref=BOARD_WINDOWS.map(k=>ret(at(benchmark,0),at(benchmark,k)));
 const rows=universe=>universe.map(([code,name,group])=>{
  const serie=levels.get(code);
  const r=BOARD_WINDOWS.map(k=>ret(at(serie,0),at(serie,k)));
  const relative=BOARD_WINDOWS.map((k,n)=>Number.isFinite(r[n])&&Number.isFinite(ref[n])?ret(at(serie,0)/at(benchmark,0),at(serie,k)/at(benchmark,k)):null);
  return {code,name,...(group?{group}:{}),r,relative};
 });
 const industries=rows(SECTORS),themes=rows(THEMES);
 const windows=[5,20].map(days=>{
  const n=BOARD_WINDOWS.indexOf(days);
  const matched=industries.filter(row=>Number.isFinite(row.r[n])&&Number.isFinite(row.relative[n]));
  const count=logic=>matched.filter(row=>logic(row.r[n],row.relative[n])).length;
  return {days,covered:matched.length,up:count(a=>a>0),ahead:count((a,b)=>b>0),upAndAhead:count((a,b)=>a>0&&b>0),downAndBehind:count((a,b)=>a<0&&b<0)};
 });
 return {date,benchmark:'中证全指',benchmarkSource,source:'中证指数公司',expected:SECTORS.length,verified:true,benchmarkDate:[...benchmark.keys()].filter(d=>d<=date).sort().at(-1)??null,windows,industries,themes};
}
export function marketEnvironment(equity,bond,relative,industry=null,closeDate=null){
 const eq=forward(equity),rr=forward(relative), values=[...eq,...rr];
 const direction=!values.every(Number.isFinite)?'unavailable':values.every(x=>x>0)?'offense':values.every(x=>x<0)?'defense':'mixed';
 const relativeDirection=relDirection(rr);
 // An unconfigured or incomplete industry universe never affirms a market-wide label.
 const windows=Array.isArray(industry?.windows)?industry.windows:[];
 const expected=industry?.expected;
 const byWindow=Object.fromEntries(windows.map(w=>[w.days,w]));
 const bw=[byWindow[5],byWindow[20]];
 const comparable=industry?.verified===true&&!!closeDate&&industry.date===closeDate&&Number.isInteger(expected)&&expected>0&&bw.every(w=>w&&Number.isInteger(w.covered)&&w.covered>0&&w.covered<=expected&&w.covered/expected>=.8&&[w.upAndAhead,w.downAndBehind].every(n=>Number.isInteger(n)&&n>=0&&n<=w.covered)&&w.upAndAhead+w.downAndBehind<=w.covered);
 const alignThreshold=.6;
 const ok=(key)=>comparable&&bw.every(w=>w[key]/w.covered>=alignThreshold);
 const status=direction==='unavailable'||!comparable?'unconfirmed':direction==='offense'&&ok('upAndAhead')?'offense':direction==='defense'&&ok('downAndBehind')?'defense':'mixed';
 const label=status==='offense'?'偏进攻':status==='defense'?'偏防御':status==='mixed'?'市场分化':'证据不足';
 const headline=status==='offense'?'股票走强，行业上涨有扩散':status==='defense'?'股票走弱，多数行业同步回落':direction==='unavailable'?'宽基或股债数据缺项':direction==='offense'?'宽基与股债偏强，行业尚未印证':direction==='defense'?'宽基与股债偏弱，行业尚未印证':relativeDirection==='weak'?'股票相对国债仍偏弱':relativeDirection==='strong'?'股票相对国债仍占优':'股债方向尚不一致';
 const intervals=rr.map(hintPct).join('／');
 const explanation=direction==='unavailable'?'宽基或股债窗口数据不足，不给全市场方向。':('近 5／20 日股债比值变化 '+intervals+'；宽基绝对变化 '+eq.map(hintPct).join('／')+'。单日变化不改多日判断。');
 const why=!industry?'行业收盘数据未取得':!comparable&&industry.benchmarkDate!==undefined&&industry.benchmarkDate!==closeDate?'中证全指缺少所示日收盘，不能对比行业广度':!comparable?'行业覆盖不足或交易日未对齐':status==='mixed'&&direction==='mixed'?'宽基与股债的两个窗口方向不一致':status==='mixed'?'至少一个窗口的同向行业不足六成':status==='unconfirmed'?'宽基或股债证据暂缺':'行业广度已印证';
 return {status,label,direction,relativeDirection,equity:equity.slice(0,3),bond:bond.slice(0,3),relative:relative.slice(0,3),breadth:{ready:!!comparable,why,expected,windows,alignThreshold},headline,explanation};
}
const datesFor=(data)=>{const rows=['sh000001','sz399001','sh000300'].flatMap(k=>data[k]||[]);return [...new Set((rows.length?rows:Object.values(data).flat()).map(x=>x[0]))].sort();};
export function compute(data,date,quote,clock=new Date(),isSeed=false,notice=[],boardData=null,benchmarkSource,sessionDates=null){
 const maps=Object.fromEntries(Object.keys(SYMS).map(s=>[s,new Map(data[s]||[])]));
 const dates=(sessionDates??datesFor(data)).filter(d=>d<=date);
 const i=dates.indexOf(date), at=(s,j)=>maps[s].get(dates[j]);
 const chartStart=249;
 const historyDates=dates.slice(chartStart,i+1);
 const axisRows=PAIRS.map(([name,a,b])=>{
  const vals=dates.map((_,j)=>{const x=at(a,j),y=at(b,j);return numeric(x)&&numeric(y)?[fraction(x),fraction(y)]:null});
  const ring=vals.map((r,j)=>{
   if(!r||j<249)return null;
   let less=0,tie=0;
   for(let k=j-249;k<=j;k++){const p=vals[k];if(!p)return null; const left=p[0]*r[1],right=r[0]*p[1];if(left<right)less++;else if(left===right)tie++;}
   return (2*less+tie)/5;
  });
  const rr=j=>numeric(at(a,j))&&numeric(at(b,j))?at(a,j)/at(b,j):null;
  const l={name:SYMS[a],r:periods.map(k=>ret(at(a,i),at(a,i-k)))},r={name:SYMS[b],r:periods.map(k=>ret(at(b,i),at(b,i-k)))};
  const relative=periods.map(k=>ret(rr(i),rr(i-k)));
  return {name,value:ring[i]??null,changes:[1,5,20].map(k=>change(ring[i],ring[i-k])),history:ring.slice(chartStart,i+1),ratio:relative.slice(1),relative,left:l,right:r,previousRatio:rr(i-1),legs:[l.r[0],r.r[0]],ring};
 });
 const comp=dates.map((_,j)=>{const v=axisRows.slice(0,4).map(a=>a.ring[j]);return v.every(x=>x!=null)?v.reduce((a,b)=>a+b,0)/4:null});
 const axes=axisRows.map(({ring,...a})=>a);
 if(axes.some(a=>a.value==null))notice=[...notice,'有指数或历史窗口缺值，相关轴暂停计算'];
 const q=quote?.length===2&&quote.every(x=>x.date===date&&numeric(x.amount)&&typeof x.time==='string'&&x.time>='15:00:00')?quote:null;
 const boards=buildBoards(boardData??{},dates,date,benchmarkSource);
 const environment=marketEnvironment(axes[0].left.r,axes[0].right.r,axes[0].relative,boards,date);
 return {boards,date,at:clock.toISOString(),seed:isSeed,notice,environment,turnover:q?q.reduce((a,b)=>a+b.amount,0):null,quoteTimes:q?q.map(x=>x.time):[],composite:{value:comp[i]??null,changes:[1,5,20].map(k=>change(comp[i],comp[i-k])),history:comp.slice(chartStart,i+1)},axes,historyDates,indices:Object.entries(SYMS).map(([s,name])=>({name,r:[1,5,20,60].map(k=>ret(at(s,i),at(s,i-k)))}))};
}
async function getRows(s,imp,signal){
 const url='https://web.ifzq.gtimg.cn/appstock/app/kline/kline?param='+s+',day,,,400';
 const res=await imp(url,{signal});if(!res.ok)throw Error('status '+res.status);const raw=(await res.json()).data?.[s]?.day;
 if(!Array.isArray(raw)||!raw.length)throw Error('empty');return raw.map(r=>[String(r[0]),Number(r[2])]).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r[0])&&numeric(r[1]));
}
async function getAmount(imp,signal){
 const resp=await imp('https://qt.gtimg.cn/q=sh000001,sz399001',{signal});if(!resp.ok)return [];
 return (await resp.text()).split(/\r?\n/).flatMap(line=>{
  const m=line.match(/^v_(sh000001|sz399001)="(.*)";?$/);if(!m)return [];
  const f=m[2].split('~'),t=f[30],amount=Number(f[35]?.split('/')[2]);if(f[2]!==m[1].slice(2)||!/^\d{14}$/.test(t)||!numeric(amount))return [];
  return [{market:m[1].slice(0,2).toUpperCase(),date:t.slice(0,4)+'-'+t.slice(4,6)+'-'+t.slice(6,8),time:t.slice(8,10)+':'+t.slice(10,12)+':'+t.slice(12,14),amount}];
 }).filter((item,_,all)=>all.filter(other=>other.market===item.market).length===1);
}
async function getBoardRows(code,date,imp,signal){
 const endDate=date.replace(/-/g,'');
 const start=new Date(date+'T00:00:00Z');start.setUTCDate(start.getUTCDate()-80);
 const startDate=start.toISOString().slice(0,10).replace(/-/g,'');
 const params=new URLSearchParams({indexCode:code,startDate,endDate});
 const res=await imp('https://www.csindex.com.cn/csindex-home/perf/index-perf?'+params,{signal,headers:{referer:'https://www.csindex.com.cn/','user-agent':'Mozilla/5.0',accept:'application/json'}});
 if(!res.ok)throw Error('board status '+res.status);
 const raw=(await res.json()).data;
 if(!Array.isArray(raw))throw Error('board shape');
 return raw.flatMap(r=>{
  const d=String(r.tradeDate);
  const c=Number(r.close);
  return String(r.indexCode)===code&&/^\d{8}$/.test(d)&&d>=startDate&&d<=endDate&&numeric(c)?[[d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6),c]]:[];
 });
}
let memory=null;
const inflight=new Map();
async function fetchClose(imp,clock){
 const signal=AbortSignal.timeout(6500), boardSignal=AbortSignal.timeout(8500);
 const markets=Object.keys(SYMS);
 const now=local(clock),today=dateOf(clock),cutoff=now.hour<'15'?today:null;
 const boardCodes=[BENCH,...SECTORS.map(([s])=>s),...THEMES.map(([s])=>s)];
 const [parts,quotes,boardParts,benchAlt]=await Promise.all([Promise.allSettled(markets.map(s=>getRows(s,imp,signal))),getAmount(imp,signal).catch(()=>[]),Promise.allSettled(boardCodes.map(s=>getBoardRows(s,today,imp,boardSignal))),getRows('sh000985',imp,signal).catch(()=>[])]);
 const boards=Object.fromEntries(boardParts.flatMap((r,i)=>r.status==='fulfilled'&&r.value.length?[[boardCodes[i],r.value]]:[]));
 const data=Object.fromEntries(parts.flatMap((r,i)=>r.status==='fulfilled'&&r.value.length?[[markets[i],r.value]]:[]));
 const dates=datesFor(data).filter(d=>cutoff?d<cutoff:d<=today);
 const boardDate=dates.at(-1);
 const official=new Map(boards[BENCH]??[]);
 const overlap=benchAlt.filter(([d])=>d<=boardDate&&official.has(d));
 const required=[0,1,5,20].map(k=>dates.at(-1-k)).filter(Boolean);
 let benchmarkSource='中证指数公司';
 if(!official.has(boardDate)&&required.length===4&&required.every(d=>benchAlt.some(r=>r[0]===d))&&overlap.length>=20&&overlap.every(([d,c])=>Math.abs(c-official.get(d))<.011)){
  boards[BENCH]=benchAlt;benchmarkSource='腾讯财经日线（与中证指数历史收盘交叉核对）';
 }
 const weekday=new Date(today+'T12:00:00Z').getUTCDay();
 const missing=markets.filter(s=>!data[s]?.some(r=>r[0]===dates.at(-1)));
 if(dates.length<250)return null;
 const note=[];
 if(now.hour>='15'&&weekday>=1&&weekday<=5&&dates.at(-1)<today)note.push('尚未取得今天的收盘日线，当前显示上一有效交易日');
 if(missing.length)note.push('所示日线缺项：'+missing.map(s=>SYMS[s]).join('、'));
 if(now.hour<'15')note.push('显示最近交易日收盘；不含今日盘中行情');
 const snapshot=compute(data,dates.at(-1),quotes,clock,false,note,boards,benchmarkSource);
 // Do not alter archived snapshot semantics; older archives legitimately lack this display field.
 snapshot.boards.rotation=buildRotation(boards,snapshot.date);
 return snapshot;
}
export default { async fetch(request,env={}){
 const url=new URL(request.url);
 const hdr={'x-content-type-options':'nosniff','referrer-policy':'no-referrer','cache-control':'no-store'};
 if(request.method!=='GET')return new Response(null,{status:405});
 if(url.pathname==='/')return new Response(MARKUP,{headers:{...hdr,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'; object-src 'none'; base-uri 'none'"}});
 if(url.pathname==='/app.js')return new Response(UI,{headers:{...hdr,'content-type':'text/javascript; charset=utf-8'}});
 if(url.pathname!=='/api/close')return new Response(null,{status:404});
 const now=new Date(), parts=local(now), slot=dateOf(now)+(parts.hour<'15'?':preclose':':postclose');
 if(!memory||memory.slot!==slot||Date.now()-memory.saved>=180000){
  if(!inflight.has(slot))inflight.set(slot,fetchClose(fetch,now).then(value=>{const item={saved:Date.now(),value,slot};if(!memory||Date.parse(memory.value.at)<=now.getTime())memory=item;return item;}).finally(()=>inflight.delete(slot)));
  const value=(await inflight.get(slot)).value;if(!value)return Response.json({error:'在线行情暂不可用'},{status:503,headers:hdr});return Response.json(value,{headers:hdr});
 }
 return Response.json(memory.value,{headers:hdr});
}};
