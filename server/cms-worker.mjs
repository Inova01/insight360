const CMS_TYPES = new Set(['articles','videos','sportsdesk','community_posts','monetization','commercial_requests','editorial_tasks','contributions','categories','media','pages','comments','newsletter','users','settings']);
const CMS_PROFILE_ASSETS = {profilePortrait:'assets/denizard-portrait.jpg', profileProfessional:'assets/denizard-professional.jpg', profileRadio:'assets/denizard-radio.jpg', profileFootball:'assets/denizard-football.jpg', profileTerrain:'assets/denizard-terrain.jpg'};
const SITE_DEFAULTS = {
 title:'Insight360', tagline:'Le sport, sans frontières.', intro:'Des terrains de quartier aux plus grandes arènes. Les histoires, la passion et le regard qui font la différence.',
 about:'Le regard de Denizard Choumy, journaliste et chroniqueur sportif, sur Haïti, le sport international et la vie sportive locale.',
 accent:'#ed322d', logo:'', facebook:'https://www.facebook.com/share/18rPwaiNeu/?mibextid=wwXIfr', x:'https://x.com/insigh360?s=11', tiktok:'https://www.tiktok.com/@mydenizard01', seoTitle:'Insight360 — Denizard Choumy', siteUrl:'',seoIndex:true,seoVerification:'',seoDescription:'Le sport haïtien et international, actualités, analyses, chroniques et résultats.',
 footer:'Haïti au cœur. Le monde en jeu.', showDemo:true, scores:true, comments:true, newsletter:true, sponsorName:'', sponsorText:'', sponsorLink:'', donationMessage:'', donationBeneficiary:'', donationUnibankUsd:'', donationUnibankHtg:'', donationSogebankUsd:'', donationSogebankHtg:'', ...CMS_PROFILE_ASSETS, donationPaypal:'', donationZelle:'', donationCashapp:'', donationWesternunion:'', donationMoncash:'', donationNatcash:'', donationSogebank:'', donationUnibank:'', donationBnc:''
};
const CMS_EMAIL = s => String(s||'').trim().toLowerCase();
const CMS_EMAIL_OK = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;
const CMS_NOW = ()=>new Date().toISOString();
const CMS_ADMIN = actor=>actor && ['owner','admin'].includes(actor.role);
const CMS_TEXT = (v,max=5000)=>String(v??'').trim().slice(0,max);
const CMS_URL = v=>{const s=CMS_TEXT(v,1500);if(/^\/media\/[a-f0-9-]{36}$/.test(s))return s;try {const u=new URL(s);return u.protocol==='https:'?u.href:'';}catch{return '';}};
const CMS_SOCIAL_HOSTS={facebook:['facebook.com'],x:['x.com','twitter.com'],tiktok:['tiktok.com']};
function CMS_SOCIAL(key,value){
 try{const url=new URL(CMS_TEXT(value,1500));const host=url.hostname.toLowerCase();
  return url.protocol==='https:'&&!url.username&&!url.password&&CMS_SOCIAL_HOSTS[key].some(h=>host===h||host.endsWith('.'+h))?url.href:'';
 }catch{return '';}
}
const CMS_JSON = (data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function cmsError(message,status=400){const e=new Error(message);e.status=status;throw e}
function cmsRow(r){return r?{...JSON.parse(r.data),id:r.id,createdAt:r.created_at,updatedAt:r.updated_at,owner:r.owner}:null}
async function cmsList(db,type,limit=2000){return (await db.prepare('SELECT * FROM cms_items WHERE type = ? ORDER BY updated_at DESC LIMIT ?').bind(type,limit).all()).results.map(cmsRow)}
async function cmsGet(db,type,id){return cmsRow(await db.prepare('SELECT * FROM cms_items WHERE type = ? AND id = ?').bind(type,id).first())}
async function cmsPut(db,type,id,data,owner=''){const now=CMS_NOW();await db.prepare('INSERT INTO cms_items(type,id,data,owner,created_at,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(type,id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at').bind(type,id,JSON.stringify(data),owner,now,now).run();return cmsGet(db,type,id)}
async function cmsDelete(db,type,id){await db.prepare('DELETE FROM cms_items WHERE type = ? AND id = ?').bind(type,id).run()}
async function cmsSettings(db){const item=await cmsGet(db,'settings','site');const settings={...SITE_DEFAULTS,...PUBLIC_DONATION_DEFAULTS,...(item||{})};
 // Legacy Studio records predate the beneficiary field; retain any configured values.
 if(item&&!Object.hasOwn(item,'donationBeneficiary'))for(const [k,v] of Object.entries(PUBLIC_DONATION_DEFAULTS))if(!settings[k])settings[k]=v;
 return settings;
}
function cmsPublicArticle(a){return a.status==='published'||(a.status==='scheduled'&&a.publishAt&&a.publishAt<=CMS_NOW())}
async function cmsActor(req,env){
 const email=CMS_EMAIL(req.headers.get('oai-authenticated-user-email'));
 const uid=req.headers.get('oai-authenticated-user-id');
 if(!uid||!email)return null;
 if(env.CMS_OWNER_EMAIL&&email===CMS_EMAIL(env.CMS_OWNER_EMAIL))return {email,role:'owner',name:'Administrateur principal'};
 // Optionally allow explicitly configured editor email at deployment, never a browser supplied identity.
 if(env.CMS_DENIZARD_EMAIL&&email===CMS_EMAIL(env.CMS_DENIZARD_EMAIL))return {email,role:'admin',name:'Denizard Choumy'};
 const account=await cmsGet(env.DB,'users',email);if(!account||!account.active||!['admin','editor'].includes(account.role))return null;
 return {email,role:account.role,name:account.name||email};
}
function cmsSameOrigin(req){const origin=req.headers.get('Origin');if(!origin||origin!==new URL(req.url).origin)cmsError('Origine de la requête non autorisée.',403)}
async function cmsBody(req){const type=req.headers.get('content-type')||'';if(!type.includes('application/json'))cmsError('Format JSON requis.',415);const raw=await req.text();if(raw.length>500000)cmsError('Document trop volumineux.',413);try{return JSON.parse(raw)}catch{cmsError('JSON invalide.');}}
function cmsArticle(data,actor,old){
 const title=CMS_TEXT(data.title,180), content=CMS_TEXT(data.content,60000);
 if(!title||!content)cmsError('Le titre et le texte sont obligatoires.');
 let status=['draft','published','scheduled'].includes(data.status)?data.status:'draft';
 const requestedPosition=Number(data.featuredPosition||0);
 if(CMS_ADMIN(actor)&&(!Number.isInteger(requestedPosition)||requestedPosition<0||requestedPosition>5))cmsError('Choisissez une position de 1 à 5.');
 const featuredPosition=CMS_ADMIN(actor)?requestedPosition:0;
 const featured=CMS_ADMIN(actor)&&(featuredPosition>0||(!('featuredPosition' in data)&&Boolean(data.featured)));
 if(!CMS_ADMIN(actor))status='draft';
 let publishAt='';if(status==='scheduled'){const d=new Date(data.publishAt);if(!Number.isFinite(+d))cmsError('Date de publication invalide.');publishAt=d.toISOString();}
 if(status==='published')publishAt=old&&cmsPublicArticle(old)?old.publishAt||CMS_NOW():CMS_NOW();
 const sections=content.split(/\n\s*\n/).filter(Boolean).map((p,i)=>{
   const lines=p.split('\n');if(lines[0].startsWith('## '))return [lines[0].slice(3),lines.slice(1).join('\n')];
   return [i===0?'Introduction':'',p];
 });
 return {title,access:CMS_ADMIN(actor)?(data.access==='premium'?'premium':'public'):(old?.access||'public'),desc:CMS_TEXT(data.desc,600),category:CMS_TEXT(data.category,80)||'International',sport:CMS_TEXT(data.sport,80)||'Sport',topic:CMS_TEXT(data.topic,80)||'Actualité',blog:data.blog!==false,featured,featuredPosition,status,publishAt,content,body:sections,time:Math.max(1,Math.ceil(content.split(/\s+/).length/200)),photo:'stadium',image:CMS_URL(data.image),video:CMS_URL(data.video),author:CMS_TEXT(data.author,100)||actor.name,seoTitle:CMS_TEXT(data.seoTitle,180),seoDescription:CMS_TEXT(data.seoDescription,500),demo:false};
}
async function cmsVideo(data,env,old){
 const title=CMS_TEXT(data.title,180), parsed=insightVideoLinks.parse(data.url);
 if(!title||!parsed)cmsError('Titre et lien valide de video (YouTube, Facebook, TikTok, Instagram ou fichier MP4) obligatoires.');
 if(parsed.mode==='video'){const m=await cmsGet(env.DB,'media',parsed.url.slice(7));if(!m||m.private||m.mime!=='video/mp4')cmsError('Choisissez un fichier MP4 de la mediatheque.');}
 const kind=['video','live','replay','short'].includes(data.kind)?data.kind:parsed.kind;
 const publication=studioPublication(data,old),status=publication.status;
 let eventAt='';if(data.eventAt){const date=new Date(data.eventAt);if(!Number.isFinite(+date))cmsError('Date du direct invalide.');eventAt=date.toISOString();}
 return {title,url:parsed.url,kind,...publication,platform:parsed.platform,description:CMS_TEXT(data.description,1000),image:CMS_URL(data.image),eventAt,featured:data.featured===true};
}
async function cmsDesk(data,env,old){
 const publication=studioPublication(data,old),kind=data.kind,title=CMS_TEXT(data.title,180),status=publication.status;
 if(!['breaking','transfer','haiti','podcast','event'].includes(kind)||!title)cmsError('Type et titre obligatoires.');
 const https=value=>{try{const u=new URL(CMS_TEXT(value,1500));return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return ''}};
 const date=value=>{if(!value)return '';const d=new Date(value);if(!Number.isFinite(+d))cmsError('Date invalide.');return d.toISOString()};
 const sourceUrl=https(data.sourceUrl),eventAt=date(data.eventAt),expiresAt=date(data.expiresAt);
 let audio='';
 if(data.audio){audio=CMS_URL(data.audio);if(audio.startsWith('/media/')){const m=await cmsGet(env.DB,'media',audio.slice(7));if(!m||!m.mime.startsWith('audio/'))cmsError('Choisissez un fichier audio de la mediatheque.');}else if(!https(audio)||!/\.(mp3|m4a|ogg|wav|aac)(?:\?|$)/i.test(audio))cmsError('Lien audio direct HTTPS requis.');}
 if(status!=='draft'&&kind==='transfer'&&!sourceUrl)cmsError('Une source HTTPS est obligatoire pour un transfert.');
 if(status!=='draft'&&kind==='podcast'&&!audio&&!sourceUrl)cmsError('Ajoutez un audio ou un lien vers un episode.');
 if(status!=='draft'&&kind==='event'&&!eventAt)cmsError('Date du rendez-vous obligatoire.');
 return {kind,title,...publication,summary:CMS_TEXT(data.summary,800),body:CMS_TEXT(data.body,30000),sourceUrl,image:CMS_URL(data.image),audio,eventAt,expiresAt,featured:data.featured===true,transferStatus:data.transferStatus==='confirmed'?'confirmed':'rumor'};
}
function cmsDonationLink(key,value){
 const raw=CMS_TEXT(value,1500);if(!raw)return '';
 if(key==='donationCashapp'&&/^\$[A-Za-z0-9]{1,20}$/.test(raw))return raw;
 try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port){
  if(key==='donationPaypal'&&['paypal.com','www.paypal.com','paypal.me','www.paypal.me'].includes(u.hostname)&&u.pathname!=='/')return u.href;
  if(key==='donationCashapp'&&['cash.app','www.cash.app'].includes(u.hostname)&&/^\/\$[A-Za-z0-9]{1,20}\/?$/.test(u.pathname))return u.href;
 }}catch{}
 cmsError('Utilisez un lien PayPal officiel ou un identifiant / lien Cash App valide.');
}
function cmsCleanSettings(data){
 const cleaned={};for(const [key,def] of Object.entries(SITE_DEFAULTS)){
   if(!(key in data))continue;
   if(typeof def==='boolean')cleaned[key]=Boolean(data[key]);
   else if(key==='siteUrl')cleaned[key]=studioSiteUrl(data[key]);
   else if(key==='seoVerification'){const v=CMS_TEXT(data[key],200);if(v&&!/^[A-Za-z0-9_-]+$/.test(v))cmsError('Code de vérification invalide.');cleaned[key]=v;}
   else if(['donationPaypal','donationCashapp'].includes(key))cleaned[key]=cmsDonationLink(key,data[key]);
   else if(Object.hasOwn(CMS_SOCIAL_HOSTS,key))cleaned[key]=CMS_SOCIAL(key,data[key]);
   else if(Object.hasOwn(CMS_PROFILE_ASSETS,key))cleaned[key]=data[key]===CMS_PROFILE_ASSETS[key]?data[key]:CMS_URL(data[key]);
   else if(['logo','sponsorLink'].includes(key))cleaned[key]=CMS_URL(data[key]);
   else if(key==='accent')cleaned[key]=/^#[a-fA-F0-9]{6}$/.test(data[key])?data[key]:def;
   else cleaned[key]=CMS_TEXT(data[key],key==='about'?6000:600);
 }return cleaned;
}
function cmsOutputArticle(a,full=false){const {owner,assignee,content,createdAt,updatedAt,...rest}=a;const article={...rest,id:Number(a.id),access:a.access==='premium'?'premium':'public'};if(article.access==='premium'&&!full){article.body=[];article.video='';article.locked=true;}return article;}
const CMS_DEFAULT_CATEGORIES=['Haiti','International','Local','Chroniques','Football','Basketball','Tennis','Multisports'];
async function cmsPublicData(env){
 const settings=await cmsSettings(env.DB);
 const articles=(await cmsList(env.DB,'articles')).filter(cmsPublicArticle).map(a=>cmsOutputArticle(a));
 const videos=(await cmsList(env.DB,'videos')).filter(cmsPublicArticle).map(studioPublicPost);
 const pages=(await cmsList(env.DB,'pages')).filter(p=>p.published).map(({id,title,content})=>({id,title,content}));
 const cats=(await cmsList(env.DB,'categories')).map(c=>c.name);
 const publicSettings=Object.fromEntries(Object.keys(SITE_DEFAULTS).map(k=>[k,settings[k]]));
 const sportsdesk=(await cmsList(env.DB,'sportsdesk')).filter(cmsPublicArticle).map(studioPublicPost);
 return {settings:publicSettings,articles,videos,sportsdesk,monetization:await monetizationPublic(env),pages,categories:[...new Set([...CMS_DEFAULT_CATEGORIES,...cats])]};
}
async function cmsAdminState(env,actor){
 const articleRows=await cmsList(env.DB,'articles');
 const articles=CMS_ADMIN(actor)?articleRows:articleRows.filter(a=>studioEditorCanRead(a,actor));
 const categories=await cmsList(env.DB,'categories');
 const media=(await cmsList(env.DB,'media')).filter(m=>CMS_ADMIN(actor)||!m.private);
 const editorial_tasks=(await cmsList(env.DB,'editorial_tasks')).filter(t=>CMS_ADMIN(actor)||t.assignee===actor.email);
 let result={actor,articles,categories,media,editorial_tasks,defaultCategories:CMS_DEFAULT_CATEGORIES};
 if(CMS_ADMIN(actor)){const metrics=(await env.DB.prepare('SELECT * FROM cms_metrics ORDER BY day DESC LIMIT 30').all()).results;result={...result,settings:await cmsSettings(env.DB),videos:await cmsList(env.DB,'videos'),sportsdesk:await cmsList(env.DB,'sportsdesk'),community_posts:await Promise.all((await cmsList(env.DB,'community_posts')).map(async entry=>entry.kind==='poll'?{...entry,result:await communityPollResult(env,entry,null)}:entry)),communityMembers:(await cmsList(env.DB,'community_members')).map(m=>({id:m.id,name:m.name,active:m.active!==false,createdAt:m.createdAt,premiumUntil:m.premiumUntil||'',supporterUntil:m.supporterUntil||''})),monetization:await cmsList(env.DB,'monetization'),commercial_requests:await cmsList(env.DB,'commercial_requests'),pages:await cmsList(env.DB,'pages'),comments:await cmsList(env.DB,'comments'),newsletter:await cmsList(env.DB,'newsletter'),metrics,audience:await studioAudience(env),contributions:await cmsList(env.DB,'contributions'),users:(await cmsList(env.DB,'users')).filter(u=>!studioReservedEmail(u.email,env)&&(actor.role==='owner'||u.role==='editor')),team:[{email:actor.email,name:actor.name,active:true,role:actor.role},...([[env.CMS_OWNER_EMAIL,'Propriétaire','owner'],[env.CMS_DENIZARD_EMAIL,'Denizard Choumy','admin']].filter(([email])=>email&&CMS_EMAIL(email)!==actor.email).map(([email,name,role])=>({email:CMS_EMAIL(email),name,role,active:true}))),...(await cmsList(env.DB,'users')).filter(u=>u.active&&u.email!==actor.email&&!studioReservedEmail(u.email,env)).map(({email,name,role,active,specialty})=>({email,name,role,active,specialty}))],api:{football:!!env.API_FOOTBALL_KEY,multisport:!!env.SPORTSDB_API_KEY}}}
 return result;
}
const cmsRateCache=new Map();
function cmsRate(req,kind,max){const key=kind+':'+(req.headers.get('CF-Connecting-IP')||'unknown');const now=Date.now();let r=cmsRateCache.get(key);if(!r||now-r.at>60000)r={at:now,count:0};r.count++;if(cmsRateCache.size>5000)cmsRateCache.clear();cmsRateCache.set(key,r);if(r.count>max)cmsError('Veuillez réessayer dans une minute.',429)}
async function cmsHandle(request,env){
 const u=new URL(request.url),path=u.pathname,m=request.method;
 if(!path.startsWith('/api/cms/')&&!path.startsWith('/media/'))return null;
 if(!env.DB)return CMS_JSON({error:'La base de données CMS n’est pas configurée.'},503);
 try{
   if(path.startsWith('/media/')){
     if(m!=='GET'&&m!=='HEAD')cmsError('Méthode non autorisée.',405);
     const id=path.slice(7);if(!/^[a-f0-9-]{36}$/.test(id))cmsError('Média introuvable.',404);
     const meta=await cmsGet(env.DB,'media',id),obj=meta&&!meta.private&&env.BUCKET?await env.BUCKET.get(id):null;if(!obj)cmsError('Média introuvable.',404);
     const headers={'Content-Type':meta.mime,'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff','Content-Disposition':'inline','Content-Security-Policy':"default-src 'none'"};
     return new Response(m==='HEAD'?null:obj.body,{headers});
   }
   if(path==='/api/cms/public'&&m==='GET')return CMS_JSON(await cmsPublicData(env));
   if(path==='/api/cms/audience'&&m==='POST')return await studioMetric(request,env);
   if(path==='/api/cms/view'&&m==='POST'){cmsSameOrigin(request);cmsRate(request,'view',60);await env.DB.prepare('INSERT INTO cms_metrics(day,views) VALUES(?,1) ON CONFLICT(day) DO UPDATE SET views=views+1').bind(CMS_NOW().slice(0,10)).run();return CMS_JSON({ok:true})}
   if(path==='/api/cms/comments'&&m==='GET'){
     const id=u.searchParams.get('article');const a=await cmsGet(env.DB,'articles',id||'');if(!a||!cmsPublicArticle(a)||a.access==='premium')return CMS_JSON({comments:[]});
     return CMS_JSON({comments:(await cmsList(env.DB,'comments')).filter(c=>c.article===id&&c.status==='approved').map(({name,text,createdAt})=>({name,text,createdAt}))});
   }
   if(path==='/api/cms/comments'&&m==='POST'){
     cmsSameOrigin(request);cmsRate(request,'comment',5);const p=await cmsBody(request);const s=await cmsSettings(env.DB);if(!s.comments)cmsError('Les commentaires sont désactivés.',403);
     const article=String(p.article||'');const a=await cmsGet(env.DB,'articles',article);if(!a||!cmsPublicArticle(a)||a.access==='premium')cmsError('Article introuvable.',404);
     const name=CMS_TEXT(p.name,80),text=CMS_TEXT(p.text,2500);if(!name||!text)cmsError('Nom et commentaire obligatoires.');
     await cmsPut(env.DB,'comments',crypto.randomUUID(),{article,name,text,status:'pending'});return CMS_JSON({ok:true});
   }
   if(path==='/api/cms/newsletter'&&m==='POST'){
     cmsSameOrigin(request);cmsRate(request,'newsletter',5);const p=await cmsBody(request);const s=await cmsSettings(env.DB);if(!s.newsletter)cmsError('Inscription désactivée.',403);
     const email=CMS_EMAIL(p.email);if(!CMS_EMAIL_OK(email)||p.consent!==true)cmsError('Adresse valide et consentement requis.');
     await cmsPut(env.DB,'newsletter',email,{email,consent:true});return CMS_JSON({ok:true});
   }
   if(path==='/api/cms/session'&&m==='GET'){
     const actor=await cmsActor(request,env);return CMS_JSON({actor,authenticated:!!request.headers.get('oai-authenticated-user-id'),configured:!!env.CMS_OWNER_EMAIL});
   }
   const actor=await cmsActor(request,env);if(!actor)cmsError('Accès éditorial non autorisé.',403);
   if(path==='/api/cms/admin'&&m==='GET')return CMS_JSON(await cmsAdminState(env,actor));
   if(path==='/api/cms/backup'&&m==='GET'){if(actor.role!=='owner')cmsError('Réservé au propriétaire.',403);return new Response(JSON.stringify(await cmsAdminState(env,actor),null,2),{headers:{'Content-Type':'application/json','Content-Disposition':'attachment; filename="insight360-backup.json"','Cache-Control':'no-store'}})}
   if(m!=='POST'&&m!=='DELETE')cmsError('Méthode non autorisée.',405);
   cmsSameOrigin(request);
   if(path==='/api/cms/upload'&&m==='POST'){
     if(!env.BUCKET)cmsError('Stockage non configuré.',503);
     const len=Number(request.headers.get('Content-Length'));if(len>21000000)cmsError('Fichier trop volumineux (20 Mo max).',413);
     const form=await request.formData(),file=form.get('file'),privateVideo=form.get('private')==='1';
     if(!file||typeof file==='string')cmsError('Fichier requis.');
     if(!['image/jpeg','image/png','image/webp','image/gif','video/mp4','audio/mpeg','audio/mp4','audio/ogg','audio/wav','audio/x-wav','audio/aac'].includes(file.type)||file.size>20000000)cmsError('Format non accepté ou taille supérieure à 20 Mo.');
     if(privateVideo&&(!CMS_ADMIN(actor)||file.type!=='video/mp4'))cmsError('Seuls les administrateurs peuvent importer une vidéo MP4 Premium.',403);
     const id=crypto.randomUUID();await env.BUCKET.put(id,file.stream(),{httpMetadata:{contentType:file.type}});
     const item=await cmsPut(env.DB,'media',id,{name:CMS_TEXT(file.name,150),mime:file.type,size:file.size,url:'/media/'+id,private:privateVideo},actor.email);
     return CMS_JSON({item},201);
   }
   const parts=path.split('/'),type=parts[3],id=decodeURIComponent(parts[4]||'');
   if(type==='membership'&&m==='POST'){return CMS_JSON(await monetizationGrant(env,id,await cmsBody(request),actor));}
   if(type==='community-members'&&m==='POST'){
     if(!CMS_ADMIN(actor))cmsError('Droits insuffisants.',403);
     const member=await cmsGet(env.DB,'community_members',id);if(!member)cmsError('Membre introuvable.',404);
     const p=await cmsBody(request);if(typeof p.active!=='boolean')cmsError('Statut invalide.');
     const {id:memberId,owner,createdAt,updatedAt,...data}=member;
     await cmsPut(env.DB,'community_members',memberId,{...data,active:p.active},owner);
     if(!p.active)await env.DB.prepare("DELETE FROM cms_items WHERE type='community_sessions' AND owner=?").bind(memberId).run();
     return CMS_JSON({ok:true});
   }
   if(!CMS_TYPES.has(type))cmsError('Ressource inconnue.',404);
   if(!CMS_ADMIN(actor)&&!['articles','media','editorial_tasks'].includes(type))cmsError('Droits insuffisants.',403);
   if(type==='users'&&!CMS_ADMIN(actor))cmsError('Réservé au propriétaire.',403);
   const old=id?await cmsGet(env.DB,type,id):null;
   if(id&&!old&&type!=='settings')cmsError('Élément introuvable.',404);
   if(type==='users'&&old&&(studioReservedEmail(old.email,env)||(actor.role!=='owner'&&old.role!=='editor')))cmsError('Compte protégé.',403);
   if(type==='editorial_tasks'&&!CMS_ADMIN(actor)&&(m==='DELETE'||!old||old.assignee!==actor.email))cmsError('Droits insuffisants.',403);
   if(old&&!CMS_ADMIN(actor)&&type!=='editorial_tasks'&&!(type==='articles'&&studioEditorCanRead(old,actor))&&old.owner!==actor.email)cmsError('Droits insuffisants.',403);
   if(old&&type==='articles'&&!CMS_ADMIN(actor)&&old.status!=='draft')cmsError('Un administrateur doit modifier un article publié.',403);
   if(m==='DELETE'){
     if(type==='articles'&&!CMS_ADMIN(actor)&&old?.owner!==actor.email)cmsError('Seul le créateur ou un administrateur peut supprimer cet article.',403);
     if(!old||type==='settings')cmsError('Suppression impossible.',400);
     if(type==='media'&&env.BUCKET){const used=(await cmsList(env.DB,'articles')).some(a=>a.image===old.url||a.video===old.url);const videoUsed=(await cmsList(env.DB,'videos')).some(v=>v.image===old.url||v.url===old.url);const settings=await cmsSettings(env.DB);const deskUsed=(await cmsList(env.DB,'sportsdesk')).some(v=>v.image===old.url||v.audio===old.url);const commercialUsed=(await cmsList(env.DB,'monetization')).some(v=>v.image===old.url);if(used||videoUsed||deskUsed||commercialUsed||settings.logo===old.url||Object.keys(CMS_PROFILE_ASSETS).some(k=>settings[k]===old.url))cmsError('Ce média est encore utilisé.');await env.BUCKET.delete(id);}
     await cmsDelete(env.DB,type,id);return CMS_JSON({ok:true});
   }
   const p=await cmsBody(request);let item;
   if(type==='articles'){const newId=id||String(Date.now()*1000+crypto.getRandomValues(new Uint16Array(1))[0]%1000);const article=cmsArticle(p,actor,old);article.assignee=CMS_ADMIN(actor)?('assignee' in p?await studioAssignee(env,p.assignee,actor):old?.assignee||''):(old?.assignee||'');
     if(article.access==='premium'&&article.video){const media=/^\/media\/[a-f0-9-]{36}$/.test(article.video)?await cmsGet(env.DB,'media',article.video.slice(7)):null;if(!media?.private||media.mime!=='video/mp4')cmsError('Une vidéo Premium doit être un MP4 importé en mode privé.');}
     if(article.access!=='premium'&&/^\/media\/[a-f0-9-]{36}$/.test(article.video||'')){const media=await cmsGet(env.DB,'media',article.video.slice(7));if(media?.private)cmsError('Un média privé nécessite un article Premium.');}
     if(article.featuredPosition){const conflict=(await cmsList(env.DB,'articles')).find(a=>String(a.id)!==newId&&Number(a.featuredPosition)===article.featuredPosition);if(conflict)cmsError('Cette position est déjà attribuée. Libérez-la dans l’autre article avant de continuer.',409);}item=await cmsPut(env.DB,type,newId,article,old?.owner||actor.email)}
   else if(type==='videos'){const video=await cmsVideo(p,env,old);item=await cmsPut(env.DB,type,id||crypto.randomUUID(),video,old?.owner||actor.email)}
   else if(type==='sportsdesk'){const desk=await cmsDesk(p,env,old);item=await cmsPut(env.DB,type,id||crypto.randomUUID(),desk,old?.owner||actor.email)}
   else if(type==='community_posts'){const entry=communityPost(p,old);item=await cmsPut(env.DB,type,id||crypto.randomUUID(),entry,actor.email)}
   else if(type==='monetization'){const record=monetizationRecord(p);if(record.image.startsWith('/media/')){const m=await cmsGet(env.DB,'media',record.image.slice(7));if(!m||m.private||!m.mime.startsWith('image/'))cmsError('Choisissez une image publique de la médiathèque.');}item=await cmsPut(env.DB,type,id||crypto.randomUUID(),record,actor.email)}
   else if(type==='commercial_requests'){if(!old||!['new','contacted','closed'].includes(p.status))cmsError('Statut invalide.');const {id,owner,createdAt,updatedAt,...data}=old;item=await cmsPut(env.DB,type,id,{...data,status:p.status},owner)}
   else if(type==='editorial_tasks'){const task=await studioTask(p,old,actor,env);item=await cmsPut(env.DB,type,id||crypto.randomUUID(),task,old?.owner||actor.email)}
   else if(type==='contributions'){const entry=await studioContribution(p,env);item=await cmsPut(env.DB,type,id||crypto.randomUUID(),entry,old?.owner||actor.email)}
   else if(type==='categories'){const name=CMS_TEXT(p.name,80);if(!name)cmsError('Nom obligatoire.');item=await cmsPut(env.DB,type,id||crypto.randomUUID(),{name,description:CMS_TEXT(p.description,600)},actor.email)}
   else if(type==='pages'){const title=CMS_TEXT(p.title,180);if(!title)cmsError('Titre obligatoire.');item=await cmsPut(env.DB,type,id||crypto.randomUUID(),{title,content:CMS_TEXT(p.content,60000),published:!!p.published},actor.email)}
   else if(type==='settings'){const saved=await cmsSettings(env.DB);item=await cmsPut(env.DB,type,'site',{...Object.fromEntries(Object.keys(SITE_DEFAULTS).map(k=>[k,saved[k]])),...cmsCleanSettings(p)},actor.email)}
   else if(type==='comments'){if(!old||!['approved','rejected','pending'].includes(p.status))cmsError('Statut invalide.');const {id,owner,createdAt,updatedAt,...data}=old;item=await cmsPut(env.DB,type,id,{...data,status:p.status},owner)}
   else if(type==='users'){const email=CMS_EMAIL(p.email||old?.email);if(!CMS_EMAIL_OK(email)||studioReservedEmail(email,env))cmsError('Adresse non autorisée.');if(old&&email!==old.email)cmsError('Créez un nouveau compte pour modifier son adresse.');if(!old&&await cmsGet(env.DB,'users',email))cmsError('Un compte existe déjà.',409);const role=['admin','editor'].includes(p.role)?p.role:'editor';if(role==='admin'&&actor.role!=='owner')cmsError('Seul le propriétaire peut nommer un administrateur.',403);const specialty=STUDIO_SPECIALTIES.includes(p.specialty)?p.specialty:'redacteur';item=await cmsPut(env.DB,type,email,{email,role,specialty,name:CMS_TEXT(p.name,100),active:p.active!==false},actor.email)}
   else cmsError('Opération non autorisée.',405);
   return CMS_JSON({item},id?200:201);
 }catch(e){return CMS_JSON({error:e.status?e.message:'Le serveur CMS a rencontré une erreur.'},e.status||500)}
}
