import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import worker from './dist/server/index.js';
import {createD1,createBucket} from './server/local-storage.mjs';
const folder=mkdtempSync(join(tmpdir(),'insight360-cms-'));
const env={DB:createD1(join(folder,'cms.sqlite')),BUCKET:createBucket(join(folder,'media')),CMS_OWNER_EMAIL:'owner@example.test'};
const origin='https://site.test', owner='owner@example.test',editor='writer@example.test';
let count=0;
async function req(path,method='GET',body,actor,expected=200,customOrigin=origin){
 const headers={Origin:customOrigin};if(actor){headers['oai-authenticated-user-id']='testuser';headers['oai-authenticated-user-email']=actor;}
 if(body&&!(body instanceof FormData)){headers['Content-Type']='application/json';body=JSON.stringify(body)}
 const r=await worker.fetch(new Request(origin+path,{method,headers,body}),env);
 assert.equal(r.status,expected,path+' '+await r.clone().text());count++;return r.headers.get('content-type')?.includes('json')?r.json():r;
}
const A='/api/cms/';
await req('/admin','GET',undefined,undefined,200);
await req(A+'admin','GET',undefined,undefined,403);
await req(A+'admin','GET',undefined,'stranger@example.test',403);
assert.equal((await req(A+'session','GET',undefined,owner)).actor.role,'owner');
await req(A+'users','POST',{email:editor,name:'Rédacteur',role:'editor'},owner,201);
const draft=(await req(A+'articles','POST',{title:'Article brouillon',content:'Texte privé',status:'published'},editor,201)).item;
assert.equal(draft.status,'draft');
assert.equal((await req(A+'public')).articles.length,0);
const pub=(await req(A+'articles','POST',{title:'Article public',content:'## Introduction\nUn vrai contenu.\n\nAutre paragraphe.',status:'published',featured:true,category:'Football',seoTitle:'Test SEO',image:'javascript:alert(1)'},owner,201)).item;
assert.equal(pub.image,'');assert.equal(pub.status,'published');
assert.equal((await req(A+'public')).articles.length,1);
assert.equal((await req(A+'public')).articles[0].title,'Article public');
const seo=await req('/?article='+pub.id);assert((await seo.text()).includes('<title>Test SEO</title>'));
await req(A+'articles/'+pub.id,'POST',{title:'Tentative',content:'X',status:'published'},editor,403);
await req(A+'users','POST',{email:'oops@example.test',role:'admin'},editor,403);
await req(A+'settings/site','POST',{title:'Blocage CSRF'},owner,403,'https://evil.test');
await req(A+'settings/site','POST',{title:'Insight360 Studio',showDemo:false},owner,200);
assert.equal((await req(A+'public')).settings.title,'Insight360 Studio');
const socialDefaults=(await req(A+'public')).settings;
assert.equal(socialDefaults.facebook,'https://www.facebook.com/share/18rPwaiNeu/?mibextid=wwXIfr');
assert.equal(socialDefaults.x,'https://x.com/insigh360?s=11');
assert.equal(socialDefaults.tiktok,'https://www.tiktok.com/@mydenizard01');
await req(A+'settings/site','POST',{facebook:'https://www.facebook.com/insight360',x:'https://x.com/insight360test',tiktok:'https://www.tiktok.com/@insight360test'},owner,200);
const socialSettings=(await req(A+'public')).settings;
assert.equal(socialSettings.facebook,'https://www.facebook.com/insight360');
assert.equal(socialSettings.x,'https://x.com/insight360test');
assert.equal(socialSettings.tiktok,'https://www.tiktok.com/@insight360test');
await req(A+'settings/site','POST',{facebook:'https://facebook.com.evil.test/',x:'javascript:alert(1)',tiktok:'http://tiktok.com/@test'},owner,200);
const invalidSocial=(await req(A+'public')).settings;
assert.equal(invalidSocial.facebook,'');assert.equal(invalidSocial.x,'');assert.equal(invalidSocial.tiktok,'');

