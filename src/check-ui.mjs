import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {compute} from '../worker/index.js';
const markup=readFileSync('src/page.html','utf8'), js=readFileSync('src/ui.js','utf8');
const ids=[...markup.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(new Set(ids).size,ids.length);
const entries=new Map();let focus=null;
class El {
 constructor(dataset={}){this.dataset=dataset;this.events={};this.isConnected=true;this.attrs={};}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,f){this.events[k]=f;}
 focus(){focus=this;}
 scrollIntoView(){}
 closest(){return this;}
 querySelectorAll(){return styles;}
 getBoundingClientRect(){return{width:320,left:0};}
 replaceChildren(){this.innerHTML='';}
}
const e=k=>{assert(ids.includes(k),'missing ID '+k);if(!entries.has(k))entries.set(k,new El());return entries.get(k)};
const styles=[2,3,4,5].map(i=>new El({jump:String(i)})),layers=['asset','style','sector'].map(layer=>new El({layer})), sectors=['sector','theme'].map(sector=>new El({sector}));
e('span').value='120'; const focusSummary=new El();
const events={};let throws=false;
const doc={getElementById:e,querySelector:s=>s==='#evidenceBody summary'?focusSummary:null,querySelectorAll:s=>({'[data-layer]':layers,'[data-sector]':sectors}[s]??[]),addEventListener(k,f){events[k]=f}};
const {syntheticFixture}=await import('./fixture.mjs');
const fixture=compute(syntheticFixture(),'2026-12-16',[],new Date('2026-12-16T08:30:00Z'),true); // synthetic series, not market data
let api=fixture;
const run=vm.createContext({document:doc,fetch:async()=>{if(throws)throw Error('offline');return{ok:true,json:async()=>api}},navigator:{},console});
vm.runInContext(js,run);
await new Promise(setImmediate);
assert.match(e('verdict').textContent,/沪深300/);
assert.match(e('regimeBadge').textContent,/证据不齐/);
assert.match(e('regimeText').textContent,/沪深300.*中证全指缺少所示日收盘/);
assert.match(e('regimeMatrix').innerHTML,/沪深300/);
assert.ok(e('regimeReasons').innerHTML.length>0);assert.match(e('sourceDate').textContent,/历史备份/);
assert.match(e('turnover').textContent,/暂缺/);
assert.match(e('homeCards').innerHTML,/大小盘/);assert.match(e('homeCards').innerHTML,/股债/);
assert.match(e('homeCards').innerHTML,/成长／红利/);
assert.doesNotMatch(markup.match(/<nav[^>]*>[\s\S]*?<\/nav>/)[0],/refresh/);
assert.match(markup,/<details class="brief-fold"><summary>收盘简报预览<\/summary>/);
assert.match(markup,/<details class="u-panel ux-disclosure" open>/);
assert.match(e('homeCards').innerHTML,/当日沪深300/);
assert.match(e('homeCards').innerHTML,/当日中证1000/);
assert.match(e('homeCards').innerHTML,/当日创业板指/);
assert.match(e('homeCards').innerHTML,/行业强弱暂不能比较/);
assert.match(e('checkedAt').textContent,/最近取数检查/);
assert.doesNotMatch(e('sourceDate').textContent,/北京时间/);
api={...fixture,seed:false}; await vm.runInContext('refresh(true)',run);assert.match(e('status').textContent,/已载入/);
await vm.runInContext('refresh(true)',run);assert.match(e('status').textContent,/没有更新的交易日/);
const jump=new El({jump:'3'});events.click({target:jump});
assert.equal(e('lensHeading').textContent,'大小盘证据');assert.match(e('chartValue').textContent,new RegExp(fixture.axes[2].value.toFixed(1)));
assert.match(e('evidenceBody').innerHTML,/两端表现.*怎样理解.*历史位置.*下次收盘看/);
assert.match(e('evidenceBody').innerHTML,/<details[^>]* open/);assert.equal(focus,e('lensHeading'));
e('span').value='all';e('span').events.change();assert.equal(e('range').max,'150');
e('range').value='0';e('range').events.input();assert.equal(e('start').textContent,'2026-05-11');
assert.match(e('range').attrs['aria-valuetext'],/2026-05-11/);
e('back').events.click();assert.equal(focus,jump);assert.equal(e('home').hidden,false);
events.click({target:new El({jump:'sector'})});assert.equal(e('chart').hidden,true);assert.match(e('sectorText').textContent,/收盘数据暂缺/);
events.click({target:new El({sector:'theme'})});assert.match(e('sectorText').textContent,/重叠/);
api={...api,environment:{...fixture.environment,status:'mixed',breadth:{ready:true,expected:11,why:'未达到同向阈值'}},boards:{date:fixture.date,source:'中证指数',benchmark:'中证全指',windows:[{days:5,covered:11,up:5,ahead:6},{days:20,covered:10,up:6,ahead:5}],industries:[{name:'消费',r:[0,1,2],relative:[0,2,1]}],themes:[{name:'人工智能',r:[0,2,4],relative:[0,3,2]}]}};
await vm.runInContext('refresh(true)',run);
assert.equal(e('regimeBadge').attrs['data-state'],'mixed');
assert.match(e('verdict').textContent,/市场分化/);
assert.ok(e('regimeText').textContent.length>0);
assert.match(e('homeCards').innerHTML,/20 日多数行业上涨，近 5 日未过半/);
assert.match(e('sectorVerdict').innerHTML,/人工智能近 5 日跑赢中证全指/);
api={...api,boards:{...api.boards,themes:[{...api.boards.themes[0],group:'科技成长'},{name:'云计算',r:[0,-2,2],relative:[0,-1,1],group:'另一组'}]}};
await vm.runInContext('refresh(true)',run);
assert.equal(e('themeControl').hidden,false);
e('themeGroup').value='另一组';e('themeGroup').events.change();
assert.match(e('boardRows').innerHTML,/云计算/);assert.doesNotMatch(e('boardRows').innerHTML,/人工智能/);
assert.match(e('sectorVerdict').innerHTML,/人工智能近 5 日跑赢中证全指/);
e('themeGroup').value='';e('themeGroup').events.change();
assert.match(e('boardRows').innerHTML,/人工智能/);assert.doesNotMatch(e('boardRows').innerHTML,/消费/);
events.click({target:new El({sector:'sector'})});
assert.match(e('sectorWindows').innerHTML,/覆盖 11／11/);assert.match(e('sectorWindows').innerHTML,/跑赢 6/);
assert.match(e('boardRows').innerHTML,/消费/);
assert.match(e('sectorVerdict').innerHTML,/跑赢中证全指/);
assert.equal(e('themeControl').hidden,true);
const good=api;
api={...good,boards:{...good.boards,windows:good.boards.windows.map(w=>({...w,covered:8})),themes:[]}};
await vm.runInContext('refresh(true)',run);
assert.match(e('status').textContent,/同日板块数据缺项/);
assert.match(e('boardRows').innerHTML,/消费/);
api={...good,boards:{...good.boards,date:'2026-12-15'}};await vm.runInContext('refresh(true)',run);
assert.match(e('status').textContent,/保留此前较完整/);
assert.match(e('boardRows').innerHTML,/消费/);
events.click({target:new El({jump:'5'})});assert.match(e('chartValue').textContent,new RegExp(fixture.axes[4].value.toFixed(1)));assert.match(e('chartTitle').textContent,/银行/);
throws=true;await vm.runInContext('refresh()',run);assert.match(e('status').textContent,/保留原快照/);
throws=false;api={...fixture,date:'2026-12-17',seed:false,environment:{...fixture.environment,breadth:{ready:false,why:'行业广度尚未接入'},equity:[null,null,null]},axes:fixture.axes.map((a,i)=>i===2?{...a,relative:[null,null,null],value:null,history:a.history.map(()=>null)}:a)};
await vm.runInContext('refresh()',run);events.click({target:new El({jump:'3'})});assert.match(e('evidenceBody').innerHTML,/待确认/);
assert.match(e('regimeBadge').textContent,/证据不齐/);
console.log('PASS UI: shared verdict, no industry spoof, both homepage paths, direct evidence and return focus, 151-day ranges/slider, axis identity, stale/failure and missing inputs');
const v=v=>({absolute:v,relative:v});
const none=v(null), makeRotation=(prevMissing, currMissing,date=fixture.date)=>({
 date,expected:11,windows:{previous:['2026-12-02','2026-12-09'],current:['2026-12-09',fixture.date],background:['2026-11-18',fixture.date]},
 rows:Array.from({length:11},(_,i)=>({name:'测试行业'+(i+1),code:String(i),previous:prevMissing.includes(i)?none:v(i%2?-1:1),current:currMissing.includes(i)?none:v(i%2?1:-1),background:v(1),day:v(1),three:v(1)}))
});
const setRotation=rotation=>{run.comparison={...fixture,boards:{...fixture.boards,date:fixture.date,rotation}};vm.runInContext('data=comparison',run);};
for(const [first,second,common] of [
 [[0,1,2,3,4],[5,6,7,8,9],1],
 [[0,1],[2],8],
 [[0],[1],9]
]){
 setRotation(makeRotation(first,second));
 assert.equal(vm.runInContext('rotationRead().samples.length',run),common);
 const home=vm.runInContext('rotationHome()',run), detail=vm.runInContext('rotationDetails()',run);
 if(common<9){
  const gate=new RegExp('齐备 '+common+'/11，暂不下整体结论');
  assert.match(home,gate);assert.match(detail,gate);
  assert.doesNotMatch(home,/新转强|降温|强势有没有扩散|跑赢行业变多/);
  assert.doesNotMatch(detail,/强势有没有扩散|领跑名单怎么变|观察样机/);
  assert.match(detail,/本日可核对行业事实.*测试行业1.*—/);
 }else{
  assert.doesNotMatch(home,/暂不下整体结论/);
  assert.match(home,/两窗用同一批 9 个行业/);
  assert.match(detail,/领跑名单怎么变/);
 }
}
setRotation(makeRotation([],[],'2026-12-15'));
assert.match(vm.runInContext('rotationDetails()',run),/暂无法对齐/);
assert.doesNotMatch(vm.runInContext('rotationDetails()',run),/测试行业|扩散/);
console.log('PASS rotation display gate: 1/11 and 8/11 expose facts without overall narrative; common 9/11 permits; stale data suppressed');
const owned=(oldSet,newSet)=>{
 const r=makeRotation([],[]);
 for(const [i,item] of r.rows.entries()){
  // A relative winner with zero or falling absolute return does not qualify.
  item.previous=oldSet.includes(i)?v(1):{absolute:i===10?0:-1,relative:1};
  item.current=newSet.includes(i)?v(1):{absolute:i===10?1:-1,relative:i===10?0:1};
 }
 return r;
};
let bothRoster=owned([0,1,2,3,4],[0,1,5,6,7]);
setRotation(bothRoster);
assert.equal(vm.runInContext('rotationRead().spread[1][1].join(",")',run),'5,5');
assert.equal(vm.runInContext('rotationRead().members.joined.map(r=>r.code).join(",")',run),'5,6,7'); // ties resolve to codes
assert.equal(vm.runInContext('rotationRead().members.departed.map(r=>r.code).join(",")',run),'2,3,4');
let homeMembership=vm.runInContext('rotationHome()',run).match(/aria-label="上涨且跑赢名单变化"[\s\S]*?<\/div>/)[0];
assert.match(homeMembership,/进入 3 个：.*测试行业6、测试行业7等.*退出 3 个：.*测试行业3、测试行业4等/);
assert.doesNotMatch(homeMembership,/测试行业8|测试行业5|测试行业11/);
const memberDetail=vm.runInContext('rotationDetails()',run).match(/class="rotation-roster"[\s\S]*?<\/details>/)[0];
assert.match(memberDetail,/进入 3，退出 3.*进入｜测试行业8.*退出｜测试行业5/);
assert.match(memberDetail,/精确为零是持平.*不是资金进出/);
assert.equal(vm.runInContext('rotationRead().members.joined.some(r=>r.code==="10")',run),false);
setRotation(owned([0,1],[0,1]));
assert.doesNotMatch(vm.runInContext('rotationHome()',run),/aria-label="上涨且跑赢名单变化"/);
assert.match(vm.runInContext('rotationDetails()',run),/两窗达标名单一致/);
setRotation(owned([],[]));
assert.match(vm.runInContext('rotationDetails()',run),/两窗均无上涨且跑赢/);
let countOnly=owned([0,1,2,3,4],[0,1,5,6,7]);
delete countOnly.rows[0].code;
setRotation(countOnly);
assert.equal(vm.runInContext('rotationRead().members',run),null);
assert.equal(vm.runInContext('rotationRead().spread[1][1].join(",")',run),'5,5');
assert.doesNotMatch(vm.runInContext('rotationHome()',run),/aria-label="上涨且跑赢名单变化"/);
assert.match(vm.runInContext('rotationDetails()',run),/只核到共同样本的计数，暂不能确认成员名单/);
countOnly.rows[0].code=countOnly.rows[1].code;
setRotation(countOnly);
assert.equal(vm.runInContext('rotationRead().members',run),null);
let partialRoster=owned([0,1,2,3,4],[0,1,5,6,7]);
partialRoster.rows[2].current=none; // must not become an exit
partialRoster.rows[7].previous=none; // must not become an entry
setRotation(partialRoster);
assert.equal(vm.runInContext('rotationRead().samples.length',run),9);
assert.equal(vm.runInContext('rotationRead().members.joined.map(r=>r.code).join(",")',run),'5,6');
assert.equal(vm.runInContext('rotationRead().members.departed.map(r=>r.code).join(",")',run),'3,4');
partialRoster.rows[6].previous=none;
setRotation(partialRoster);
assert.doesNotMatch(vm.runInContext('rotationHome()',run),/aria-label="上涨且跑赢名单变化"/);
assert.doesNotMatch(vm.runInContext('rotationDetails()',run),/展开上涨且跑赢名单变化/);
console.log('PASS sector roster: equal count with changes, count only, unchanged and empty rosters, ties, zero, cutoff and two-window gaps');

