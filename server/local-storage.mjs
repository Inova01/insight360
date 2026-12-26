import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync, createReadStream, createWriteStream, statSync, existsSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
const here=dirname(fileURLToPath(import.meta.url));
export function createD1(path=':memory:'){
 const sqlite=new DatabaseSync(path);
 sqlite.exec('PRAGMA journal_mode=WAL;');
 if(!sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='cms_items'").get()){
   sqlite.exec(readFileSync(join(here,'..','drizzle','0000_cms.sql'),'utf8'));
 }
 sqlite.exec(readFileSync(join(here,'..','drizzle','0001_studio.sql'),'utf8'));
 return {sqlite,prepare(sql){const stmt=sqlite.prepare(sql);let values=[];return {bind(...args){values=args;return this},async first(){return stmt.get(...values)||null},async all(){return {results:stmt.all(...values)}},async run(){return stmt.run(...values)}}}};
}
export function createBucket(path){
 mkdirSync(path,{recursive:true});
 const target=id=>{if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid media ID');return join(path,id)};
 return {async put(id,body){await pipeline(Readable.fromWeb(body),createWriteStream(target(id)))},async get(id){const p=target(id);return existsSync(p)?{body:Readable.toWeb(createReadStream(p)),size:statSync(p).size}:null},async delete(id){const p=target(id);if(existsSync(p))unlinkSync(p)}};
}
