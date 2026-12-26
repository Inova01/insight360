import {readFileSync,writeFileSync,mkdirSync,cpSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const dist=join(root,'dist');
const files={'community.js':'text/javascript; charset=utf-8','community.css':'text/css; charset=utf-8','community.json':'application/json; charset=utf-8','index.html':'text/html; charset=utf-8','style.css':'text/css; charset=utf-8','expanded.css':'text/css; charset=utf-8','scores.css':'text/css; charset=utf-8','content.js':'text/javascript; charset=utf-8','app-v2.js':'text/javascript; charset=utf-8','featured-carousel.js':'text/javascript; charset=utf-8','featured-carousel.css':'text/css; charset=utf-8','video-links.js':'text/javascript; charset=utf-8','videos.js':'text/javascript; charset=utf-8','videos.css':'text/css; charset=utf-8','videos.json':'application/json; charset=utf-8','support.js':'text/javascript; charset=utf-8','support.css':'text/css; charset=utf-8','responsive.css':'text/css; charset=utf-8','donations.json':'application/json; charset=utf-8','sport-data.js':'text/javascript; charset=utf-8','sport-hub.js':'text/javascript; charset=utf-8','sport-hub.css':'text/css; charset=utf-8','sportsdesk.json':'application/json; charset=utf-8','scores.js':'text/javascript; charset=utf-8','articles.json':'application/json; charset=utf-8','admin.html':'text/html; charset=utf-8','admin.css':'text/css; charset=utf-8','admin.js':'text/javascript; charset=utf-8','cms-public.js':'text/javascript; charset=utf-8','cms-public.css':'text/css; charset=utf-8'};
const assets=Object.fromEntries(Object.entries(files).map(([name,type])=>['/'+name,[readFileSync(join(dist,name),'utf8'),type]]));
const worker=readFileSync(join(dist,'sport-data.js'),'utf8')+'\n'+readFileSync(join(root,'server','sport-details.mjs'),'utf8')+'\n'+readFileSync(join(dist,'video-links.js'),'utf8')+'\n'+readFileSync(join(root,'server','cms-worker.mjs'),'utf8')+'\n'+readFileSync(join(root,'server','community.mjs'),'utf8')+'\n'+readFileSync(join(root,'server','scores-worker.mjs'),'utf8');
mkdirSync(join(dist,'server'),{recursive:true});
writeFileSync(join(dist,'server','index.js'),worker+'\nconst assets='+JSON.stringify(assets)+';\nexport default makeWorker(assets);\n');
cpSync(join(root,'drizzle'),join(dist,'drizzle'),{recursive:true});
// Optional, account-specific hosting configuration is excluded from Git.
if(existsSync(join(root,'.openai','hosting.json'))){mkdirSync(join(dist,'.openai'),{recursive:true});cpSync(join(root,'.openai','hosting.json'),join(dist,'.openai','hosting.json'));}
console.log('Worker and embedded static assets built.');