const qualification=(before,after)=>({previous:{absolute:before[0],relative:before[1]},current:{absolute:after[0],relative:after[1]}});
for(const [before,after,expected] of [
 [[-1,1],[1,1],'绝对：下跌转为上涨'],
 [[1,-1],[1,1],'相对：跑输转为跑赢'],
 [[-1,0],[1,1],'绝对：下跌转为上涨；相对：持平转为跑赢'],
 [[1,1],[0,1],'绝对：上涨转为持平'],
 [[1,1],[1,-1],'相对：跑赢转为跑输'],
 [[1,1],[-1,0],'绝对：上涨转为下跌；相对：跑赢转为持平'],
 [[1,1],[1,1],''],
 [[0,1],[-1,1],''],
 [[-0,1],[0.000001,1],'绝对：持平转为上涨'],
 [[1,1],[1,-0.000001],'相对：跑赢转为跑输']
]){
 run.example=qualification(before,after);
 assert.equal(vm.runInContext('rotationRosterReason(example).join("；")',run),expected);
}
assert.match(vm.runInContext('rotationRosterFmt(0,0)',run),/0\.00%/);
assert.match(vm.runInContext('rotationRosterFmt(0.000001,0)',run),/接近持平（微涨）/);
assert.match(vm.runInContext('rotationRosterFmt(-0.000001,1)',run),/接近持平（微幅跑输）/);
assert.match(vm.runInContext('rotationRosterFmt(-0.000233662,0)',run),/−0\.0002%/);
setRotation(owned([0],[1]));
const refined=vm.runInContext('rotationDetails()',run);
assert.match(refined,/进入｜测试行业2<span class="roster-reasons"><span>绝对：下跌转为上涨<\/span><\/span><\/th><td>/);
assert.doesNotMatch(vm.runInContext('rotationHome()',run),/roster-reasons|绝对：下跌转为上涨/);
console.log('PASS roster explanations: six reasons, true zero, tiny signed returns, existing numeric columns, detail only');
