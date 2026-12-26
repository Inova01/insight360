/* Community sessions are distinct from editorial authorization. No password is
   stored or sent back to a browser. This module uses the existing CMS database. */
const COMMUNITY_REACTIONS=['like','love','insight'];
const communityEncoder=new TextEncoder();
const communityHex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const communityRandom=(n=32)=>communityHex(crypto.getRandomValues(new Uint8Array(n)));
const communityHash=async s=>communityHex(await crypto.subtle.digest('SHA-256',communityEncoder.encode(s)));
const communityPassword=async(password,salt)=>{
 const key=await crypto.subtle.importKey('raw',communityEncoder.encode(password),'PBKDF2',false,['deriveBits']);
 return communityHex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:Uint8Array.from(salt.match(/../g),x=>parseInt(x,16)),iterations:600000},key,256));
};
const communityEqual=(a,b)=>{if(a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0};
const communityUsername=v=>String(v||'').trim().toLowerCase();
const communityName=v=>CMS_TEXT(v,60);
const communityCookie=(token,maxAge,req)=>'i360_session='+token+'; Path=/api/community; HttpOnly; SameSite=Strict; Max-Age='+maxAge+(new URL(req.url).protocol==='https:'?'; Secure':'');
const communityToken=req=>{const m=(req.headers.get('cookie')||'').match(/(?:^|;\s*)i360_session=([a-f0-9]{64})(?:;|$)/);return m?.[1]||''};
const communityProfile=m=>m?{username:m.id,name:m.name,bio:m.bio||'',favorites:m.favorites||[],notifications:!!m.notifications,premiumUntil:m.premiumUntil||'',supporterUntil:m.supporterUntil||'',premiumActive:premiumActive(m),supporterActive:supporterActive(m)}:null;
const communitySessionAge=60*60*24*14;
const communityAuthRates=new Map();
function communityRate(req,kind,user='',max=8){
 const ip=req.headers.get('CF-Connecting-IP')||'unknown',now=Date.now();
 for(const key of [kind+':ip:'+ip,...(user?[kind+':user:'+user]:[])]){
  let r=communityAuthRates.get(key);if(!r||r.until<=now)r={count:0,until:now+600000};
  if(++r.count>max)cmsError('Trop de tentatives. Réessayez dans dix minutes.',429);
  if(communityAuthRates.size>10000)communityAuthRates.clear();communityAuthRates.set(key,r);
 }
}
function communitySecure(req,env){const u=new URL(req.url);return u.protocol==='https:'||(env.COMMUNITY_LOCAL==='1'&&['127.0.0.1','localhost'].includes(u.hostname))}
async function communityActor(req,env){
 const token=communityToken(req);if(!token)return null;
 const session=await cmsGet(env.DB,'community_sessions',await communityHash(token));
 if(!session||Date.parse(session.expiresAt)<=Date.now())return null;
 const member=await cmsGet(env.DB,'community_members',session.username);
 return member&&member.active!==false?member:null;
}
async function communityNewSession(req,env,member){
 const old=communityToken(req);if(old)await cmsDelete(env.DB,'community_sessions',await communityHash(old));
 const token=communityRandom(),hash=await communityHash(token),expiresAt=new Date(Date.now()+communitySessionAge*1000).toISOString();
 await env.DB.prepare("DELETE FROM cms_items WHERE type='community_sessions' AND json_extract(data,'$.expiresAt')<=?").bind(CMS_NOW()).run();
 await cmsPut(env.DB,'community_sessions',hash,{username:member.id,expiresAt},member.id);
 return Response.json({profile:communityProfile(member)},{headers:{'Cache-Control':'no-store','Set-Cookie':communityCookie(token,communitySessionAge,req)}});
}
function communityFavorites(input){
 if(!Array.isArray(input))return [];
 const items=[],seen=new Set();
 for(const x of input.slice(0,80)){
  if(!x||!['team','league'].includes(x.kind))continue;
  const name=CMS_TEXT(x.name,90),id=CMS_TEXT(x.id,80)||name.toLowerCase();
  if(!name||!id)continue;const k=x.kind+':'+id.toLowerCase();if(seen.has(k))continue;seen.add(k);
  items.push({kind:x.kind,id,name});
  if(items.length===50)break;
 }
 return items;
}
function communityPost(p,old){
 const kind=p.kind,title=CMS_TEXT(p.title,180),publication=studioPublication(p,old),status=publication.status,locked=!!(old?.pollLocked||old?.publishedAt&&old.publishedAt<=CMS_NOW());
 if(!title||!['poll','alert','issue'].includes(kind))cmsError('Titre et rubrique obligatoires.');
 let options=[];
 if(kind==='poll'){
  const parts=Array.isArray(p.options)?p.options:String(p.options||'').split(/\r?\n/);
  options=[...new Set(parts.map(x=>CMS_TEXT(x,100)).filter(Boolean))].slice(0,8);
  if(options.length<2)cmsError('Indiquez au moins deux réponses différentes.');
  if(locked&&(old.kind!==kind||JSON.stringify(old.options)!==JSON.stringify(options)))cmsError('Les réponses d’un sondage déjà publié ne sont pas modifiables. Créez un nouveau sondage.');
 }
 if(old?.kind==='poll'&&locked&&kind!=='poll')cmsError('Créez un nouveau contenu.');
 let endsAt='';if(p.endsAt){const d=new Date(p.endsAt);if(!Number.isFinite(+d))cmsError('Date invalide.');endsAt=d.toISOString()}
 let link='';if(p.link){try{const u=new URL(p.link);if(u.protocol==='https:'&&!u.username&&!u.password)link=u.href}catch{}if(!link)cmsError('Lien HTTPS invalide.')}
 if(status==='scheduled'&&endsAt&&endsAt<=publication.publishAt)cmsError('La clôture doit suivre la publication.');return {kind,title,...publication,options,body:CMS_TEXT(p.body,30000),link,endsAt,pollLocked:locked||kind==='poll'&&status==='published',featured:p.featured===true};
}
const communityStarterPoll={id:'community-welcome',kind:'poll',title:'Quelle rubrique souhaitez-vous retrouver chaque semaine ?',body:'Aidez la rédaction à choisir ses prochains sujets.',options:['Actualité des Grenadiers','Football international','Sport local et talents','Analyses et statistiques'],status:'published',publishedAt:'',featured:true};
async function communityPublished(env){
 const rows=await cmsList(env.DB,'community_posts',300);
 return rows.filter(cmsPublicArticle).map(studioPublicPost).sort((a,b)=>Number(b.featured)-Number(a.featured)||String(b.publishedAt).localeCompare(String(a.publishedAt)));
}
async function communityPoll(env,id){if(id==='community-welcome')return communityStarterPoll;const p=await cmsGet(env.DB,'community_posts',id);return p&&cmsPublicArticle(p)&&p.kind==='poll'?p:null;}
async function communityPollResult(env,p,member){
 const rows=(await env.DB.prepare("SELECT json_extract(data,'$.choice') AS choice, COUNT(*) AS count FROM cms_items WHERE type='community_votes' AND json_extract(data,'$.poll')=? GROUP BY choice").bind(p.id).all()).results;
 const counts=p.options.map((_,i)=>Number(rows.find(x=>Number(x.choice)===i)?.count||0));
 const mine=member?await cmsGet(env.DB,'community_votes',p.id+':'+member.id):null;
 return {id:p.id,counts,total:counts.reduce((a,b)=>a+b,0),myVote:mine?.choice??null};
}
async function communityArticleResult(env,id,member){
 const rows=(await env.DB.prepare("SELECT json_extract(data,'$.reaction') AS reaction, COUNT(*) AS count FROM cms_items WHERE type='community_reactions' AND json_extract(data,'$.article')=? GROUP BY reaction").bind(id).all()).results;
 return {counts:Object.fromEntries(COMMUNITY_REACTIONS.map(r=>[r,Number(rows.find(x=>x.reaction===r)?.count||0)])),myReaction:member?(await cmsGet(env.DB,'community_reactions',id+':'+member.id))?.reaction||'':''};
}
async function communityArticle(env,id,member){const a=await cmsGet(env.DB,'articles',id);if(!a||!cmsPublicArticle(a))cmsError('Article non publié.',404);if(a.access==='premium'&&!premiumActive(member))cmsError('Accès Premium requis.',403);return a;}
async function communityHandle(req,env){
 const u=new URL(req.url),path=u.pathname,method=req.method;
 if(!path.startsWith('/api/community/'))return null;
 if(!env.DB)return CMS_JSON({error:'Communauté non configurée.'},503);
 try{
  if(!communitySecure(req,env))cmsError('HTTPS requis pour la communauté.',403);
  const route=path.slice('/api/community/'.length);
  if(method==='POST')cmsSameOrigin(req);else if(method!=='GET'&&!(method==='HEAD'&&route==='premium-media'))cmsError('Méthode non autorisée.',405);
  if(route==='commercial-inquiry'&&method==='POST')return await monetizationInquiry(req,env);
  if(route==='register'&&method==='POST'){
   const p=await cmsBody(req),username=communityUsername(p.username),name=communityName(p.name),password=String(p.password||'');
   if(!/^[a-z0-9_.-]{3,32}$/.test(username)||!name||password.length<12||password.length>128||p.consent!==true)cmsError('Identifiant de 3 à 32 caractères, nom, mot de passe de 12 à 128 caractères et consentement requis.');
   communityRate(req,'register',username,5);
   if(await cmsGet(env.DB,'community_members',username))cmsError('Identifiant indisponible.',409);
   const salt=communityRandom(16),hash=await communityPassword(password,salt),now=CMS_NOW();
   const data={name,bio:'',favorites:communityFavorites(p.favorites),notifications:false,active:true,salt,hash};
   try{await env.DB.prepare('INSERT INTO cms_items(type,id,data,owner,created_at,updated_at) VALUES(?,?,?,?,?,?)').bind('community_members',username,JSON.stringify(data),username,now,now).run()}catch{cmsError('Identifiant indisponible.',409)}
   return communityNewSession(req,env,await cmsGet(env.DB,'community_members',username));
  }
  if(route==='login'&&method==='POST'){
   const p=await cmsBody(req),username=communityUsername(p.username),password=String(p.password||'');
   if(!/^[a-z0-9_.-]{3,32}$/.test(username)||password.length>128)cmsError('Identifiants incorrects.',401);
   communityRate(req,'login',username,12);
   const m=await cmsGet(env.DB,'community_members',username),hash=await communityPassword(password,m?.salt||'00000000000000000000000000000000');
   if(!m||m.active===false||!communityEqual(hash,m.hash))cmsError('Identifiants incorrects.',401);
   return communityNewSession(req,env,m);
  }
  const member=await communityActor(req,env);
  if(route==='premium-article'&&method==='GET')return await monetizationPremiumArticle(req,env,member,String(u.searchParams.get('id')||''));
  if(route==='premium-media'&&['GET','HEAD'].includes(method))return await monetizationPremiumMedia(req,env,member,String(u.searchParams.get('article')||''));
  if(route==='premium-comments'&&method==='GET'){const article=String(u.searchParams.get('id')||'');const a=await communityArticle(env,article,member);if(a.access!=='premium')cmsError('Article introuvable.',404);return CMS_JSON({comments:(await cmsList(env.DB,'comments')).filter(c=>c.article===article&&c.status==='approved').map(({name,text,createdAt})=>({name,text,createdAt}))});}
  if(route==='session'&&method==='GET')return CMS_JSON({profile:communityProfile(member)});
  if(route==='public'&&method==='GET'){
   const posts=await communityPublished(env),polls=posts.filter(p=>p.kind==='poll');
   if(!polls.length)polls.push(communityStarterPoll);
   const results=await Promise.all(polls.map(p=>communityPollResult(env,p,member)));
   const settings=await cmsSettings(env.DB);return CMS_JSON({posts:[...posts.filter(p=>p.kind!=='poll'),...polls],pollResults:results,commentsEnabled:!!settings.comments,newsletterEnabled:!!settings.newsletter});
  }
  if(route==='article'&&method==='GET'){
   const id=String(u.searchParams.get('id')||'');await communityArticle(env,id,member);return CMS_JSON(await communityArticleResult(env,id,member));
  }
  if(route==='logout'&&method==='POST'){
   const token=communityToken(req);if(token)await cmsDelete(env.DB,'community_sessions',await communityHash(token));
   return Response.json({ok:true},{headers:{'Cache-Control':'no-store','Set-Cookie':communityCookie('',0,req)}});
  }
  if(!member)cmsError('Connectez-vous à votre compte lecteur.',401);
  if(method!=='POST')cmsError('Ressource inconnue.',404);
  const p=await cmsBody(req);
  if(route==='profile'){
   const name=communityName(p.name);if(!name)cmsError('Nom du profil obligatoire.');
   const {id,owner,createdAt,updatedAt,...data}=member;
   const saved=await cmsPut(env.DB,'community_members',id,{...data,name,bio:CMS_TEXT(p.bio,500),favorites:communityFavorites(p.favorites),notifications:p.notifications===true},id);
   return CMS_JSON({profile:communityProfile(saved)});
  }
  if(route==='vote'){
   communityRate(req,'vote',member.id,40);const poll=await communityPoll(env,String(p.poll||''));
   if(!poll||poll.endsAt&&Date.parse(poll.endsAt)<=Date.now())cmsError('Sondage fermé ou introuvable.',404);
   if(!Number.isInteger(p.choice)||p.choice<0||p.choice>=poll.options.length)cmsError('Réponse invalide.');
   await cmsPut(env.DB,'community_votes',poll.id+':'+member.id,{poll:poll.id,choice:p.choice},member.id);
   return CMS_JSON(await communityPollResult(env,poll,member));
  }
  if(route==='reaction'){
   const id=String(p.article||'');await communityArticle(env,id,member);if(p.reaction!==''&&!COMMUNITY_REACTIONS.includes(p.reaction))cmsError('Réaction invalide.');
   if(p.reaction)await cmsPut(env.DB,'community_reactions',id+':'+member.id,{article:id,reaction:p.reaction},member.id);
   else await cmsDelete(env.DB,'community_reactions',id+':'+member.id);
   return CMS_JSON(await communityArticleResult(env,id,member));
  }
  if(route==='comment'){
   communityRate(req,'comment',member.id,8);const article=String(p.article||'');await communityArticle(env,article,member);
   const settings=await cmsSettings(env.DB);if(!settings.comments)cmsError('Commentaires désactivés.',403);
   const value=CMS_TEXT(p.text,2500);if(!value)cmsError('Commentaire obligatoire.');
   await cmsPut(env.DB,'comments',crypto.randomUUID(),{article,name:member.name,text:value,status:'pending'},member.id);return CMS_JSON({ok:true});
  }
  cmsError('Ressource inconnue.',404);
 }catch(e){return CMS_JSON({error:e.status?e.message:'La communauté est momentanément indisponible.'},e.status||500)}
}
