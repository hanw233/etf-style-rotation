// Durable market archive. Accept only verified source values; never infer a price
// from a return. Provider/clock/auth checks belong to the invoking collector.
const utf8 = new TextEncoder();
const TABLES = {
  etf_daily: 'code,trade_date,close,source,fetched_at,quality',
  etf_turnover: 'market,trade_date,amount,source,quote_at,fetched_at',
  etf_snapshot: 'trade_date,kind,revision,formula_version,published_at,payload_json,coverage_json,sources_json,digest',
  etf_active: 'trade_date,kind,revision',
  etf_run: 'id,target_date,started_at,finished_at,counts_json,issues_json',
};
const SORT = {etf_daily:'code,trade_date',etf_turnover:'market,trade_date',etf_snapshot:'trade_date,kind,revision',etf_active:'trade_date',etf_run:'id'};
const TABLE_NAMES = Object.keys(TABLES);
const isPlain = x => x !== null && typeof x==='object' && (Object.getPrototypeOf(x)===Object.prototype || Object.getPrototypeOf(x)===null);
function canonical(x) {
  if (x===null || typeof x==='string' || typeof x==='boolean' || (typeof x==='number' && Number.isFinite(x))) return JSON.stringify(x);
  if (Array.isArray(x) && Object.keys(x).length===x.length) return '['+Array.from(x,canonical).join(',')+']';
  if (isPlain(x)) return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
  throw new TypeError('archive value must be finite JSON');
}
async function sha(s) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',utf8.encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
const validDate = d => typeof d==='string' && /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
const validCode = x => typeof x==='string' && /^(?:sh|sz)?[A-Z0-9]{5,12}$/.test(x);
const positive = v => typeof v==='number' && Number.isFinite(v) && v>0;
const shortString = x => typeof x==='string' && x.trim()!=='' && x.length<=256;
function invariant(ok,msg){ if (!ok) throw new TypeError(msg); }
function iso(t){
  invariant(typeof t==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(t) && validDate(t.slice(0,10)) && Number.isFinite(Date.parse(t)), 'invalid timestamp');
  return new Date(t).toISOString();
}
const shanghai = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function quoteStamp(t,date){
  const normalized = iso(typeof t==='string' && /^\d\d:\d\d:\d\d$/.test(t)?date+'T'+t+'+08:00':t);
  const dt=Object.fromEntries(shanghai.formatToParts(new Date(normalized)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  invariant(dt.year+'-'+dt.month+'-'+dt.day===date && dt.hour>='15','turnover does not represent this session close');
  return normalized;
}
function decode(row) {
  if(!row)return null;
  return {date:row.trade_date,kind:row.kind,revision:row.revision,formulaVersion:row.formula_version,publishedAt:row.published_at,snapshot:JSON.parse(row.payload_json),coverage:JSON.parse(row.coverage_json),sources:JSON.parse(row.sources_json),digest:row.digest};
}
const changed = r => r?.meta?.changes??0;
const stamp = () => new Date().toISOString();
const dbError = (m) => Object.assign(new Error(m),{code:'ARCHIVE_DB'});
// snapshot.at is the request/check timestamp, not evidence; retries must deduplicate.
const content = (date,formulaVersion,{at:checkedAt,...snapshot},coverage,sources)=>({date,formulaVersion,snapshot,coverage,sources});
const snapshotSQL = 'INSERT INTO etf_snapshot (trade_date,kind,revision,formula_version,published_at,payload_json,coverage_json,sources_json,digest)';
function manifestFor(tables) {
  const dates=new Set();
  const counts={}, cut=Object.keys(tables).sort();
  for (const t of cut) {
    counts[t]=tables[t].length;
    for (const r of tables[t]) dates.add(r.trade_date??r.target_date);
  }
  const ds=[...dates].sort();const versions=[...new Set(tables.etf_snapshot.map(r=>r.formula_version))].sort();
  const active=tables.etf_active.at(-1);
  return {counts,earliestDate:ds[0]??null,latestDate:ds.at(-1)??null,formulaVersions:versions,defaultActive:active?{date:active.trade_date,revision:active.revision}:null};
}
export function createArchive(db) {
  invariant(db&&typeof db.prepare==='function'&&typeof db.batch==='function','D1 binding is required');
  const p=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
  const batch=async specs=>{
    const results=await db.batch(specs);
    if(!Array.isArray(results)||results.length!==specs.length||results.some(x=>x?.success===false))throw dbError('archive D1 batch failed');
    return results;
  };
  async function first(spec){return await spec.first();}
  async function rows(spec){const r=await spec.all();if(r?.success===false||!Array.isArray(r?.results))throw dbError('archive D1 read failed');return r.results;}
  function checkDate(date) { invariant(validDate(date),'invalid trade date'); }
  // Invalid/missing input is rejected per row, without losing valid siblings.
  async function record(kind,input,{corrections=false,through=null}={}) {
    invariant(Array.isArray(input),'archive rows must be an array');
    if(through!==null)checkDate(through);
    const daily=kind==='daily', table=daily?'etf_daily':'etf_turnover', key=daily?'code':'market', value=daily?'close':'amount';
    const expected=daily?'expectedClose':'expectedAmount';
    const invalid=[], valid=[];
    input.forEach((r,index)=>{
      try{
        invariant(r&&positive(r[value])&&shortString(r.source),'missing or invalid value/source');
        checkDate(r.date);
        invariant(!through||r.date<=through,'future relative to target date');
        invariant(daily?validCode(r.code):['sh','sz'].includes(r.market),'invalid series');
        if(daily)invariant(r.quality===undefined||r.quality==='verified','only verified rows may be recorded');
        if(corrections)invariant(positive(r[expected]),'verification requires an expected previous value');
        const quote=daily?null:quoteStamp(r.quoteAt,r.date);
        valid.push({index,r,fetchedAt:iso(r.fetchedAt),quote});
      }catch(e){invalid.push({index,reason:e.message});}
    });
    const out={inserted:0,corrected:0,unchanged:0,conflicts:[],invalid};
    if(!valid.length)return out;
    const valueTuple=({r,fetchedAt,quote})=>daily?[r.code,r.date,r.close,r.source,fetchedAt,'verified']:[r.market,r.date,r.amount,r.source,quote,fetchedAt];
    const classify=(item,current,changedNow)=>{
      const {index,r}=item;
      if(changedNow)out[corrections?'corrected':'inserted']++;
      else if(current===r[value])out.unchanged++;
      else out.conflicts.push({index,date:r.date,series:r[key],current,incoming:r[value]});
    };
    if(!corrections){
      // Backfills commonly hold thousands of raw closes. Use small JSON
      // chunks, two statements per chunk, all in one transaction. RETURNING
      // distinguishes a newly inserted row from a retry even under contention.
      const tupleCols=TABLES[table].split(',').map((_,i)=>"json_extract(j.value,'$["+i+"]')").join(',');
      const rowKey=(series,date)=>series+'|'+date;
      const chunks=[];
      for(let start=0;start<valid.length;start+=400)chunks.push(valid.slice(start,start+400));
      const specs=chunks.flatMap(items=>{
        const b=JSON.stringify(items.map(valueTuple));
        return [
          p('INSERT INTO '+table+' ('+TABLES[table]+') SELECT '+tupleCols+
            " FROM json_each(?) j WHERE true ORDER BY CAST(j.key AS INTEGER) ON CONFLICT DO NOTHING RETURNING "+key+' AS series,trade_date',b),
          p('SELECT CAST(j.key AS INTEGER) AS position,t.'+value+' AS value FROM json_each(?) j LEFT JOIN '+table+
            " t ON t."+key+"=json_extract(j.value,'$[0]') AND t.trade_date=json_extract(j.value,'$[1]') ORDER BY position",b)
        ];
      });
      const rs=await batch(specs);
      for(const [j,items] of chunks.entries()){
        const inserted=new Set(rs[j*2].results.map(x=>rowKey(x.series,x.trade_date)));
        const current=new Map(rs[j*2+1].results.map(x=>[x.position,x.value]));
        for(const [k,item] of items.entries())classify(item,current.get(k)??null,inserted.delete(rowKey(item.r[key],item.r.date)));
      }
      return out;
    }
    // Explicit corrections are a small, reviewed exception, not a backfill.
    const specs=valid.flatMap(({r,fetchedAt,quote})=>{
      const mutation=daily
        ?p('UPDATE etf_daily SET close=?,source=?,fetched_at=?,quality=? WHERE code=? AND trade_date=? AND close=? AND close!=?',r.close,r.source,fetchedAt,'verified',r.code,r.date,r.expectedClose,r.close)
        :p('UPDATE etf_turnover SET amount=?,source=?,quote_at=?,fetched_at=? WHERE market=? AND trade_date=? AND amount=? AND amount!=?',r.amount,r.source,quote,fetchedAt,r.market,r.date,r.expectedAmount,r.amount);
      return [mutation,p('SELECT '+value+' AS value FROM '+table+' WHERE '+key+'=? AND trade_date=?',r[key],r.date)];
    });
    const rs=await batch(specs);
    for(const [i,item] of valid.entries())classify(item,rs[2*i+1]?.results?.[0]?.value??null,changed(rs[2*i])===1);
    return out;
  }
  async function readDaily({from,to,codes=null}) {
    checkDate(from);checkDate(to);invariant(from<=to,'invalid date range');
    invariant(codes===null || (Array.isArray(codes) && codes.every(validCode)),'invalid series codes');
    return rows(p('SELECT code,trade_date AS date,close,source,fetched_at AS fetchedAt,quality FROM etf_daily WHERE trade_date BETWEEN ?1 AND ?2 AND (?3 IS NULL OR code IN (SELECT value FROM json_each(?3))) ORDER BY trade_date,code',from,to,codes===null?null:canonical(codes)));
  }
  async function readTurnover({date}) {
    checkDate(date);
    return rows(p('SELECT market,trade_date AS date,amount,source,quote_at AS quoteAt,fetched_at AS fetchedAt FROM etf_turnover WHERE trade_date=? ORDER BY market',date));
  }
  async function readActive({date}={}) {
    if(date!==undefined)checkDate(date);
    const sql='SELECT s.* FROM etf_active a JOIN etf_snapshot s ON (s.trade_date,s.kind,s.revision)=(a.trade_date,a.kind,a.revision)';
    return decode(await first(date===undefined?p(sql+' ORDER BY a.trade_date DESC LIMIT 1'):p(sql+' WHERE a.trade_date=?',date)));
  }
  async function readRecomputed({date}) {
    checkDate(date);
    return decode(await first(p("SELECT * FROM etf_snapshot WHERE trade_date=? AND kind='recomputed' ORDER BY revision DESC LIMIT 1",date)));
  }
  async function publish({date,expectedRevision,snapshot,coverage,sources,formulaVersion,publishedAt=stamp(),kind='published'}) {
    checkDate(date);
    invariant(shortString(formulaVersion)&&Number.isSafeInteger(expectedRevision)&&expectedRevision>=0&&expectedRevision<Number.MAX_SAFE_INTEGER,'invalid snapshot version');
    invariant(kind==='published'||kind==='recomputed','invalid snapshot kind');
    invariant(isPlain(snapshot)&&snapshot.date===date,'snapshot date must match the target');
    invariant(isPlain(coverage)&&(isPlain(sources)||Array.isArray(sources)),'snapshot requires coverage and sources');
    const when=iso(publishedAt);
    const payload=canonical(snapshot), cv=canonical(coverage), sr=canonical(sources);
    invariant(utf8.encode(payload+cv+sr).byteLength<1_800_000,'snapshot exceeds D1 row size');
    const digest=await sha(canonical(content(date,formulaVersion,snapshot,coverage,sources)));
    const before=kind==='published'?await readActive({date}):await readRecomputed({date});
    if(before?.digest===digest) return {status:'unchanged',revision:before.revision};
    if((before?.revision??0)!==expectedRevision)return {status:'conflict',revision:before?.revision??0};
    const rev=expectedRevision+1;
    const values=[date,kind,rev,formulaVersion,when,payload,cv,sr,digest,expectedRevision];
    if(kind==='recomputed'){
      const [inserted]=await batch([p(snapshotSQL+" SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9 WHERE COALESCE((SELECT MAX(revision) FROM etf_snapshot WHERE trade_date=?1 AND kind=?2),0)=?10",...values)]);
      if(changed(inserted)===1)return {status:'published',revision:rev,kind};
    }else{
      // Both statements guard on the same expected date pointer and require that
      // the date is not historical relative to the current active series.
      const condition='COALESCE((SELECT revision FROM etf_active WHERE trade_date=?1),0)=?10 AND NOT EXISTS (SELECT 1 FROM etf_active WHERE trade_date>?1)';
      const [inserted,pointed]=await batch([
        p(snapshotSQL+' SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9 WHERE '+condition,...values),
        p(`INSERT INTO etf_active (trade_date,kind,revision)
          SELECT ?1,'published',?2
          WHERE COALESCE((SELECT revision FROM etf_active WHERE trade_date=?1),0)=?3
            AND NOT EXISTS (SELECT 1 FROM etf_active WHERE trade_date>?1)
            AND EXISTS (SELECT 1 FROM etf_snapshot WHERE trade_date=?1 AND kind='published' AND revision=?2 AND digest=?4)
          ON CONFLICT(trade_date) DO UPDATE SET revision=excluded.revision WHERE etf_active.revision=?3`,date,rev,expectedRevision,digest),
      ]);
      if(changed(inserted)===1&&changed(pointed)===1)return {status:'published',revision:rev};
      if(changed(inserted)!==changed(pointed))throw dbError('publication invariants failed; inspect the archive before retrying');
    }
    const after=kind==='published'?await readActive({date}):await readRecomputed({date});
    if(after?.digest===digest)return {status:'unchanged',revision:after.revision};
    if(kind==='published'){
      const latest=await readActive();
      if(latest?.date>date)return {status:'historical',revision:after?.revision??0};
    }
    return {status:'conflict',revision:after?.revision??0};
  }
  async function recordRun({id,date,startedAt,finishedAt,counts={},issues=[]}){
    invariant(shortString(id)&&isPlain(counts)&&Array.isArray(issues),'invalid run record');
    checkDate(date);
    const start=iso(startedAt), end=iso(finishedAt);
    invariant(start<=end,'invalid run times');
    const [write,read]=await batch([p('INSERT INTO etf_run VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING',id,date,start,end,canonical(counts),canonical(issues)),p('SELECT * FROM etf_run WHERE id=?',id)]);
    const row=read.results[0];
    const identical=row?.target_date===date&&row?.started_at===start&&row?.finished_at===end&&row?.counts_json===canonical(counts)&&row?.issues_json===canonical(issues);
    return {status:changed(write)===1?'inserted':identical?'unchanged':'conflict'};
  }
  async function exportBackup(){
    const read=await batch(TABLE_NAMES.map(t=>p('SELECT '+TABLES[t]+' FROM '+t+' ORDER BY '+SORT[t])));
    const tables=Object.fromEntries(TABLE_NAMES.map((t,i)=>[t,read[i].results]));
    const manifest=manifestFor(tables);
    return {version:1,manifest,tables,sha256:await sha(canonical({version:1,manifest,tables}))};
  }
  async function importBackup(bundle){
    invariant(bundle?.version===1&&isPlain(bundle.tables)&&isPlain(bundle.manifest)&&typeof bundle.sha256==='string','unsupported backup envelope');
    const {tables,manifest}=bundle;
    invariant(Object.keys(tables).length===TABLE_NAMES.length&&TABLE_NAMES.every(t=>Array.isArray(tables[t])),'invalid table list');
    invariant(bundle.sha256===await sha(canonical({version:1,manifest,tables})),'backup SHA-256 mismatch');
    invariant(canonical(manifest)===canonical(manifestFor(tables)),'backup manifest mismatch');
    for(const row of tables.etf_snapshot){
      const d=decode(row);
      invariant(d.snapshot?.date===d.date&&d.digest===await sha(canonical(content(d.date,d.formulaVersion,d.snapshot,d.coverage,d.sources))),'snapshot checksum mismatch');
    }
    const condition=TABLE_NAMES.map(t=>'NOT EXISTS (SELECT 1 FROM '+t+' LIMIT 1)').join(' AND ');
    // A non-empty destination violates CHECK, aborting this whole transaction.
    // Only a freshly created, isolated restore target should call this method.
    const specs=[p('INSERT INTO etf_restore_guard(active) SELECT CASE WHEN '+condition+' THEN 1 ELSE 0 END')];
    for(const t of TABLE_NAMES){
      const cols=TABLES[t].split(',');
      let chunk=[], bytes=0;
      const flush=()=>{
        if(!chunk.length)return;
        specs.push(p('INSERT INTO '+t+' ('+cols.join(',')+') SELECT '+cols.map((_,i)=>"json_extract(value, '$["+i+"]')").join(',')+' FROM json_each(?)',JSON.stringify(chunk)));
        chunk=[];bytes=0;
      };
      for(const record of tables[t]){
        invariant(isPlain(record)&&Object.keys(record).length===cols.length&&cols.every(k=>Object.hasOwn(record,k)),'backup column mismatch');
        const tuple=cols.map(k=>record[k]);
        const size=utf8.encode(JSON.stringify(tuple)).byteLength+2;
        invariant(size<1_900_000,'backup row exceeds safe D1 binding size');
        if(bytes+size>1_700_000||chunk.length>=500)flush();
        chunk.push(tuple);bytes+=size;
      }
      flush();
    }
    specs.push(p('DELETE FROM etf_restore_guard WHERE active=1'));
    await batch(specs);
    const after=await exportBackup();
    if(after.sha256!==bundle.sha256)throw dbError('restore checksums disagree; keep this restore target isolated');
    return after.manifest;
  }
  return Object.freeze({
    recordDaily:(a,b)=>record('daily',a,b),
    recordTurnover:(a,b)=>record('turnover',a,b),
    readDaily,readTurnover,readActive,readRecomputed,publish,recordRun,
    exportBackup,importBackup,
  });
}