await req(A+'pages','POST',{title:'Notre rédaction',content:'Équipe éditoriale',published:true},owner,201);
assert.equal((await req(A+'public')).pages.length,1);
await req(A+'categories','POST',{name:'Cyclisme'},owner,201);
assert((await req(A+'public')).categories.includes('Cyclisme'));
const scheduled=(await req(A+'articles','POST',{title:'Programmé',content:'Texte',status:'scheduled',publishAt:'2099-01-01T12:00:00Z'},owner,201)).item;
assert.equal((await req(A+'public')).articles.length,1);
await req(A+'comments','POST',{article:pub.id,name:'Lecteur',text:'Merci'},undefined,200);
assert.equal((await req(A+'comments?article='+pub.id)).comments.length,0);
const admin=await req(A+'admin','GET',undefined,owner);
await req(A+'comments/'+admin.comments[0].id,'POST',{status:'approved'},owner,200);
assert.equal((await req(A+'comments?article='+pub.id)).comments.length,1);
await req(A+'newsletter','POST',{email:'reader@example.test',consent:true},undefined,200);
await req(A+'view','POST',{},undefined,200);
const form=new FormData();form.append('file',new Blob([new Uint8Array([137,80,78,71,13,10,26,10])],{type:'image/png'}),'example.png');
const media=(await req(A+'upload','POST',form,owner,201)).item;const mediaResp=await req(media.url);assert.equal(mediaResp.headers.get('content-type'),'image/png');
assert.equal((await req(A+'admin','GET',undefined,owner)).metrics[0].views,1);
assert.equal((await req(A+'admin','GET',undefined,owner)).newsletter.length,1);
await req(A+'backup','GET',undefined,editor,403);
assert((await req(A+'backup','GET',undefined,owner)).articles.length>=3);
await req(A+'articles/'+scheduled.id,'DELETE',undefined,owner,200);
env.DB.sqlite.close();env.DB=createD1(join(folder,'cms.sqlite'));assert.equal((await req(A+'public')).articles[0].title,'Article public');

const pinned=[];
for(let i=1;i<=5;i++){const a=(await req(A+'articles','POST',{title:'Position '+i,content:'Article de test',status:'published',featuredPosition:i},owner,201)).item;assert.equal(a.featuredPosition,i);assert.equal(a.featured,true);pinned.push(a);}
await req(A+'articles','POST',{title:'Collision',content:'Article',status:'published',featuredPosition:2},owner,409);
await req(A+'articles','POST',{title:'Hors limites',content:'Article',status:'published',featuredPosition:6},owner,400);
const unauthorized=(await req(A+'articles','POST',{title:'Redacteur',content:'Texte',status:'published',featuredPosition:1},editor,201)).item;
assert.equal(unauthorized.featuredPosition,0);assert.equal(unauthorized.featured,false);assert.equal(unauthorized.status,'draft');
await req(A+'articles/'+pinned[1].id,'POST',{title:'Position liberee',content:'Texte',status:'published',featuredPosition:0},owner,200);
const replacement=(await req(A+'articles','POST',{title:'Remplacement',content:'Texte',status:'published',featuredPosition:2},owner,201)).item;
assert.equal(replacement.featuredPosition,2);
// Video hub: public list, link allowlist, status and administrator permissions.
const vid={title:'Video de test',url:'https://www.youtube.com/watch?v=abcdefghijk',kind:'video',status:'draft'};
const vd=(await req(A+'videos','POST',vid,owner,201)).item;
assert.equal(vd.platform,'YouTube');
assert.equal((await req(A+'public')).videos.length,0);
await req(A+'videos','POST',{...vid,status:'published'},editor,403);
await req(A+'videos','POST',{...vid,url:'https://youtube.com.evil.test/watch?v=abcdefghijk'},owner,400);
await req(A+'videos','POST',{...vid,url:'javascript:alert(1)'},owner,400);
await req(A+'videos','POST',{...vid,url:'https://www.youtube.com/shorts/abcdefghijk',kind:'short',eventAt:'bad'},owner,400);
await req(A+'videos/'+vd.id,'POST',{...vid,status:'published',featured:true},owner,200);
const live=(await req(A+'videos','POST',{title:'Direct de test',url:'https://www.tiktok.com/@account/live',kind:'live',status:'published',eventAt:'2099-01-01T12:00:00Z'},owner,201)).item;
assert.equal(live.platform,'TikTok');assert.equal(live.eventAt,'2099-01-01T12:00:00.000Z');
const visible=(await req(A+'public')).videos;assert.equal(visible.length,2);assert(!('owner' in visible[0]));
assert.equal((await req(A+'admin','GET',undefined,owner)).videos.length,2);
await req(A+'videos/'+vd.id,'DELETE',undefined,owner,200);assert.equal((await req(A+'public')).videos.length,1);
// Donation links are never shipped with invented details; only admins may configure them.
const initialDonation=(await req(A+'public')).settings;
for(const key of ['portrait','professional','radio','football','terrain']){const url='/assets/denizard-'+key+'.jpg';const photo=await worker.fetch(new Request(origin+url),env);assert.equal(photo.status,200);assert.equal(photo.headers.get('Content-Type'),'image/jpeg');assert.deepEqual(Buffer.from(await photo.arrayBuffer()),readFileSync(new URL('.'+url, new URL('./dist/',import.meta.url))));}
assert.equal(initialDonation.donationPaypal,'');const approvedDonation=JSON.parse(readFileSync(new URL('./dist/donations.json',import.meta.url),'utf8'));for(const [key,val] of Object.entries(approvedDonation))assert.equal(initialDonation[key],val,key);
await req(A+'settings/site','POST',{donationPaypal:'https://paypal.com.evil.test/donate'},owner,400);
await req(A+'settings/site','POST',{donationCashapp:'https://cash.app.evil.test/$test'},owner,400);
await req(A+'settings/site','POST',{donationPaypal:'https://paypal.me/exampletest',donationCashapp:'$TestTag'},editor,403);
await req(A+'settings/site','POST',{donationPaypal:'https://paypal.me/exampletest',donationCashapp:'$TestTag',donationMoncash:'Test recipient only'},owner,200);
const support=(await req(A+'public')).settings;assert.equal(support.donationPaypal,'https://paypal.me/exampletest');assert.equal(support.donationCashapp,'$TestTag');assert.equal(support.donationMoncash,'Test recipient only');
await req(A+'settings/site','POST',{donationPaypal:'',donationCashapp:'',donationMoncash:''},owner,200);
await req(A+'settings/site','POST',{donationSogebankUsd:'TEST-USD',donationSogebankHtg:'TEST-HTG',profilePortrait:'https://example.test/portrait.webp'},owner,200);
const updatedProfile=(await req(A+'public')).settings;assert.equal(updatedProfile.donationSogebankUsd,'TEST-USD');assert.equal(updatedProfile.donationSogebankHtg,'TEST-HTG');assert.equal(updatedProfile.profilePortrait,'https://example.test/portrait.webp');assert.equal(updatedProfile.donationMoncash,'');
await req(A+'settings/site','POST',{profilePortrait:'javascript:alert(1)'},owner,200);assert.equal((await req(A+'public')).settings.profilePortrait,'');
await req(A+'settings/site','POST',{profilePortrait:'assets/denizard-portrait.jpg'},owner,200);assert.equal((await req(A+'public')).settings.profilePortrait,'assets/denizard-portrait.jpg');

