import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { buildRotation, compute, sessionsThrough, SECTORS } from '../worker/index.js';
const date='2026-12-17', days=sessionsThrough(date,21);
const data={'000985':days.map((d,i)=>[d,1000+i])};
for(const [i,[code]] of SECTORS.entries())data[code]=days.map((d,j)=>[d,(1000+j)*(i===0?2:1+j/500)]);
const clean=buildRotation(data,date);
assert.deepEqual(clean.windows.previous,['2026-12-03','2026-12-10']);
assert.deepEqual(clean.windows.current,['2026-12-10','2026-12-17']);
assert.deepEqual(clean.windows.background,['2026-11-19','2026-12-17']);
assert.equal(clean.rows[0].current.relative,0);
assert.equal(clean.rows[0].previous.relative,0);
assert.equal(clean.rows[0].day.relative,0);
assert.equal(clean.rows.filter(r=>r.current.relative>0).length,10);
assert.equal(buildRotation(data,'2026-12-19'),null);
assert.equal(buildRotation(data,'2027-01-04'),null);
const missing={...data,'932077':data['932077'].filter(([d])=>d!==days.at(-11)),'932078':data['932078'].filter(([d])=>d!==date)};
const partial=buildRotation(missing,date);
assert.equal(partial.rows[0].previous.relative,null);
assert.equal(partial.rows[0].current.relative,0);
assert.equal(partial.rows[1].previous.relative>0,true);
assert.equal(partial.rows[1].current.relative,null);
const both=r=>Number.isFinite(r.previous.relative)&&Number.isFinite(r.current.relative);
assert.equal(partial.rows.filter(r=>Number.isFinite(r.previous.relative)).length,10);
assert.equal(partial.rows.filter(r=>Number.isFinite(r.current.relative)).length,10);
assert.equal(partial.rows.filter(both).length,9);
const conflict=buildRotation({...data,'000985':[...data['000985'],[date,20000]]},date);
assert(conflict.rows.every(r=>r.previous.relative!==null&&r.current.relative===null&&Number.isFinite(r.current.absolute)));
const lag=buildRotation({...data,'000985':data['000985'].slice(0,-1)},date);
assert(lag.rows.every(r=>r.current.relative===null&&Number.isFinite(r.current.absolute)));
const {syntheticFixture}=await import('./fixture.mjs');const seed=syntheticFixture(); // synthetic series, not market data
assert.equal(compute(seed,days.at(-2),[]).boards.rotation,undefined);
console.log('PASS industry rotation: exact non-overlap endpoints, shared sample, missing/shifted quotes, duplicate benchmark conflict, zero, closed/unknown calendar, no archive payload change');
if(process.argv[2]){
 const backup=JSON.parse(gunzipSync(readFileSync(process.argv[2])));
 const raw=Object.groupBy(backup.tables.etf_daily,r=>r.code);
 const b=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,v.map(x=>[x.trade_date,x.close])]));
 const r=buildRotation(b,date);
 const common=r.rows.filter(both);
 assert.equal(common.length,11);
 assert.deepEqual(['previous','current'].map(k=>common.filter(r=>r[k].relative>0).length),[8,6]);
 assert.deepEqual(['previous','current'].map(k=>common.filter(r=>r[k].relative>0&&r[k].absolute>0).length),[5,5]);
 const row=code=>r.rows.find(x=>x.code===code);
 assert.deepEqual(['previous','current'].map(k=>row('932085')[k].relative.toFixed(2)),['-3.35','1.75']);
 assert([row('932080').previous.relative,row('932080').current.relative,row('932080').background.relative].every(x=>x>0));
 assert(row('932081').previous.relative>0&&row('932081').current.relative<0);
 assert.equal(row('931775').background.relative.toFixed(2),'-1.99');
 assert(row('932084').day.relative>0&&row('932084').three.relative>0&&row('932084').current.relative<0);
 const js=readFileSync(new URL('./ui.js',import.meta.url),'utf8').split("document.addEventListener(")[0];
 const view=vm.createContext({document:{},fixture:{date,boards:{date,rotation:r}}});
 vm.runInContext(js+'\ndata=fixture;',view);
 const members=vm.runInContext('rotationRead().members',view);
 assert.equal(members.joined.map(x=>x.name).join('、'),'通信服务、工业、原材料');
 assert.equal(members.departed.map(x=>x.name).join('、'),'主要消费、房地产、医药卫生');
 assert.match(vm.runInContext('rotationHome()',view),/进入 3 个：.*通信服务、工业等.*退出 3 个：.*主要消费、房地产等/);
 const details=vm.runInContext('rotationDetails()',view);
 assert.match(details,/进入｜原材料<span class="roster-reasons"><span>绝对：下跌转为上涨<\/span><\/span><\/th>/);
 assert.match(details,/进入｜通信服务<span class="roster-reasons"><span>绝对：下跌转为上涨<\/span><span>相对：跑输转为跑赢<\/span><\/span><\/th>/);
 assert.match(details,/退出｜医药卫生<span class="roster-reasons"><span>绝对：上涨转为下跌<\/span><span>相对：跑赢转为跑输<\/span><\/span><\/th>/);
 console.log('PASS real 2026-12-17 close: 8→6 relative / 5→5 both; communications, durable consumer, staples cooling, 20-day real estate, early IT');
}
if(process.argv[2]){
 const backup=JSON.parse(gunzipSync(readFileSync(process.argv[2])));
 const by=Object.groupBy(backup.tables.etf_daily,r=>r.code);
 const OriginalDate=Date, originalFetch=fetch, now=+new Date('2026-12-17T10:00:00Z');
 globalThis.Date=class extends OriginalDate{
  constructor(...a){super(...(a.length?a:[now]));}
  static now(){return now;}
 };
 globalThis.fetch=async url=>{
  const u=new URL(url);
  if(u.hostname==='qt.gtimg.cn')return new Response('');
  if(u.hostname==='www.csindex.com.cn'){
   const code=u.searchParams.get('indexCode');return Response.json({data:(by[code]??[]).map(x=>({indexCode:code,tradeDate:x.trade_date.replaceAll('-',''),close:x.close}))});
  }
  const code=u.searchParams.get('param').split(',')[0];
  return Response.json({data:{[code]:{day:(by[code==='sh000985'?'000985':code]??[]).map(x=>[x.trade_date,x.close,x.close])}}});
 };
 try{
  const { default: worker }=await import('../worker/index.js?live-test');
  const response=await worker.fetch(new Request('http://example.invalid/api/close'));
  assert.equal(response.status,200);
  const live=await response.json();
  assert.equal(live.date,date);
  assert.equal(live.boards.rotation.rows.find(r=>r.code==='932085').current.relative.toFixed(2),'1.75');
  assert.equal(live.environment.status,'mixed');
 }finally{globalThis.Date=OriginalDate;globalThis.fetch=originalFetch;}
 console.log('PASS worker /api/close route with verified 12/17 raw rows as provider fixtures');
}
