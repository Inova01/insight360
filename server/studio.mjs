/* Studio management. All financial records and editorial assignments remain private. */
const STUDIO_TASK_STATES=['todo','writing','review','done'];
const STUDIO_SPECIALTIES=['journaliste','chroniqueur','photographe','producteur','redacteur','autre'];
const STUDIO_MONEY_TYPES=['donation','premium','supporter','advertising','sponsor'];
const STUDIO_CURRENCIES=['USD','HTG','CAD','EUR'];
const studioDate=(value,required=false)=>{if(!value){if(required)cmsError('Date obligatoire.');return ''}const d=new Date(value);if(!Number.isFinite(+d))cmsError('Date invalide.');return d.toISOString()};
function studioPublication(p,old){
 const status=['draft','published','scheduled'].includes(p.status)?p.status:'draft';
 const publishAt=status==='scheduled'?studioDate(p.publishAt,true):status==='published'?(old&&cmsPublicArticle(old)?old.publishAt||old.publishedAt||CMS_NOW():CMS_NOW()):'';
 return {status,publishAt,publishedAt:status==='published'?publishAt:status==='scheduled'?publishAt:(old?.publishedAt||'')};
}
function studioPublicPost(r){const {owner,updatedAt,...rest}=r;return {...rest,status:'published',publishedAt:r.publishAt||r.publishedAt||r.createdAt}}
function studioReservedEmail(email,env){return [env.CMS_OWNER_EMAIL,env.CMS_DENIZARD_EMAIL].filter(Boolean).map(CMS_EMAIL).includes(email)}
async function studioAssignee(env,value,actor){
 const email=CMS_EMAIL(value);if(!email)return '';
 if(email===actor.email&&CMS_ADMIN(actor))return email;
 if(studioReservedEmail(email,env))return email;
 const account=await cmsGet(env.DB,'users',email);if(!account||account.active!==true||!['editor','admin'].includes(account.role))cmsError('Choisissez un collaborateur actif.');return email;
}
function studioEditorCanRead(a,actor){return a.owner===actor.email||(a.assignee===actor.email&&a.status==='draft')}
async function studioTask(p,old,actor,env){
 if(!CMS_ADMIN(actor)){
  if(!old||old.assignee!==actor.email||old.status==='done')cmsError('Mission non attribuée.',403);
  if(!['todo','writing','review'].includes(p.status))cmsError('Seul un administrateur peut valider une mission.',403);
  const {id,owner,createdAt,updatedAt,...data}=old;
  return {...data,status:p.status,progress:CMS_TEXT(p.progress,1200)};
 }
 const title=CMS_TEXT(p.title,180);if(!title)cmsError('Titre obligatoire.');
 const assignee=await studioAssignee(env,p.assignee,actor),dueAt=studioDate(p.dueAt,true),article=String(p.article||'');
 if(article&&!await cmsGet(env.DB,'articles',article))cmsError('Article introuvable.');
 const status=STUDIO_TASK_STATES.includes(p.status)?p.status:'todo';
 return {title,assignee,dueAt,article,status,priority:['normal','high','urgent'].includes(p.priority)?p.priority:'normal',brief:CMS_TEXT(p.brief,3000),progress:CMS_TEXT(p.progress,1200)};
}
async function studioContribution(p,env){
 if(!STUDIO_MONEY_TYPES.includes(p.kind)||!STUDIO_CURRENCIES.includes(p.currency)||!['pending','confirmed','refunded'].includes(p.status))cmsError('Type, devise ou statut invalide.');
 const amount=String(p.amount??'').trim().replace(',','.');
 if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(amount))cmsError('Montant positif avec au plus deux décimales requis.');
 const [whole,fraction='']=amount.split('.'),amountMinor=Number(whole)*100+Number(fraction.padEnd(2,'0'));if(amountMinor<=0)cmsError('Montant positif requis.');
 const member=String(p.member||'');if(member&&!await cmsGet(env.DB,'community_members',member))cmsError('Compte lecteur introuvable.');
 const method=CMS_TEXT(p.method,80);if(!method)cmsError('Moyen de paiement requis.');
 return {kind:p.kind,currency:p.currency,amountMinor,status:p.status,member,method,receivedAt:studioDate(p.receivedAt,true),reference:CMS_TEXT(p.reference,100),note:CMS_TEXT(p.note,500)};
}
async function studioMetric(req,env){
 cmsSameOrigin(req);cmsRate(req,'audience',120);
 const p=await cmsBody(req),kind=String(p.kind||''),id=String(p.id||'');
 if(!['article-view','ad-impression','ad-click'].includes(kind)||!id||id.length>80)cmsError('Événement invalide.');
 if(kind==='article-view'){const a=await cmsGet(env.DB,'articles',id);if(!a||!cmsPublicArticle(a))cmsError('Article non publié.',404);}
 else{const a=await cmsGet(env.DB,'monetization',id);if(a?.kind!=='ad'||!monetizationIsLive(a))cmsError('Campagne inactive.',404);}
 await env.DB.prepare('INSERT INTO cms_audience(day,kind,item_id,total) VALUES(?,?,?,1) ON CONFLICT(day,kind,item_id) DO UPDATE SET total=total+1').bind(CMS_NOW().slice(0,10),kind,id).run();
 return CMS_JSON({ok:true});
}
async function studioAudience(env){
 const cutoff=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
 try{return {since:cutoff,available:true,rows:(await env.DB.prepare('SELECT kind,item_id,SUM(total) AS total FROM cms_audience WHERE day>=? GROUP BY kind,item_id ORDER BY total DESC').bind(cutoff).all()).results}}
 catch{return {since:cutoff,available:false,rows:[]}}
}
function studioSiteUrl(value){
 if(!value)return '';
 try{const u=new URL(CMS_TEXT(value,500));if(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash){u.pathname=u.pathname.replace(/\/?$/,'/');return u.href}}catch{}
 cmsError('URL de site HTTPS valide, sans paramètres ni fragment.');
}
const studioHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function studioBase(settings,req){return settings.siteUrl||new URL('/',req.url).href}
function studioArticleUrl(base,id){const u=new URL(base);if(id)u.searchParams.set('article',id);return u.href}
function studioSeoHtml(content,s,a,req,env){
 const base=studioBase(s,req),url=studioArticleUrl(base,a?.id),title=a?.seoTitle||a?.title||s.seoTitle,description=a?.seoDescription||a?.desc||s.seoDescription;
 const local=env.COMMUNITY_LOCAL==='1'||new URL(req.url).protocol!=='https:';
 const missing=new URL(req.url).searchParams.has('article')&&!a;
 const meta=(name,value,property=false)=>'<meta '+(property?'property':'name')+'="'+name+'" content="'+studioHtml(value)+'">';
 let extra='<link rel="canonical" href="'+studioHtml(url)+'">'+meta('robots',local||missing||s.seoIndex===false?'noindex,nofollow':'index,follow,max-image-preview:large')+meta('og:title',title,true)+meta('og:description',description,true)+meta('og:url',url,true)+meta('og:type',a?'article':'website',true)+meta('og:site_name',s.title,true)+meta('twitter:card','summary_large_image');
 const image=CMS_URL(a?.image||s.logo);if(image)extra+=meta('og:image',new URL(image,base).href,true);
 if(s.seoVerification)extra+=meta('google-site-verification',s.seoVerification);
 if(a){const data={'@context':'https://schema.org','@type':'NewsArticle',headline:a.title,description,author:{'@type':'Person',name:a.author||s.title},publisher:{'@type':'Organization',name:s.title},datePublished:a.publishAt||a.createdAt,dateModified:a.updatedAt,mainEntityOfPage:url,isAccessibleForFree:a.access!=='premium'};if(image)data.image=new URL(image,base).href;extra+='<script type="application/ld+json">'+JSON.stringify(data).replace(/</g,'\\u003c')+'</script>'}
 if(a){const body=a.access==='premium'?'<p>Contenu réservé aux abonnés Premium.</p>':(a.body||[]).map(p=>'<section>'+(p[0]?'<h2>'+studioHtml(p[0])+'</h2>':'')+'<p>'+studioHtml(p[1])+'</p></section>').join('');content=content.replace('<main>','<main><article class="wrap cms-article-fallback" id="cms-article-fallback"><h1>'+studioHtml(a.title)+'</h1><p>'+studioHtml(a.desc)+'</p>'+body+'</article>');}
 return content.replace(/<title>.*?<\/title>/i,'<title>'+studioHtml(title)+'</title>').replace(/<meta name="description" content="[^"]*">/i,meta('description',description)).replace('</head>',extra+'</head>');
}
async function studioSeoRoute(req,env){
 const path=new URL(req.url).pathname;if(!['/sitemap.xml','/robots.txt'].includes(path))return null;
 const settings=await cmsSettings(env.DB),base=studioBase(settings,req),index=settings.seoIndex!==false&&env.COMMUNITY_LOCAL!=='1'&&new URL(req.url).protocol==='https:';
 if(path==='/robots.txt')return new Response(index?'User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: '+new URL('sitemap.xml',base).href+'\n':'User-agent: *\nDisallow: /\n',{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-cache'}});
 const rows=index?(await cmsList(env.DB,'articles')).filter(cmsPublicArticle):[];
 const urls=index?[{url:base},...rows.map(a=>({url:studioArticleUrl(base,a.id),date:a.updatedAt}))]:[];
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(a=>'<url><loc>'+studioHtml(a.url)+'</loc>'+(a.date?'<lastmod>'+studioHtml(a.date)+'</lastmod>':'')+'</url>').join('')+'</urlset>';
 return new Response(req.method==='HEAD'?null:xml,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-cache'}});
}
