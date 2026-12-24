// Official SSE/SZSE annual full-year calendars. Do not infer an unverified year.
export const calendarVersion = 'sse-szse-2025-2026-v1';
export const calendarSources = [
 'https://www.sse.com.cn/disclosure/announcement/general/c/c_20241223_10767108.shtml',
 'https://www.szse.cn/disclosure/notice/general/t20241223_611283.html',
 'https://www.sse.com.cn/disclosure/announcement/general/c/c_20251222_10802507.shtml',
 'https://www.szse.cn/disclosure/notice/general/t20251222_618087.html'
];
const holidays = {
 2025: [['01-01','01-01'],['01-28','02-04'],['04-04','04-06'],['05-01','05-05'],['05-31','06-02'],['10-01','10-08']],
 2026: [['01-01','01-03'],['02-15','02-23'],['04-04','04-06'],['05-01','05-05'],['06-19','06-21'],['09-25','09-27'],['10-01','10-07']]
};
export function tradeStatus(day) {
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return 'unknown';
 const year=day.slice(0,4), date=new Date(day+'T00:00:00Z');
 if(!Object.hasOwn(holidays,year)||!Number.isFinite(+date)||date.toISOString().slice(0,10)!==day)return 'unknown';
 const mmdd=day.slice(5);
 return date.getUTCDay()%6===0||holidays[year].some(([a,b])=>a<=mmdd&&mmdd<=b)?'closed':'trade';
}
export function sessionsThrough(day,count=400) {
 if(tradeStatus(day)==='unknown')return [];
 const d=new Date(day+'T00:00:00Z'), out=[];
 while(out.length<count) {
  const key=d.toISOString().slice(0,10), status=tradeStatus(key);
  if(status==='unknown')break;
  if(status==='trade')out.push(key);
  d.setUTCDate(d.getUTCDate()-1);
 }
 return out.reverse();
}
