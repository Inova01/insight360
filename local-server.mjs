import http from 'node:http';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import worker from './dist/server/index.js';
import {createD1,createBucket} from './server/local-storage.mjs';
const root=dirname(fileURLToPath(import.meta.url)),data=join(root,'local-data');mkdirSync(data,{recursive:true});
const owner='owner@local.insight360.test', env={DB:createD1(join(data,'cms.sqlite')),BUCKET:createBucket(join(data,'media')),CMS_OWNER_EMAIL:owner,COMMUNITY_LOCAL:"1",API_FOOTBALL_KEY:process.env.API_FOOTBALL_KEY,SPORTSDB_API_KEY:process.env.SPORTSDB_API_KEY};
const port=Number(process.env.PORT||8784),host='127.0.0.1';
const server=http.createServer(async(req,res)=>{
 try{
  const headers=new Headers();for(const [k,v] of Object.entries(req.headers)){if(Array.isArray(v))for(const x of v)headers.append(k,x);else if(v!==undefined)headers.set(k,v)}
  // This server is deliberately loopback-only, for local testing. It is never deployed.
  headers.set('oai-authenticated-user-id','local-owner');headers.set('oai-authenticated-user-email',owner);
  const url=new URL(req.url,'http://'+host+':'+port);const options={method:req.method,headers};if(!['GET','HEAD'].includes(req.method)){options.body=Readable.toWeb(req);options.duplex='half'}
  const response=await worker.fetch(new Request(url,options),env);res.writeHead(response.status,Object.fromEntries(response.headers));if(response.body)Readable.fromWeb(response.body).pipe(res);else res.end();
 }catch(err){res.writeHead(500,{'content-type':'text/plain; charset=utf-8'});res.end('Le serveur local a rencontré une erreur.');console.error(err.message)}
});
server.on('error',err=>{
 if(err.code==='EADDRINUSE')console.error('Port '+port+' deja utilise. Fermez le serveur precedent ou choisissez un autre PORT.');
 else console.error('Erreur serveur : '+err.message);
 process.exitCode=1;
});
server.listen(port,host,()=>console.log('Insight360 local — Site : http://'+host+':'+port+' | Studio : http://'+host+':'+port+'/admin\nDonnées persistantes dans local-data/. Usage local uniquement.'));
