import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import worker from './dist/server/index.js';
import {createD1} from './server/local-storage.mjs';
const host='https://site.test',A='/api/cms/',C='/api/community/';
const owner='owner@example.test',admin='denizard@example.test',editor='journalist@example.test',other='chroniqueur@example.test';
const dir=mkdtempSync(join(tmpdir(),'insight360-studio-'));
const dbPath=join(dir,'studio.sqlite');
// Simulate a database made by the previous release, without the new metrics table.
const legacy=new DatabaseSync(dbPath);legacy.exec(readFileSync(new URL('./drizzle/0000_cms.sql',import.meta.url),'utf8'));legacy.close();
const env={DB:createD1(dbPath),CMS_OWNER_EMAIL:owner,CMS_DENIZARD_EMAIL:admin};let count=0;
async function req(path,method='GET',data,actor,status=200,origin=host){
 const headers={Origin:origin};if(data!==undefined)headers['Content-Type']='application/json';
 if(actor){headers['oai-authenticated-user-email']=actor;headers['oai-authenticated-user-id']='trusted-test-account'}
 const r=await worker.fetch(new Request(host+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)}),env);
 assert.equal(r.status,status,path+' '+(r.status!==status?await r.clone().text():''));
 count++;
 return r.headers.get('content-type')?.includes('application/json')?r.json():r.text();
}
const past='2024-01-01T12:00:00Z',future='2099-01-01T12:00:00Z';
try{
 // Denizard can hire/authorize editorial contributors, not grant administrator power.
 assert.equal((await req(A+'session','GET',undefined,admin)).actor.role,'admin');
 await req(A+'users','POST',{email:editor,name:'Journalist Test',specialty:'journaliste',role:'editor'},admin,201);
 await req(A+'users','POST',{email:other,name:'Chroniqueur Test',specialty:'chroniqueur',role:'editor'},admin,201);
 await req(A+'users','POST',{email:'rogue@example.test',role:'admin'},admin,403);
 await req(A+'users','POST',{email:admin,role:'editor'},owner,400);
 await req(A+'users','POST',{email:editor,role:'editor'},admin,409);
 const third=(await req(A+'users','POST',{email:'admin2@example.test',role:'admin'},owner,201)).item;
 await req(A+'users/'+encodeURIComponent(third.id),'DELETE',undefined,admin,403);
 await req(A+'users/'+encodeURIComponent(editor),'POST',{email:editor,role:'admin'},admin,403);
 await req(A+'users','POST',{email:'bad@example.test'},editor,403);
 assert((await req(A+'admin','GET',undefined,admin)).users.every(x=>x.role==='editor'));
 // Assign an unpublished article and a mission. Neither identity nor brief is public.
 const article=(await req(A+'articles','POST',{title:'Draft entrusted',content:'Draft private',status:'draft',assignee:editor},admin,201)).item;
 assert((await req(A+'admin','GET',undefined,editor)).articles.some(x=>x.id===article.id));
 assert(!(await req(A+'admin','GET',undefined,other)).articles.some(x=>x.id===article.id));
 await req(A+'articles/'+article.id,'POST',{title:'Editorial revision',content:'Revision',status:'published',assignee:other},editor,200);
 let a=(await req(A+'admin','GET',undefined,owner)).articles.find(x=>x.id===article.id);
 assert.equal(a.status,'draft');assert.equal(a.assignee,editor);
 await req(A+'articles/'+article.id,'DELETE',undefined,editor,403);
 const task=(await req(A+'editorial_tasks','POST',{title:'Match mission',assignee:editor,dueAt:future,priority:'urgent',status:'todo',brief:'Private editorial brief',article:article.id},admin,201)).item;
 assert.equal((await req(A+'admin','GET',undefined,editor)).editorial_tasks.length,1);
 assert.equal((await req(A+'admin','GET',undefined,other)).editorial_tasks.length,0);
 await req(A+'editorial_tasks/'+task.id,'POST',{status:'review',progress:'Ready',assignee:other,title:'No overwrite'},editor);
 const saved=(await req(A+'admin','GET',undefined,admin)).editorial_tasks[0];assert.equal(saved.assignee,editor);assert.equal(saved.title,'Match mission');assert.equal(saved.status,'review');
 await req(A+'editorial_tasks/'+task.id,'POST',{status:'done'},editor,403);
 await req(A+'editorial_tasks/'+task.id,'POST',{status:'writing'},other,403);
 await req(A+'editorial_tasks/'+task.id,'DELETE',undefined,editor,403);
 await req(A+'editorial_tasks/'+task.id,'POST',{...saved,status:'done'},admin);
 await req(A+'editorial_tasks/'+task.id,'POST',{status:'review'},editor,403);
 // Scheduled publication is effective only at the scheduled timestamp.
 const scheduled=(await req(A+'articles','POST',{title:'Future article',content:'Unpublished body',status:'scheduled',publishAt:future,assignee:editor},admin,201)).item;
 assert(!(await req(A+'admin','GET',undefined,editor)).articles.some(x=>x.id===scheduled.id));
 const live=(await req(A+'articles','POST',{title:'Scheduled live',desc:'Teaser',content:'Visible article',status:'scheduled',publishAt:past,assignee:editor},admin,201)).item;
 for(const [type,p] of [['videos',{title:'Timed video',url:'https://www.youtube.com/watch?v=abcdefghijk'}],['sportsdesk',{kind:'breaking',title:'Timed flash'}],['community_posts',{kind:'alert',title:'Timed notification',body:'Test alert'}]]){
  await req(A+type,'POST',{...p,status:'scheduled',publishAt:future},admin,201);
  await req(A+type,'POST',{...p,title:p.title+' active',status:'scheduled',publishAt:past},admin,201);
  await req(A+type,'POST',{...p,status:'scheduled'},admin,400);
 }
 const pub=await req(A+'public');assert(pub.articles.some(x=>String(x.id)===live.id));assert(!pub.articles.some(x=>String(x.id)===scheduled.id));assert(!JSON.stringify(pub).includes(editor));assert(!JSON.stringify(pub).includes('Private editorial brief'));
 assert.equal(pub.videos.length,1);assert.equal(pub.videos[0].status,'published');assert.equal(pub.sportsdesk.length,1);assert.equal(pub.sportsdesk[0].status,'published');
 assert.equal((await req(C+'public')).posts.filter(x=>x.kind==='alert').length,1);
 await req(A+'community_posts','POST',{title:'Invalid alert',kind:'alert',status:'scheduled',publishAt:future,endsAt:past},admin,400);
 const poll=(await req(A+'community_posts','POST',{kind:'poll',title:'Scheduled poll',options:'A\nB',status:'scheduled',publishAt:past},admin,201)).item;
 await req(A+'community_posts/'+poll.id,'POST',{kind:'poll',title:'Scheduled poll',options:'A\nC',status:'published'},admin,400);
 // Manual payment ledger; exact amounts, no public or writer access.
 const entry={kind:'donation',currency:'HTG',amount:'123.45',method:'Manual test',status:'confirmed',receivedAt:past,reference:'private-reference'};
 const contribution=(await req(A+'contributions','POST',entry,admin,201)).item;assert.equal(contribution.amountMinor,12345);
 await req(A+'contributions','POST',{...entry,amount:'-10'},admin,400);
 await req(A+'contributions','POST',{...entry,amount:'1.234'},admin,400);
 await req(A+'contributions','POST',{...entry,currency:'BAD'},admin,400);
 await req(A+'contributions','POST',{...entry,member:'missing'},admin,400);
 await req(A+'contributions','POST',entry,editor,403);
 assert.equal((await req(A+'admin','GET',undefined,editor)).contributions,undefined);
 assert(!JSON.stringify(await req(A+'public')).includes('private-reference'));
 // Audience counts only published items and valid campaign events.
 const ad=(await req(A+'monetization','POST',{kind:'ad',title:'Test active ad',status:'published',description:'Test',link:'https://example.test/ad'},admin,201)).item;
 const noAd=(await req(A+'monetization','POST',{kind:'ad',title:'Test inactive ad',status:'draft'},admin,201)).item;
 for(const event of [{kind:'article-view',id:live.id},{kind:'article-view',id:live.id},{kind:'ad-impression',id:ad.id},{kind:'ad-click',id:ad.id}])await req(A+'audience','POST',event);
 await req(A+'audience','POST',{kind:'article-view',id:scheduled.id},undefined,404);
 await req(A+'audience','POST',{kind:'ad-click',id:noAd.id},undefined,404);
 await req(A+'audience','POST',{kind:'unknown',id:ad.id},undefined,400);
 await req(A+'audience','POST',{kind:'ad-click',id:ad.id},undefined,403,'https://evil.test');
 const audience=(await req(A+'admin','GET',undefined,admin)).audience;assert(audience.available);assert.equal(audience.rows.find(x=>x.kind==='article-view').total,2);assert.equal(audience.rows.find(x=>x.kind==='ad-click').total,1);
 assert.equal((await req(A+'admin','GET',undefined,editor)).audience,undefined);
 // SEO, canonical URLs, Sitemap, robots and no text leak for restricted articles.
 await req(A+'settings/site','POST',{siteUrl:'https://example.test/',seoVerification:'safe_token-123',seoIndex:true},admin);
 await req(A+'settings/site','POST',{siteUrl:'javascript:alert(1)'},admin,400);
 const premium=(await req(A+'articles','POST',{title:'Premium SEO',desc:'Public teaser',content:'NEVER_INDEX_THIS_SECRET',access:'premium',status:'published'},admin,201)).item;
 const html=await req('/?article='+premium.id);
 assert(html.includes('https://example.test/?article='+premium.id));assert(html.includes('Public teaser'));assert(html.includes('google-site-verification'));assert(html.includes('application/ld+json'));assert(!html.includes('NEVER_INDEX_THIS_SECRET'));
 const articleHtml=await req('/?article='+live.id);assert(articleHtml.includes('Visible article'));
 const sitemap=await req('/sitemap.xml');assert(sitemap.includes('https://example.test/?article='+live.id));assert(!sitemap.includes('https://example.test/?article='+scheduled.id));assert(!sitemap.includes('/admin'));
 const robots=await req('/robots.txt');assert(robots.includes('Disallow: /admin'));assert(robots.includes('Sitemap: https://example.test/sitemap.xml'));
 await req(A+'settings/site','POST',{seoIndex:false},admin);
 assert((await req('/robots.txt')).includes('Disallow: /\n'));assert((await req('/')).includes('noindex,nofollow'));
 assert((await req('/admin')).includes('noindex,nofollow'));
 env.DB.sqlite.close();env.DB=createD1(dbPath);assert.equal((await req(A+'admin','GET',undefined,admin)).contributions.length,1);
 console.log('PASS: '+count+' Studio checks — migration, permissions, assignments, scheduling, notifications, audited manual contributions, aggregate audience, SEO/privacy and persistence.');
}finally{env.DB.sqlite.close();rmSync(dir,{recursive:true,force:true})}
