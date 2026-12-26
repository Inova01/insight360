/* Commercial records contain only information that the publisher chooses to publish.
   Payment processing is deliberately external; access grants are made by admins. */
const MONETIZATION_KINDS=['ad','partner','sponsor_offer','premium_plan','supporter_level'];
const MONETIZATION_PLACEMENTS=['header','scores','article','footer'];
const monetizationDate=value=>{if(!value)return '';const d=new Date(value);if(!Number.isFinite(+d))cmsError('Date invalide.');return d.toISOString()};
function monetizationLink(value){if(!value)return '';try{const u=new URL(CMS_TEXT(value,1500));if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}cmsError('Lien HTTPS valide requis.')}
function monetizationRecord(p){
 const kind=p.kind,title=CMS_TEXT(p.title,180),status=p.status==='published'?'published':'draft';
 if(!MONETIZATION_KINDS.includes(kind)||!title)cmsError('Type et titre obligatoires.');
 const startAt=monetizationDate(p.startAt),endAt=monetizationDate(p.endAt);
 if(startAt&&endAt&&endAt<=startAt)cmsError('La fin doit suivre le début.');
 const placement=MONETIZATION_PLACEMENTS.includes(p.placement)?p.placement:'header';
 const link=monetizationLink(p.link),image=CMS_URL(p.image),description=CMS_TEXT(p.description,1200);
 if(p.image&&!image)cmsError('Image HTTPS ou média valide requis.');
 if(kind==='ad'&&status==='published'&&(!link||!description&&!image))cmsError('Une annonce publiée doit comporter un lien et un texte ou une image.');
 const position=Number(p.position||0);if(!Number.isInteger(position)||position<0||position>1000)cmsError('Ordre invalide.');
 return {kind,title,status,description,image,link,placement,startAt,endAt,position,price:CMS_TEXT(p.price,120),benefits:CMS_TEXT(p.benefits,2000),featured:p.featured===true};
}
function monetizationIsLive(r,now=CMS_NOW()){return r?.status==='published'&&(!r.startAt||r.startAt<=now)&&(!r.endAt||r.endAt>now)}
async function monetizationPublic(env){
 return (await cmsList(env.DB,'monetization',500)).filter(r=>monetizationIsLive(r)).map(({owner,createdAt,updatedAt,...r})=>r).sort((a,b)=>(a.position||0)-(b.position||0));
}
const premiumActive=m=>!!(m&&m.active!==false&&m.premiumUntil&&Date.parse(m.premiumUntil)>Date.now());
const supporterActive=m=>!!(m&&m.active!==false&&m.supporterUntil&&Date.parse(m.supporterUntil)>Date.now());
async function monetizationGrant(env,id,p,actor){
 if(!CMS_ADMIN(actor))cmsError('Droits insuffisants.',403);
 const member=await cmsGet(env.DB,'community_members',id);if(!member)cmsError('Membre introuvable.',404);
 if(!['premiumUntil','supporterUntil'].includes(p.kind))cmsError('Type d’accès invalide.');
 const until=monetizationDate(p.until);
 const {id:memberId,owner,createdAt,updatedAt,...data}=member;
 await cmsPut(env.DB,'community_members',memberId,{...data,[p.kind]:until},owner);
 return {ok:true};
}
async function monetizationInquiry(req,env){
 cmsSameOrigin(req);cmsRate(req,'commercial-inquiry',5);
 const p=await cmsBody(req),name=CMS_TEXT(p.name,100),company=CMS_TEXT(p.company,160),email=CMS_EMAIL(p.email),details=CMS_TEXT(p.details,3000),interest=p.interest;
 if(!name||!CMS_EMAIL_OK(email)||!details||p.consent!==true||!['advertising','sponsor','premium','supporter'].includes(interest))cmsError('Nom, adresse valide, sujet, message et consentement sont requis.');
 await cmsPut(env.DB,'commercial_requests',crypto.randomUUID(),{name,company,email,interest,details,status:'new',consent:true});
 return CMS_JSON({ok:true},201);
}
async function monetizationPremiumArticle(req,env,member,id){
 const a=await cmsGet(env.DB,'articles',id);
 if(!a||!cmsPublicArticle(a)||a.access!=='premium')cmsError('Contenu introuvable.',404);
 if(!premiumActive(member))cmsError('Un accès Premium actif est requis.',403);
 const data=cmsOutputArticle(a,true);
 // Private uploaded videos are served only under the authenticated community API.
 if(/^\/media\/[a-f0-9-]{36}$/.test(a.video||'')){
  const media=await cmsGet(env.DB,'media',a.video.slice(7));
  data.video=media?.private&&media.mime==='video/mp4'?'/api/community/premium-media?article='+encodeURIComponent(id):'';
 }else data.video='';
 return CMS_JSON({article:data});
}
async function monetizationPremiumMedia(req,env,member,id){
 const a=await cmsGet(env.DB,'articles',id);
 if(!a||!cmsPublicArticle(a)||a.access!=='premium'||!premiumActive(member))cmsError('Média non accessible.',403);
 const mediaId=/^\/media\/([a-f0-9-]{36})$/.exec(a.video||'')?.[1];
 const media=mediaId&&await cmsGet(env.DB,'media',mediaId);if(!media?.private||media.mime!=='video/mp4'||!env.BUCKET)cmsError('Média introuvable.',404);
 const obj=await env.BUCKET.get(mediaId);if(!obj)cmsError('Média introuvable.',404);
 const headers={'Content-Type':'video/mp4','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'inline','Content-Security-Policy':"default-src 'none'"};
 if(Number.isFinite(media.size))headers['Content-Length']=String(media.size);
 return new Response(req.method==='HEAD'?null:obj.body,{headers});
}
