import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const schema=readFileSync(new URL('../drizzle/0001_archive.sql',import.meta.url),'utf8');
export function localD1(){
  const sql=new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON;'+schema);
  class Query{
    constructor(q,params=[]){this.q=q;this.params=params;}
    bind(...params){return new Query(this.q,params);}
    exec(){
      const stmt=sql.prepare(this.q);
      const args=this.q.match(/\?[1-9]/)?[Object.fromEntries(this.params.map((v,i)=>[String(i+1),v]))]:this.params;
      if(stmt.columns().length)return {success:true,results:stmt.all(...args).map(x=>({...x})),meta:{changes:0}};
      return {success:true,results:[],meta:{changes:Number(stmt.run(...args).changes)}};
    }
    async all(){return this.exec();}
    async first(){return this.exec().results[0]??null;}
  }
  return {
    prepare(q){return new Query(q);},
    async batch(statements){
      sql.exec('BEGIN');try{const out=statements.map(s=>s.exec());sql.exec('COMMIT');return out;}
      catch(e){sql.exec('ROLLBACK');throw e;}
    },
  };
}
