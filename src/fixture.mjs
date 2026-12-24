// Synthetic test fixture only. These are deterministic made-up series used to
// exercise the computation and UI in tests; they are NOT market data and must
// never be presented as real index closes.
import {sessionsThrough} from './calendar.mjs';
const SYMBOLS=['sh000001','sz399001','sh000300','sz399006','sh000922','sz399986','sh000012','sh000852','sh000688'];
export function syntheticFixture(endDate='2026-12-16',count=400){
 const days=sessionsThrough(endDate,count);
 const out={};
 SYMBOLS.forEach((sym,j)=>{
  let price=1000*(j+1);
  out[sym]=days.map((d,i)=>{
   const wave=Math.sin((i+1)*(j+2)*0.37)*0.004+Math.cos((i+1)*(j+1)*0.11)*0.003;
   const drift=(j%3-1)*0.0004;
   if(i>0)price*=1+drift+wave;
   return [d,Math.round(price*100)/100];
  });
 });
 return out;
}
