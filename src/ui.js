'use strict';
const q=s=>document.querySelector(s), id=s=>document.getElementById(s);
const labels=['综合温度','股债','成长／红利','大小盘','科创／大盘','银行／创业板'];
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[s]);
const ok=v=>typeof v==='number'&&Number.isFinite(v);
const mag=v=>!ok(v)?'—':Math.abs(v)===0?'0.00':Math.abs(v)<0.005?(Math.abs(v).toFixed(4)==='0.0000'?null:Math.abs(v).toFixed(4)):Math.abs(v).toFixed(2);
const pct=v=>!ok(v)?'—':mag(v)==null?'接近持平':(v>0?'+':v<0?'−':'')+mag(v)+'%';
const val=v=>ok(v)?v.toFixed(1):'—';
const color=v=>!ok(v)||v===0?'':v>0?'u-pos':'u-neg';
const fmt=v=>'<span class="'+color(v)+'">'+pct(v)+'</span>';
const relative=a=>a?.relative??[];
const name=(leg,def)=>leg?.name??def;
let data=null, pane='home', active=3, sectorTab='sector', returnLink=null, request=0;
const pairNames=[['沪深300','上证国债'],['创业板指','中证红利'],['中证1000','沪深300'],['科创50','沪深300'],['中证银行','创业板指']];
const pair=(a,i)=>[name(a?.left,pairNames[i-1]?.[0]??'前端'),name(a?.right,pairNames[i-1]?.[1]??'后端')];
const relation=(l,r,v)=>!ok(v)?l+'与'+r+'强弱待确认':v>0?l+'跑赢'+r:v<0?l+'跑输'+r:l+'与'+r+'持平';
const move=(n,v)=>n+(!ok(v)?'数据暂缺':v>0?'上涨':v<0?'下跌':'持平');
function crossing(a,i){
 const [d,w,m]=relative(a),[l,r]=pair(a,i);
 const title='当日'+relation(l,r,d);
 if(!ok(d))return {title,desc:'缺少同日收盘，不用旧值推断强弱。'};
 const L=a?.left?.r?.[0],R=a?.right?.r?.[0];
 const both=!ok(L)||!ok(R)?'两端实际涨跌暂缺':d===0?'两端当日表现相同':L<0&&R<0?'两者都跌，'+(d>0?l:r)+'跌得较少':L>0&&R>0?'两者都涨，'+(d>0?l:r)+'涨得更多':move(l,L)+'，'+move(r,R);
 const recent=!ok(w)||!ok(m)?'5 日或 20 日对照暂缺':w*m>0?'近 5 日和 20 日，'+(w>0?l:r)+'均占优':w*m<0?'近 5 日'+(w>0?l:r)+'占优，20 日则相反':'近 5 日或 20 日比值持平';
 return {title,desc:both+'。'+recent+'。'};
}
function detailLogic(a,i){
 const [l,r]=pair(a,i),[d,w,m]=relative(a),W=a?.left?.r?.[1],R=a?.right?.r?.[1],M=a?.left?.r?.[2],N=a?.right?.r?.[2];
 const readings=[];
 if([W,R,M,N,w,m].every(ok)){
  const leg=(k,A,B,x)=>{
   const win=x>0?l:r;
   return k+' 日'+l+' '+pct(A)+'、'+r+' '+pct(B)+(x===0?'，两端持平':A<0&&B<0?'，'+win+'只是跌得少':A>0&&B>0?'，'+win+'涨幅更大':'，'+win+'占优');
  };
  readings.push(['两端表现',leg(5,W,R,w)+'；'+leg(20,M,N,m)+'。']);
  const win=w>0?l:r,lose=w>0?r:l;
  const frames=w*m>0?win+'在两个窗口都跑赢'+lose+'。'+(ok(d)&&w*d<0?'当日方向相反，暂不足以推翻多日结果。':'这两个窗口有重叠，不是两份独立证据。'):w*m<0?win+'近 5 日占优，但 20 日仍落后于'+lose+'。短期改善还没有扭转较长窗口的排序。':'至少一个窗口持平，不能说一方持续占优。';
  const scope=[null,'股债只比较两类指数的表现，不能据此判定资金流向。','这里用创业板指和中证红利代表两种风格，行业构成也会影响差异。','只代表这两组样本的规模差异，不等同于所有小盘股与大盘股。','科创板的行业集中度会影响比较，不代表所有成长股。','这里只看银行与创业板的对照，不把银行优势直接当成全市场防御。'][i];
  readings.push(['怎样理解',frames+scope]);
  const next=w===0?'先看 5 日比值能否脱离持平，再看方向是否与 20 日一致。':w*m>0?'若 5 日和 20 日仍由'+win+'跑赢，且其自身两个窗口都上涨，才同时具备相对与绝对强势。若 5 日改由'+lose+'跑赢，双窗口领先就不再成立。':m===0?'20 日目前持平。若后续 '+win+' 在 20 日也开始跑赢，且其自身 5 日上涨，短期优势才得到更长窗口支持；若 5 日不再跑赢，短期优势就消失。':'若 20 日也改由'+win+'跑赢，且其自身 5 日上涨，短期优势才有更长窗口的支持。若 5 日不再跑赢，这一优势就已消失。';
  readings.push(['下次收盘看',next]);
 }else readings.push(['证据不足','5 日或 20 日对照不完整，不能判断相对优势是否延续。等两个窗口恢复后，再核对跑赢的一方是上涨还是仅仅少跌。']);
 if(ok(a?.value)){
  const pos=a.value,where=pos<25?'偏低':pos>75?'偏高':'处于中段';
  readings.splice(Math.max(0,readings.length-1),0,['历史位置',l+'与'+r+'的比值在近 250 个交易日中'+where+'（分位 '+val(pos)+'）。'+(pos<25&&w>0?'短期跑赢并不意味着比值已回到历史中位。':pos>75&&w<0?'短期回落与历史高位可以同时出现。':'这是历史相对位置，不是反转概率。')]);
 }
 return '<div class="reading">'+readings.map(([title,line])=>'<p'+(title==='下次收盘看'?' class="next"':'')+'><b>'+title+'</b>'+esc(line)+'</p>').join('')+'</div>';
}
function marketStatus(e){
 const w=e.equity?.[1],m=e.equity?.[2],a=e.relative?.[1],b=e.relative?.[2];
 const missing=![w,m,a,b].every(ok)||!e.direction||e.direction==='unavailable';
 const incomplete=missing||!e.breadth?.ready;
 const strong=e.status==='offense',weak=e.status==='defense';
 const grade=incomplete?'证据不齐':strong||weak?'行业广度印证':'证据已达覆盖要求';
 const kind=incomplete?'missing':strong||weak?'confirmed':'mixed';
 const result=(headline,reason)=>({headline,badge:grade,kind,reason});
 if(missing)return result('市场方向暂不能判断','沪深300或股债比值缺少 5 日、20 日数据，无法区分短期变化和多日趋势。'+(!e.breadth?.ready?(e.breadth?.why??'行业收盘暂缺')+'。':''));
 const eq=w>0&&m>0?'沪深300近 5 日和 20 日都上涨':w<0&&m<0?'沪深300近 5 日和 20 日都下跌':'沪深300近 5 日'+(w>0?'上涨':w<0?'下跌':'持平')+'，20 日'+(m>0?'上涨':m<0?'下跌':'持平');
 const relativeText=a>0&&b>0?'两个窗口都跑赢上证国债':a<0&&b<0?'两个窗口都跑输上证国债':'与上证国债相比，5 日和 20 日没有一致的强弱方向';
 const first=eq+'，'+relativeText+'。';
 const head=a<0&&b<0?'沪深300弱于上证国债':a>0&&b>0?'沪深300强于上证国债':'股债强弱随窗口而变';
 if(incomplete)return result('市场待确认，'+head,first+(e.breadth?.why??'行业数据不足')+'，不能判断这种表现是否普遍。');
 if(strong||weak)return result(strong?'市场偏进攻，上涨有行业支持':'市场偏防御，下跌波及多数行业',first+'两个窗口都有至少六成可比行业'+(strong?'上涨且跑赢':'下跌且跑输')+'中证全指，说明这种表现不只体现在沪深300上。');
 const tail=e.direction!=='mixed'?'但并非两个窗口都有六成可比行业同步'+(e.direction==='offense'?'上涨并跑赢':'下跌并跑输')+'中证全指，不能当成普遍趋势。':w<0&&m>0?'近 5 个交易日走弱，但近 20 日累计仍为正，不能把短期走弱理解成全市场持续下跌。':w>0&&m<0?'近 5 个交易日上涨，但近 20 日累计仍为负，不能据此认定全面转强。':w>0&&m>0?'指数上涨不等于股票相对国债也持续占优。':w<0&&m<0?'相对表现和绝对下跌要分开看，跌得少不等于上涨。':'仅凭这些数据还看不出一致的市场方向。';
 return result('市场分化，'+head,first+tail);
}
function boardReading(theme=false){
 const b=data.boards, aligned=b?.date===data.date;
 const segments=aligned?(theme?b.themes:b.industries)??[]:[];
 const comparable=segments.filter(x=>[x.r?.[1],x.r?.[2],x.relative?.[1],x.relative?.[2]].every(ok));
 const base=b?.benchmark?.name??b?.benchmark??'中证全指';
 const kind=theme?'主题':'行业';
 const empty={headline:kind+'强弱暂不能比较',reason:'需要同一收盘日的 5 日、20 日数据和'+base+'作对照。缺项不按零涨跌计算。',detail:'',summary:''};
 if(!aligned)return empty;
 if(theme){
  if(!comparable.length)return empty;
  const leader=[...comparable].sort((a,b)=>b.relative[1]-a.relative[1])[0];
  const ties=comparable.filter(t=>t.relative[1]===leader.relative[1]);
  const [r5,r20]=leader.relative.slice(1),nm=leader.name;
  const coverage='观察名单中，'+comparable.length+'／'+segments.length+' 个主题可同时比较两个窗口。';
  const title=r5<0?'近 5 日可比主题均跑输'+base:r5===0?'近 5 日可比主题均未跑赢'+base:ties.length>1?'近 5 日有 '+ties.length+' 个主题并列相对领先':nm+'近 5 日跑赢'+base+(r20>0?'，近 20 日也跑赢':'');
  const compare=nm+'近 5 日'+'涨跌 '+pct(leader.r[1])+'，相对'+base+'的比值变化为 '+pct(r5)+'；20 日比值变化为 '+pct(r20)+'。';
  const rotation=comparable.filter(x=>x.relative[1]>0&&x.relative[2]>0), bounce=comparable.filter(x=>x.relative[1]>0&&x.relative[2]<0), fading=comparable.filter(x=>x.relative[1]<0&&x.relative[2]>0);
  const pick=(arr,prefix)=>arr.length?prefix+arr.slice(0,2).map(x=>x.name).join('、')+(arr.length>2?'等 '+arr.length+' 个':'')+'。':'';
  const read=pick(rotation,'两个窗口均跑赢：')+pick(bounce,'5 日跑赢、20 日仍落后：')+pick(fading,'5 日落后、20 日仍领先：');
  return {headline:title,reason:coverage+compare,summary:title+'。',detail:read+(r5>0&&leader.r[1]<=0?'相对领先可能只是跌得较少。':'')+'下次看 5 日领先的主题能否同时保持自身上涨、20 日跑赢。成分可能重叠，不能当成多份市场走强的证据。'};
 }
 const [w,m]=[5,20].map(n=>b.windows?.find(x=>x.days===n));
 if(![w,m].every(x=>x?.covered>0&&[x.up,x.ahead].every(Number.isInteger)))return empty;
 const comparableWindows=data.environment?.breadth?.ready===true;
 const ratio=x=>x.up/x.covered;
 const majority=ratio(w)>.5, longer=ratio(m)>.5;
 const title=!comparableWindows?'行业覆盖不足，暂不判断扩散':majority&&longer?'近 5 日和 20 日，多数行业上涨':!majority&&longer?'20 日多数行业上涨，近 5 日未过半':majority&&!longer?'近 5 日多数行业上涨，20 日未过半':'近 5 日和 20 日，上涨行业均未过半';
 const reason='近 5 日有 '+w.up+'／'+w.covered+' 个行业上涨，'+w.ahead+' 个跑赢'+base+'；近 20 日有 '+m.up+'／'+m.covered+' 个上涨，'+m.ahead+' 个跑赢。';
 const winners=comparable.filter(x=>x.relative[1]>0&&x.relative[2]>0).sort((a,b)=>b.relative[1]-a.relative[1]);
 const example=comparable.find(x=>x.relative[1]>0&&x.r[1]<0);
 const info=example?'例如，'+example.name+'近 5 日涨跌 '+pct(example.r[1])+'，却跑赢了'+base+'。':'跑赢基准只说明相对更强，不一定上涨。';
 const enough=[w,m].every(x=>Number.isInteger(x.upAndAhead)&&Number.isInteger(x.downAndBehind));
 const threshold=data.environment?.breadth?.alignThreshold??.6;
 const required=win=>Math.ceil(threshold*win.covered);
 const gap=(win,actual)=>actual>=required(win)?'达线':'差 '+(required(win)-actual)+' 个';
 const watch=enough?'同时上涨并跑赢：5 日 '+w.upAndAhead+'／'+w.covered+'，20 日 '+m.upAndAhead+'／'+m.covered+'；同时下跌并跑输：分别 '+w.downAndBehind+'／'+w.covered+' 和 '+m.downAndBehind+'／'+m.covered+'。':'';
 const cutoff=enough?'行业印证要求每个窗口至少 '+Math.round(threshold*100)+'% 同向（5 日至少 '+required(w)+' 个，20 日至少 '+required(m)+' 个）。按上涨并跑赢计，5 日'+gap(w,w.upAndAhead)+'、20 日'+gap(m,m.upAndAhead)+'。即使达到行业门槛，也还要看沪深300和股债是否同向。':'';
 return {headline:title,reason,summary:title+'。',detail:!comparableWindows?'覆盖不足时只描述有效样本，不把缺项视作下跌。':info+(winners.length?'两段都跑赢的行业包括'+winners.slice(0,3).map(x=>x.name).join('、')+'。':'')+watch+cutoff};
}
function row(v){return '<div class="metagrid" aria-label="指数比值变化">'+['当日','5 日','20 日'].map((x,i)=>'<div><small>'+x+'比值变化</small><b>'+fmt(v[i])+'</b></div>').join('')+'</div>'}
function table(headers,rows,format=fmt){
 return '<thead><tr>'+headers.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(x=>'<tr><th scope="row">'+esc(x.name)+(x.notes?.length?'<span class="roster-reasons">'+x.notes.map(v=>'<span>'+esc(v)+'</span>').join('')+'</span>':'')+'</th>'+headers.slice(1).map((_,i)=>'<td>'+format(x.r?.[i],i)+'</td>').join('')+'</tr>').join('')+'</tbody>';
}
function meter(value){
 if(!ok(value))return '<p class="ux-meter">250 日历史分位暂缺</p>';
 const position=Math.max(0,Math.min(100,value));
 return '<div class="ux-meter"><div class="u-row"><span>250 日历史分位</span><strong>'+val(value)+' / 100</strong></div><div class="u-scale" aria-hidden="true" style="--temperature:'+position+'%"><i></i></div></div>';
}
function setStatus(message,state='neutral'){id('status').textContent=message;id('status').setAttribute('data-state',state);}
function homeCard(i){const a=data.axes?.[i-1],t=crossing(a,i);return '<article class="u-panel"><div class="u-muted axis-label">'+labels[i]+'</div><h3 class="secondary-head">'+esc(t.title)+'</h3><p class="explain">'+esc(t.desc)+'</p>'+row(relative(a))+meter(a?.value)+'<button data-jump="'+i+'" type="button">核对两端与走势</button></article>'}
function render(){
 const e=data.environment??{},industryNote=boardReading(),themeNote=boardReading(true);
 id('sourceDate').textContent='行情日期：'+data.date+' 收盘 · '+(data.seed?'历史备份':'腾讯财经日线');
 const checked=data.at?new Date(data.at):null;
 id('checkedAt').textContent=checked&&Number.isFinite(checked.getTime())?'最近取数检查：'+new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(checked)+'（北京时间）':'';
 setStatus((data.notice??[]).join('；'));
 id('turnover').textContent=ok(data.turnover)?'沪深成交 '+(data.turnover/1e12).toFixed(2)+' 万亿元':(data.marketTurnover?['sh','sz'].map((m,i)=>ok(data.marketTurnover[m]?.amount)?(['沪','深'][i]+' '+(data.marketTurnover[m].amount/1e12).toFixed(2)+' 万亿元'):(['沪','深'][i]+'市暂缺')).join('／'):'同日沪深成交额暂缺');
 const market=marketStatus(e);
 id('verdict').textContent=market.headline;
 id('regimeBadge').hidden=false;id('regimeBadge').textContent=market.badge;id('regimeBadge').setAttribute('data-state',market.kind);
 id('regimeText').textContent=market.reason;
 id('regimeMatrix').innerHTML=table(['核心证据','5 日','20 日'],[{name:'沪深300 · 绝对涨跌',r:e.equity?.slice(1)},{name:'股债比值 · 相对涨跌',r:e.relative?.slice(1)}]);
 const parts=[['股票宽基',e.equity],['国债',e.bond],['股债比值',e.relative]];
 id('regimeReasons').innerHTML='<li>'+esc(e.explanation??'')+'</li>'+parts.map(([n,x])=>'<li>'+n+' · 所示日 '+fmt(x?.[0])+' ／ 5 日 '+fmt(x?.[1])+' ／ 20 日 '+fmt(x?.[2])+'</li>').join('')+'<li>'+esc(e.breadth?.why??'行业广度尚未接入')+'</li>';
 id('homeCards').innerHTML=rotationHome()+'<h2 class="cards-subhead">股票内部风格</h2><div class="ux-paired">'+[3,2].map(homeCard).join('')+'</div><h2 class="cards-subhead">跨资产对照</h2>'+homeCard(1);
 id('compNote').textContent='历史参考 · 原综合温度 '+val(data.composite?.value)+' ／ 100';
 id('indices').innerHTML=table(['指数','所示日','5 日','20 日','60 日'],data.indices??[]);
 id('sizeDay').innerHTML=fmt(relative(data.axes?.[2])[0]);id('growthDay').innerHTML=fmt(relative(data.axes?.[1])[0]);
 id('brief').textContent=data.date+' A 股收盘｜预览\n'+market.headline+'。'+market.reason+'\n'+industryNote.headline+'。'+industryNote.reason+themeNote.summary+'\n'+[3,2,1].map(i=>labels[i]+'：'+crossing(data.axes?.[i-1],i).title+'，相对变化 '+pct(relative(data.axes?.[i-1])[0])).join('；')+'。\n'+id('turnover').textContent+'。来源：腾讯财经、中证指数公司，可能延迟。'+(data.seed?' 备份快照。':'');
 if(pane==='lens')show(active,false);
}
function show(i,focusEvidence){
 if(!data)return;
 const sector=i==='sector';pane='lens';active=i;id('home').hidden=true;id('lens').hidden=false;
 id('homeTab').setAttribute('aria-pressed','false');id('lensTab').setAttribute('aria-pressed','true');
 id('lensHeading').textContent=sector?'行业／概念':labels[i]+'证据';
 document.querySelectorAll('[data-layer]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layer===(sector?'sector':i===1?'asset':i===0?'':'style'))));
 id('styleAxes').hidden=sector||i<2;id('sector').hidden=!sector;id('chart').hidden=sector;id('evidence').hidden=sector;
 for(const b of id('styleAxes').querySelectorAll('[data-jump]'))b.setAttribute('aria-pressed',String(Number(b.dataset.jump)===i));
 if(sector){industry(sectorTab);if(focusEvidence){id('lensHeading').focus({preventScroll:true});id('lensHeading').scrollIntoView({block:'start'});}return;}
 id('chartTitle').textContent=labels[i]+' · 温度走势';
 if(i===0){id('evidenceBody').innerHTML='<strong>历史口径 · 原综合温度 '+val(data.composite?.value)+'</strong><p class="caption">只用于延续历史对照，不合成当前市场环境判断。</p>'; }
 else{
  const a=data.axes?.[i-1],t=crossing(a,i);
  id('evidenceBody').innerHTML='<h3>'+esc(t.title)+'</h3><p class="explain">'+esc(t.desc)+'</p>'+row(relative(a))+meter(a?.value)+(i===5?'<p class="caption">防御轴单列，不计入原综合</p>':'')+detailLogic(a,i)+'<details class="ux-evidence" open><summary>两端实际涨跌</summary><div class="table-wrap"><table class="ui-index">'+table(['指数','所示日','5 日','20 日','60 日'],[a?.left??{name:'前者'},a?.right??{name:'后者'}])+'</table></div><p class="caption">相对涨跌与两端实际收益不同；温度只表示历史位置。</p></details>';
 }
 resetChart();
 if(focusEvidence){const dest=id('lensHeading');dest.focus({preventScroll:true});dest.scrollIntoView({block:'start'});}
}
// Chart/board headlines suppress values that round to zero at the displayed precision.
const rotationSign=v=>!ok(v)?null:Math.sign(Number(v.toFixed(2)));
const rotationFmt=v=>ok(v)&&v!==0&&rotationSign(v)===0?'近乎持平':fmt(v);
const rotationQualified=w=>w.absolute>0&&w.relative>0;
function rotationMembers(samples){
 // Counts can still be computed without identities, but those rows cannot support a membership claim.
 if(!samples.every(r=>typeof r.code==='string'&&r.code&&typeof r.name==='string'&&r.name.trim())||new Set(samples.map(r=>r.code)).size!==samples.length)return null;
 const sortBy=(k)=>(a,b)=>b[k].relative-a[k].relative||(a.code<b.code?-1:a.code>b.code?1:0);
 const joined=samples.filter(r=>!rotationQualified(r.previous)&&rotationQualified(r.current)).sort(sortBy('current'));
 const departed=samples.filter(r=>rotationQualified(r.previous)&&!rotationQualified(r.current)).sort(sortBy('previous'));
 return {joined,departed};
}
function rotationRead(){
 const rot=data?.boards?.rotation;
 if(!rot||rot.date!==data.date||data.boards.date!==data.date||!Array.isArray(rot.rows)||!Number.isInteger(rot.expected)||rot.expected<=0)return null;
 const has=(r,k)=>ok(r[k]?.absolute)&&ok(r[k]?.relative);
 const samples=rot.rows.filter(r=>has(r,'previous')&&has(r,'current'));
 // 9 of the fixed 11 is the smallest common sample that meets the 80% display gate.
 const ready=samples.length>=Math.ceil(rot.expected*0.8);
 if(!ready)return {rot,samples,ready};
 const present=(k,p)=>samples.filter(x=>p(x[k])).length;
 const spread=[['跑赢',['previous','current'].map(k=>present(k,x=>x.relative>0))],['上涨且跑赢',['previous','current'].map(k=>present(k,rotationQualified))]];
 const prev=r=>r.previous.relative, curr=r=>r.current.relative, long=r=>r.background?.relative;
 const highest=(a,b)=>curr(b)-curr(a);
 const weakest=(a,b)=>long(a)-long(b);
 const cooled=(a,b)=>(prev(b)-curr(b))-(prev(a)-curr(a));
 const groups=[
  ['up','新转强',samples.filter(r=>prev(r)<=0&&rotationSign(curr(r))>0).sort(highest),'前窗未跑赢，本窗相对翻正，不代表趋势已确认'],
  ['both','持续领先',samples.filter(r=>rotationSign(prev(r))>0&&rotationSign(curr(r))>0).sort(highest),'前后两窗都跑赢'],
  ['weak','持续弱',samples.filter(r=>rotationSign(prev(r))<0&&rotationSign(curr(r))<0&&rotationSign(long(r))<0).sort(weakest),'前后两窗及近 20 日都跑输'],
  ['cool','降温',samples.filter(r=>rotationSign(prev(r))>0&&curr(r)<=0).sort(cooled),'前窗跑赢，本窗未跑赢']
 ];
 const fast=rot.rows.filter(r=>has(r,'day')&&has(r,'three')&&has(r,'current'));
 const early=fast.filter(r=>r.day.relative>0&&r.three.relative>0&&curr(r)<=0).sort((a,b)=>b.three.relative-a.three.relative);
 const longWeak=rot.rows.filter(r=>has(r,'background')&&rotationSign(r.background.relative)<0).sort(weakest);
 return {rot,samples,ready,spread,members:rotationMembers(samples),groups,fast,early,longWeak};
}
function rotationSummary(s){
 const [[,[oldAhead,ahead]],[,[oldBoth,both]]]=s.spread;
 const changed=ahead===oldAhead?'跑赢行业数不变':ahead>oldAhead?'跑赢行业变多':'跑赢行业变少';
 const joint=both===oldBoth?'既上涨又跑赢的行业仍是 '+both+' 个':'既上涨又跑赢的行业由 '+oldBoth+' 个变为 '+both+' 个';
 return changed+'，'+joint+'。';
}
function rotationDirection(r){
 const a=r.current.absolute, b=r.current.relative;
 if(rotationSign(b)>0){
  if(a<0)return '本窗仍跌，只是跌得少';
  if(a===0)return '本窗持平，但跑赢';
  return '本窗上涨并跑赢';
 }
 if(rotationSign(b)<0){
  if(a>0)return '本窗上涨，但跑输';
  if(a===0)return '本窗持平，但跑输';
  return '本窗下跌并跑输';
 }
 return '本窗相对表现'+(b===0?'持平':'近乎持平');
}
function rotationRosterReason(row){
 const sign=(v,relative)=>v>0?(relative?'跑赢':'上涨'):v<0?(relative?'跑输':'下跌'):'持平';
 return [['absolute','绝对'],['relative','相对']].flatMap(([key,label])=>{
  const a=row.previous[key], b=row.current[key];
  if((a>0)===(b>0))return [];
  const relative=key==='relative';
  return [label+'：'+sign(a,relative)+'转为'+sign(b,relative)];
 });
}
function rotationRosterFmt(v,i){
 if(!ok(v)||mag(v)!==null)return fmt(v);
 const hint=i%2===0?(v>0?'微涨':'微跌'):(v>0?'微幅跑赢':'微幅跑输');
 return '<span class="'+color(v)+'">接近持平（'+hint+'）</span>';
}
function rotationMembersView(s,detail){
 const m=s.members;
 if(!m)return detail?'<p class="caption rotation-members">只核到共同样本的计数，暂不能确认成员名单。</p>':'';
 const [before,after]=s.spread[1][1];
 if(!m.joined.length&&!m.departed.length)return detail?'<p class="caption rotation-members">'+(after?'两窗达标名单一致。':'两窗均无上涨且跑赢的行业。')+'</p>':'';
 const moves=[['进入',m.joined],['退出',m.departed]];
 const line=(label,list,limit)=>list.length?'<p><strong>'+label+' '+list.length+' 个：</strong>'+list.slice(0,limit).map(r=>esc(r.name)).join('、')+(list.length>limit?'等':'')+'</p>':'';
 if(!detail)return '<div class="rotation-members" aria-label="上涨且跑赢名单变化"><span class="members-label">达标名单</span>'+moves.map(([label,list])=>line(label,list,2)).join('')+'</div>';
 const entries=moves.flatMap(([label,list])=>list.map(r=>({name:label+'｜'+r.name,notes:rotationRosterReason(r),r:[r.previous.absolute,r.previous.relative,r.current.absolute,r.current.relative]})));
 return '<details class="rotation-roster"><summary>展开上涨且跑赢名单变化（进入 '+m.joined.length+'，退出 '+m.departed.length+'）</summary>'+
 '<p class="caption">共同样本 '+s.samples.length+'／'+s.rot.expected+'，前一窗 '+before+' 个、本窗 '+after+' 个。行内标注只说明哪项跨过达标线。绝对是指数涨跌，相对是与中证全指的比值变化；两项都严格大于零才达标，精确为零是持平。接近零按原值的正负判断。这里不是资金进出。</p>'+
 '<div class="table-wrap"><table class="ui-index" aria-label="上涨且跑赢名单进入和退出">'+table(['行业','前窗涨跌','前窗相对','本窗涨跌','本窗相对'],entries,rotationRosterFmt)+'</table></div></details>';
}
function rotationSpread(s,detail=false){
 return '<div class="rotation-spread"><div class="rotation-spread-head"><strong>强势有没有扩散</strong><span class="caption">两窗用同一批 '+s.samples.length+' 个行业（共 '+count(s.rot.expected)+' 个）</span></div><div class="rotation-spread-values">'+s.spread.map(([n,v])=>'<div><span>'+n+'</span><b>'+v[0]+' <span aria-hidden="true">→</span><span class="sr-only">到</span> '+v[1]+'</b></div>').join('')+'</div><p class="caption">前一个 5 日 → 近 5 日。单纯跑赢也可能只是跌得少。</p>'+rotationMembersView(s,detail)+'</div>';
}
function rotationItems(s,showAll){
 return s.groups.filter(([, , l])=>l.length).map(([k,label,list,rule])=>{
  const top=list[0], cells=(r)=>[
   '<strong>'+esc(r.name)+'</strong>',
   '<div class="rotation-pair"><span>'+rotationFmt(r.previous.relative)+'</span><span aria-hidden="true">→</span><span class="sr-only">到</span><span>'+rotationFmt(r.current.relative)+'</span></div>',
   '<p class="rotation-direction caption">'+rotationDirection(r)+'</p>',
   '<p class="caption">近 20 日 '+rotationFmt(r.background?.relative)+'</p>'
  ].join('');
  return '<article class="rotation-tile" data-move="'+k+'"><p class="rotation-label">'+label+(list.length>1&&!showAll?' <span>· '+list.length+' 个</span>':'')+'</p>'+
   (showAll?'<p class="caption">'+rule+'。</p>':'')+(showAll?list:[top]).map(r=>'<div class="rotation-result">'+cells(r)+'</div>').join('')+'</article>';
 }).join('')||'<p class="caption">可比样本里未出现这四类变化，不凑名单。</p>';
}
function rotationBackground(s){
 const x=s.longWeak.slice(0,3);
 return x.length?'<p class="rotation-background caption"><strong>20 日仍跑输：</strong>'+x.map(r=>esc(r.name)+' '+fmt(r.background.relative)).join('、')+(s.longWeak.length>x.length?'等 '+s.longWeak.length+' 个行业':'')+'。这不等于前后两个 5 日都弱。</p>':'';
}
function rotationCoverage(s){return '齐备 '+s.samples.length+'/'+s.rot.expected+'，暂不下整体结论';}
function rotationHome(){
 const s=rotationRead();
 if(!s){
  const reading=boardReading();
  return '<section class="u-panel rotation-panel"><div class="u-muted axis-label">行业轮动</div><h2>'+esc(reading.headline)+'</h2><p class="explain">相邻两个 5 日窗口暂无法对齐；不据此判断领跑变化。</p><button type="button" data-jump="sector" data-sector-default="sector">看行业与概念</button></section>';
 }
 if(!s.ready)return '<section class="u-panel rotation-panel" aria-label="行业轮动总览"><div class="u-muted axis-label">行业轮动</div><h2>'+rotationCoverage(s)+'</h2><p class="explain">共同有效行业未达到 80%；不比较整体领跑名单或扩散方向。</p><button type="button" data-jump="sector" data-sector-default="sector">看可核对的行业数据</button></section>';
 const fresh=s.groups[0][2][0], leading=s.groups[1][2][0], cool=s.groups[3][2][0];
 const title=(fresh&&cool?[fresh.name+'转强',cool.name+'降温']:[fresh?fresh.name+'转强':'',leading?leading.name+'继续领先':cool?cool.name+'降温':'']).filter(Boolean).join('，')||'近 5 日行业强弱对照';
 return '<section class="u-panel rotation-panel" aria-label="行业轮动总览"><div class="u-muted axis-label">行业轮动</div><h2>'+esc(title)+'</h2><p class="explain">'+rotationSummary(s)+'</p><p class="caption">相对中证全指，前后两个 5 日窗口不重叠。转强不代表趋势已确认。</p><div class="rotation-cards">'+rotationItems(s,false)+'</div>'+rotationSpread(s)+rotationBackground(s)+'<button type="button" data-jump="sector" data-sector-default="sector">看行业与概念</button></section>';
}
function rotationDetails(){
 const s=rotationRead();
 if(!s)return '<p class="caption">相邻两个 5 日窗口暂无法对齐。当前 5／20 日对照仍按下方数据展示。</p>';
 const showDate=x=>esc(x);
 const [a,b]=s.rot.windows.previous,[,c]=s.rot.windows.current,[d]=s.rot.windows.background;
 const period='前窗 '+showDate(a)+' 至 '+showDate(b)+'；本窗 '+showDate(b)+' 至 '+showDate(c)+'；20 日背景起点 '+showDate(d)+'。两个 5 日窗共用一个边界收盘，不重复计算涨跌。';
 if(!s.ready){
  const columns=['previous','current','background'];
  const known=s.rot.rows.filter(r=>columns.some(k=>ok(r[k]?.relative))).map(r=>({name:r.name,r:columns.map(k=>r[k]?.relative??null)}));
  return '<div class="rotation-detail"><h3>'+rotationCoverage(s)+'</h3><p class="explain">共同有效行业未达到 80%。这里只列能和中证全指核对的单行业数据；缺项不是跑输，也不用其他日期替代。</p><p class="caption rotation-dates">'+period+'</p>'+
   (known.length?'<div class="table-wrap"><table class="ui-index" aria-label="本日可核对行业事实">'+table(['行业','前 5 日相对','近 5 日相对','20 日相对'],known)+'</table></div>':'<p class="caption">没有可与基准对齐的单行业数据。</p>')+'</div>';
 }
 const hints=!s.fast.length?'没有行业的 1、3、5 日比较能对齐。':!s.early.length?'有 '+s.fast.length+' 个行业可比较；未见 1 日、3 日都跑赢且 5 日尚未跑赢的行业。':'有 '+s.fast.length+' 个行业可比较；'+s.early.length+' 个符合样机条件。';
 return '<div class="rotation-detail"><h3>领跑名单怎么变</h3><p class="explain">数值均为行业指数相对中证全指的比值变化，不等于资金流向；缺少同日收盘不补旧值。计数按实际涨跌；接近到两位小数为零的相对变化不作为领跑标题。</p><p class="caption rotation-dates">'+period+'</p><div class="rotation-cards rotation-all">'+rotationItems(s,true)+'</div>'+rotationSpread(s,true)+rotationBackground(s)+'<details class="rotation-fast"><summary>1／3 日观察样机 · 未经验证</summary><p class="explain">筛出 1 日和 3 日都跑赢、但 5 日尚未跑赢的行业。窗口重叠，不是两个独立确认；不参与正式状态，也不触发提醒。</p><p class="caption">'+hints+'</p>'+
  (s.early.length?'<div class="table-wrap"><table class="ui-index" aria-label="行业快观察样机">'+table(['行业','1 日相对','3 日相对','5 日相对'],s.early.map(x=>({name:x.name,r:[x.day.relative,x.three.relative,x.current.relative]})))+'</table></div>':'')+'</details></div>';
}
function sectorWindows(board){
 const windows=board?.date===data?.date&&Array.isArray(board?.windows)?board.windows:[];
 const expected=data?.environment?.breadth?.expected??board?.expected??11;
 if(!windows.length)return '<p class="caption">'+esc(data?.environment?.breadth?.why??'同日行业广度暂缺')+'</p>';
 return windows.filter(w=>w.days===5||w.days===20).map(w=>'<article><strong>'+w.days+' 日 · 覆盖 '+count(w.covered)+'／'+count(expected)+'</strong><p class="caption">上涨 '+count(w.covered?w.up:null)+' · 跑赢 '+count(w.covered?w.ahead:null)+'</p></article>').join('');
}
function count(v){return Number.isInteger(v)&&v>=0?v:'—';}
let currentGroup='';
function industry(tab){
 sectorTab=tab;
 document.querySelectorAll('[data-sector]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sector===tab)));
 const theme=tab==='theme', board=data?.boards, same=board?.date===data?.date,rows=(same?(theme?board?.themes:board?.industries):null)??[];
 const benchmark=String(board?.benchmark?.name??board?.benchmark??'中证全指');
 const source=String(board?.source?.name??board?.source??'');
 const reading=boardReading(theme);
 const groups=[...new Set(rows.map(x=>x.group).filter(Boolean))];
 const filter=id('themeGroup');
 if(theme&&currentGroup&&!groups.includes(currentGroup))currentGroup='';
 id('themeControl').hidden=!theme||!groups.length;
 if(theme){
  filter.innerHTML='<option value="">全部分类</option>'+groups.map(g=>'<option value="'+esc(g)+'">'+esc(g)+'</option>').join('');
  filter.value=currentGroup;
 }
 const shown=theme&&currentGroup?rows.filter(x=>x.group===currentGroup):rows;
 id('rotationEvidence').innerHTML=theme?'':rotationDetails();
 id('sectorVerdict').innerHTML='<h3>'+esc(reading.headline)+'</h3><p class="audit-line">'+esc(reading.reason)+'</p>'+(reading.detail?'<p class="explain">'+esc(reading.detail)+'</p>':'')+(theme?'<p class="caption">名单固定选取有中证指数日线的代表性主题与细分行业，覆盖四类方向，不因短期涨跌换样本。结论只比较两个窗口数据齐备的项目；筛选只改变下表。</p>':'');
 const ordered=[...shown].sort((a,b)=>(ok(b.relative?.[1])?b.relative[1]:-Infinity)-(ok(a.relative?.[1])?a.relative[1]:-Infinity));
 const intro=theme?'代表性主题与细分行业，非全市场概念榜；成分可能重叠，不计入市场广度。相对表现对照'+benchmark+'。':'固定行业对照'+benchmark+'。跑赢不等于上涨；缺数不补旧值。按 5 日相对涨跌排序。';
 id('sectorText').textContent=intro+(same&&source?' 来源：'+source+' · '+board.date+' 收盘。'+(board.benchmarkSource&&board.benchmarkSource!==source?' 基准来源：'+board.benchmarkSource+'。':''):'')+(!ordered.some(x=>x.r?.some(ok))?(theme?' 当前主题收盘数据暂缺。':' 当前行业收盘数据暂缺。'):'');
 id('sectorWindows').innerHTML=theme?'':sectorWindows(board);
 id('boardRows').innerHTML=ordered.length?'<table class="ui-index" aria-label="'+(theme?'主题':'行业')+'涨跌与相对表现">'+table([theme?'主题指数':'行业','5 日涨跌','5 日相对','20 日涨跌','20 日相对'],ordered.map(x=>({name:x.name,r:[x.r?.[1],x.relative?.[1],x.r?.[2],x.relative?.[2]]})))+'</table>':'';
}
function resetChart(){const count=Math.min(history().length,id('span').value==='all'?Infinity:Number(id('span').value));id('range').max=String(Math.max(0,count-1));id('range').value=id('range').max;draw();}
function history(){return ((active===0?data?.composite:data?.axes?.[active-1])?.history)??[];}
function draw(){
 const svg=id('trend'),hist=history(), dates=data?.historyDates??[],slider=id('range');if(!hist.length||dates.length!==hist.length){svg.replaceChildren();id('chartValue').textContent='历史暂缺';slider.disabled=true;id('start').textContent='';id('end').textContent='';return;}
 const n=Math.min(hist.length,id('span').value==='all'?Infinity:Number(id('span').value)), i=Math.min(n-1,Number(slider.value));slider.disabled=n<2;
 const start=hist.length-n,v=hist.slice(start),ts=dates.slice(start), selected=v[i], dt=ts[i],w=Math.max(240,Math.round(svg.getBoundingClientRect().width||320));
 const x=i=>28+(w-37)*i/Math.max(1,n-1),y=v=>143-v*1.24;
 svg.setAttribute('viewBox','0 0 '+w+' 157');
 const rails=[0,25,50,75,100].map(v=>'<line x1="27" x2="'+(w-8)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="'+(v===50?'#8293aa':'#dee6ef')+'"'+(v===50?' stroke-dasharray="4 4"':'')+'/><text x="0" y="'+(y(v)+4)+'" fill="#53657a" font-size="12">'+v+'</text>').join('');
 let pen=false,path='';v.forEach((v,j)=>{if(!ok(v)){pen=false;return}path+=(pen?'L':'M')+x(j).toFixed(2)+' '+y(v).toFixed(2);pen=true;});
 svg.innerHTML='<defs><linearGradient id="tempPath" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="143" y2="19"><stop stop-color="#165cc9"/><stop offset=".25" stop-color="#4489dc"/><stop offset=".5" stop-color="#8794a7"/><stop offset=".75" stop-color="#d26053"/><stop offset="1" stop-color="#ce3046"/></linearGradient></defs>'+rails+'<path d="'+path+'" fill="none" stroke="url(#tempPath)" stroke-width="2.8" stroke-linejoin="round"/>'+(!ok(selected)?'':'<line x1="'+x(i)+'" x2="'+x(i)+'" y1="18" y2="143" stroke="#53657a" stroke-dasharray="3 4"/><circle cx="'+x(i)+'" cy="'+y(selected)+'" r="4" fill="url(#tempPath)" stroke="#fff"/>');
 id('chartValue').textContent=(dt??'')+'　'+val(selected);slider.setAttribute('aria-valuetext',(dt??'')+'，历史分位 '+val(selected));id('start').textContent=ts[0]??'';id('end').textContent=ts.at(-1)??'';
}
function boardCoverage(snapshot){
 const b=snapshot?.boards;
 if(!b||b.date!==snapshot.date)return [0,0,0,0,0,0];
 const windows=[5,20].map(n=>b.windows?.find(w=>w.days===n)?.covered??0);
 return [...windows,...['industries','themes'].flatMap(group=>[1,2].map(i=>(b[group]??[]).filter(row=>ok(row.r?.[i])&&ok(row.relative?.[i])).length))];
}
async function refresh(manual=false){
 const seq=++request, previous=data;id('refresh').disabled=true;
 if(manual)setStatus('正在检查是否有新的收盘快照…');
 try{
  const r=await fetch('/api/close',{cache:'no-store'});if(!r.ok)throw Error('fetch');const result=await r.json();if(seq!==request)return;if(typeof result.date!=='string'||!Array.isArray(result.axes))throw Error('shape');
  if(previous&&(result.date<previous.date||(!previous.seed&&result.seed&&result.date===previous.date))){setStatus('在线日线暂不可用，保留 '+previous.date+' 快照。','failure');return;}
  if(previous?.date===result.date&&!previous.seed&&!result.seed&&boardCoverage(result).some((n,i)=>n<boardCoverage(previous)[i])){
   setStatus('本次同日板块数据缺项，保留此前较完整的 '+previous.date+' 收盘快照。','failure');return;
  }
  data=result;render();
  if(manual){
   const changedSameDate=previous?.date===data.date&&(data.archive?previous.digest!==data.digest:JSON.stringify([previous.boards,previous.turnover,previous.axes])!==JSON.stringify([data.boards,data.turnover,data.axes]));
   const outcome=data.seed?'在线日线暂不可用，显示 '+data.date+' 历史备份。':!previous||data.date!==previous.date||previous.seed?'已载入 '+data.date+' 收盘快照。':changedSameDate?'收盘日期未变，已更新同日收盘数据。':'没有更新的交易日，仍显示 '+data.date+' 收盘。';
   setStatus([outcome,...(data.notice??[]).filter(n=>!data.seed||!n.includes('历史快照'))].join(' '),data.seed?'failure':(changedSameDate||outcome.startsWith('已载入'))?'success':'neutral');
  }
 }
 catch{if(seq===request)setStatus(data?'检查失败；保留原快照及其日期。':'暂时取不到数据，未展示任意旧值。','failure');}
 finally{if(seq===request)id('refresh').disabled=false;}
}
function home(){pane='home';id('home').hidden=false;id('lens').hidden=true;id('homeTab').setAttribute('aria-pressed','true');id('lensTab').setAttribute('aria-pressed','false');(returnLink?.isConnected?returnLink:id('homeTab')).focus();}
document.addEventListener('click',e=>{const b=e.target.closest('[data-jump],[data-sector]');if(!b)return;if(b.dataset.sector){industry(b.dataset.sector);return;}if(b.dataset.sectorDefault)sectorTab=b.dataset.sectorDefault;const from=pane==='home';if(from)returnLink=b;show(b.dataset.jump==='sector'?'sector':Number(b.dataset.jump),from);});
id('themeGroup').addEventListener('change',()=>{currentGroup=id('themeGroup').value;industry('theme');});
id('refresh').addEventListener('click',()=>refresh(true));id('back').addEventListener('click',home);id('homeTab').addEventListener('click',home);id('lensTab').addEventListener('click',()=>show(active,false));id('range').addEventListener('input',draw);id('span').addEventListener('change',resetChart);id('trend').addEventListener('click',e=>{const b=id('trend').getBoundingClientRect();id('range').value=Math.round(Math.max(0,Math.min(1,(e.clientX-b.left-28)/Math.max(1,b.width-37)))*Number(id('range').max));draw();});if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(pane==='lens'&&active!=='sector')draw()}).observe(id('trend'));
id('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(id('brief').textContent);id('status').textContent='已复制收盘简报。';}catch{id('status').textContent='无法自动复制，请手动选择简报。';}});
refresh();