// Sports desk: draft visibility, source validation, private admin, audio publishing.
const flash=(await req(A+'sportsdesk','POST',{kind:'breaking',title:'Flash test',status:'draft'},owner,201)).item;
assert.equal((await req(A+'public')).sportsdesk.length,0);
await req(A+'sportsdesk/'+flash.id,'POST',{kind:'breaking',title:'Flash test',status:'published',expiresAt:'2099-01-01T00:00:00Z'},owner,200);
await req(A+'sportsdesk','POST',{kind:'transfer',title:'Transfert test',status:'published'},owner,400);
await req(A+'sportsdesk','POST',{kind:'transfer',title:'Transfert test',status:'published',sourceUrl:'https://example.test/official',transferStatus:'confirmed'},owner,201);
await req(A+'sportsdesk','POST',{kind:'event',title:'Calendrier test',status:'published'},owner,400);
await req(A+'sportsdesk','POST',{kind:'event',title:'Calendrier test',status:'published',eventAt:'2099-01-01T12:00:00Z'},owner,201);
await req(A+'sportsdesk','POST',{kind:'podcast',title:'Audio test',status:'published',audio:'javascript:alert(1)'},owner,400);
const audioForm=new FormData();audioForm.append('file',new Blob([new Uint8Array([73,68,51])],{type:'audio/mpeg'}),'test.mp3');
const track=(await req(A+'upload','POST',audioForm,owner,201)).item;
await req(A+'sportsdesk','POST',{kind:'podcast',title:'Episode test',status:'published',audio:track.url},owner,201);
await req(A+'media/'+track.id,'DELETE',undefined,owner,400);
await req(A+'sportsdesk','POST',{kind:'haiti',title:'Test',status:'published'},editor,403);
await req(A+'sportsdesk','POST',{kind:'haiti',title:'Test',status:'published'},owner,201);
const desk=(await req(A+'public')).sportsdesk;assert.equal(desk.length,5);assert(desk.every(r=>!('owner' in r)));assert.equal((await req(A+'admin','GET',undefined,editor)).sportsdesk,undefined);
await req(A+'sportsdesk/'+flash.id,'DELETE',undefined,owner,200);assert.equal((await req(A+'public')).sportsdesk.length,4);
console.log('PASS:',count,'CMS checks — persistent SQLite, roles, drafts, published articles, schedules, media, comments, newsletter, SEO, settings, analytics, backup, CSRF.');
