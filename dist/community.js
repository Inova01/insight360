(()=>{
 'use strict';
 const COMMUNITY_SERVER=true;
 const root=document.querySelector('#communaute');if(!root)return;
 const $=s=>root.querySelector(s),escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const storage='insight360-community-v1',read=()=>{try{return JSON.parse(localStorage.getItem(storage)||'{}')||{}}catch{return {}}};
 let local=read(),profile=null,posts=[],pollResults={},breaking=[],server=false,commentsEnabled=true,newsletterEnabled=true,tab='home',authMode='login',articleRun=0,activeArticle=null;
 local.favorites=Array.isArray(local.favorites)?local.favorites:[];local.votes=local.votes||{};local.reactions=local.reactions||{};local.readAlerts=Array.isArray(local.readAlerts)?local.readAlerts:[];
 const store=()=>{try{localStorage.setItem(storage,JSON.stringify(local));return true}catch{return false}};
 const favs=()=>profile?.favorites||local.favorites;
 const userName=()=>profile?.name||local.nickname||'';
 
 const safe=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
 const date=v=>v?new Date(v).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}):'';
 const notify=(msg)=>{$('#community-feedback').textContent=msg};
 async function request(path,body){const r=await fetch('/api/community/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',headers:body===undefined?{Accept:'application/json'}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Service communautaire indisponible.');const d=await r.json();if(!r.ok)throw Error(d.error||'Service indisponible.');return d}
 function tabTitle(key){return {home:'Mon espace',favorites:'Mes favoris',polls:'Sondages',alerts:'Notifications',newsletter:'Newsletter'}[key]}
 const news=()=>[...posts.filter(x=>x.kind==='alert'&&(!x.endsAt||Date.parse(x.endsAt)>Date.now())),...breaking.filter(x=>x.kind==='breaking'&&x.status==='published'&&(!x.expiresAt||Date.parse(x.expiresAt)>Date.now())).map(x=>({...x,id:'flash:'+x.id,link:x.sourceUrl,body:x.summary||x.body}))].sort((a,b)=>String(b.publishedAt||'').localeCompare(String(a.publishedAt||''))).slice(0,30);
 const unread=()=>news().filter(x=>!local.readAlerts.includes(x.id)).length;
 function refreshBadge(){const n=unread(),badge=$('#community-alert-count');badge.textContent=n?String(n):'';badge.hidden=!n;const nav=document.querySelector('#community-nav-count');if(nav){nav.textContent=n?String(n):'';nav.hidden=!n}}
 function link(url,label){const v=safe(url);return v?`<a class="community-link" href="${escape(v)}" target="_blank" rel="noopener noreferrer">${escape(label)} ↗</a>`:''}
 function home(){
  const fav=favs().length;
  return `<div class="community-home-grid"><div class="community-account-card"><div class="community-avatar" aria-hidden="true">${escape((userName()||'I360').slice(0,2).toUpperCase())}</div><div><h3>${userName()?'Bienvenue, '+escape(userName())+' !':'Votre sport, votre espace.'}</h3><p>${server?(profile?'Votre compte lecteur est connecté.':'Créez votre compte pour voter, commenter et synchroniser vos favoris.'):'Personnalisez votre expérience sur ce navigateur. Le compte synchronisé sera disponible avec le serveur.'}</p></div>${profile?'<button class="community-outline" data-community-action="logout">Se déconnecter</button>':''}</div><div class="community-summary"><button data-community-tab="favorites"><b>${fav}</b><span>Équipes et championnats suivis</span></button><button data-community-tab="alerts"><b>${unread()}</b><span>Actualités non lues</span></button><button data-community-tab="polls"><b>${posts.filter(x=>x.kind==='poll').length}</b><span>Sondages disponibles</span></button></div></div>`+
   (server&&!profile?`<div class="community-auth"><div class="community-auth-head"><h3>${authMode==='login'?'Connexion':'Créer un compte'}</h3><button class="community-link" type="button" data-community-action="switch-auth">${authMode==='login'?'Créer un compte':'Déjà inscrit ?'}</button></div><form id="community-auth-form" class="community-form">${authMode==='register'?'<label>Nom public<input name="name" maxlength="60" required autocomplete="nickname" placeholder="Votre pseudo"></label>':''}<label>Identifiant<input name="username" required minlength="3" maxlength="32" autocomplete="username" placeholder="ex. grenadier360"></label><label>Mot de passe<input type="password" name="password" required minlength="12" maxlength="128" autocomplete="${authMode==='register'?'new-password':'current-password'}"></label>${authMode==='register'?'<label class="community-check"><input type="checkbox" name="consent" required> Je comprends que mon nom et mes commentaires approuvés seront publics. Je respecte les autres lecteurs.</label>':''}<button class="community-primary">${authMode==='login'?'Se connecter':'Créer mon compte'}</button></form></div>`:`<form id="community-profile-form" class="community-form community-profile-form"><h3>${profile?'Mon profil lecteur':'Profil local (sur cet appareil)'}</h3><label>Nom / pseudo<input name="name" maxlength="60" value="${escape(userName())}" required></label><label>Présentation<textarea name="bio" maxlength="500" rows="3" placeholder="Vos passions sportives...">${escape(profile?.bio||local.bio||'')}</textarea></label><button class="community-primary">Enregistrer le profil</button></form>`);
 }
 function favorites(){
  const list=favs(),groups=[['team','Équipes favorites'],['league','Championnats favoris']];
  const chips=groups.map(([kind,label])=>`<div class="community-favorite-group"><h3>${label}</h3>${list.filter(x=>x.kind===kind).length?`<ul class="community-favorite-list">${list.filter(x=>x.kind===kind).map(x=>`<li><span>${escape(x.name)}</span><button type="button" class="community-link" data-open-fav="${escape(x.id)}" data-fav-kind="${kind}">Voir</button><button type="button" class="community-remove" aria-label="Retirer ${escape(x.name)}" data-remove-fav="${escape(x.id)}" data-fav-kind="${kind}">×</button></li>`).join('')}</ul>`:'<p class="community-empty">Aucun favori pour le moment.</p>'}</div>`).join('');
  return `<div class="community-subhead"><h3>Suivez vos équipes et compétitions</h3><p>${profile?'Vos favoris sont synchronisés avec votre compte.':'Vos favoris sont conservés uniquement dans ce navigateur.'}</p></div><div class="community-fav-grid">${chips}</div><form id="community-favorite-form" class="community-inline-form"><label>Type<select name="kind"><option value="team">Équipe</option><option value="league">Championnat</option></select></label><label>Nom<input name="name" required maxlength="90" placeholder="Haïti, Arsenal, NBA…"></label><button class="community-primary">Suivre</button></form><a class="community-link" href="#sport360">Explorer les fiches et classements ↗</a>`;
 }
 function polls(){
  const list=posts.filter(x=>x.kind==='poll');if(!list.length)return '<p class="community-empty">Aucun sondage publié.</p>';
  return `<div class="community-poll-grid">${list.map(p=>{
   const result=pollResults[p.id],mine=server?result?.myVote??null:local.votes[p.id]??null,closed=p.endsAt&&Date.parse(p.endsAt)<=Date.now();
   return `<article class="community-poll"><h3>${escape(p.title)}</h3>${p.body?`<p>${escape(p.body)}</p>`:''}<form data-community-poll="${escape(p.id)}">${(p.options||[]).map((opt,i)=>{const count=result?.counts?.[i]||0,pct=result?.total?Math.round(count/result.total*100):0;return `<label class="community-poll-option"><input type="radio" name="choice" value="${i}" ${mine===i?'checked':''} ${closed?'disabled':''} required><span>${escape(opt)}${server&&result?`<span class="community-poll-bar"><i style="width:${pct}%"></i></span>`:''}</span>${server&&result?`<b>${pct}%</b>`:''}</label>`}).join('')}<div class="community-poll-bottom"><button class="community-primary" ${closed?'disabled':''}>${mine===null?'Voter':'Modifier mon vote'}</button><span>${closed?'Sondage clôturé':server?(result?.total??0)+' votes':mine===null?'Vote local':'Vote enregistré sur cet appareil'}</span></div></form>${!server?'<p class="community-note">Aperçu : les votes de ce navigateur ne sont pas transmis ni comptabilisés publiquement.</p>':!profile?'<p class="community-note">Connectez-vous pour voter.</p>':''}</article>`;
  }).join('')}</div>`;
 }
 function alerts(){
  const rows=news();
  return `<div class="community-subhead"><h3>Les informations importantes</h3><p>Retrouvez les flashs et les alertes de la rédaction.</p></div><div class="community-alert-controls"><button type="button" class="community-outline" data-community-action="mark-read">Tout marquer comme lu</button><button type="button" class="community-primary" data-community-action="notifications">${local.desktopAlerts?'Désactiver les alertes navigateur':'Activer les alertes navigateur'}</button></div><p class="community-note">Les alertes sont affichées ici. Les notifications navigateur, si autorisées, fonctionnent seulement pendant que le site est ouvert.</p>${rows.length?`<div class="community-alert-list">${rows.map(x=>`<article><span class="community-alert-dot ${local.readAlerts.includes(x.id)?'read':''}"></span><div><small>${escape(date(x.publishedAt)||'Actualité importante')}</small><h3>${escape(x.title)}</h3><p>${escape(x.body||'')}</p>${link(x.link,'En savoir plus')}</div></article>`).join('')}</div>`:'<p class="community-empty">Aucune alerte importante publiée pour le moment.</p>'}`;
 }
 function newsletter(){
  const issues=posts.filter(x=>x.kind==='issue');
  return `<div class="community-newsletter-grid"><div class="community-newsletter-copy"><span class="community-eyebrow">UNE FOIS PAR SEMAINE</span><h3>Le meilleur du sport dans votre boîte mail.</h3><p>Les analyses, résultats et histoires à ne pas manquer, réunis par la rédaction.</p>${server&&newsletterEnabled?'<form id="community-newsletter-form" class="community-form"><label>Adresse e-mail<input type="email" name="email" required maxlength="254" autocomplete="email" placeholder="vous@exemple.com"></label><label class="community-check"><input type="checkbox" name="consent" required> J’accepte de recevoir la newsletter Insight360.</label><button class="community-primary">M’inscrire</button></form><p class="community-note">Les inscriptions sont enregistrées. L’envoi hebdomadaire nécessite la configuration d’un service e-mail.</p>':server?'<p class="community-note">Les inscriptions sont actuellement désactivées.</p>':'<p class="community-note">L’inscription par e-mail sera ouverte avec le serveur de publication sécurisé. Aucune adresse n’est collectée dans cet aperçu.</p>'}</div><div><h3>Dernières éditions</h3>${issues.length?issues.map(x=>`<article class="community-issue"><small>${escape(date(x.publishedAt))}</small><h4>${escape(x.title)}</h4><p>${escape(x.body||'')}</p>${link(x.link,'Lire l’édition')}</article>`).join(''):'<p class="community-empty">Aucune édition publiée pour le moment.</p>'}</div></div>`;
 }
 function show(key=tab,scroll=false){if(!tabTitle(key))return;tab=key;root.querySelectorAll('[data-community-tab]').forEach(x=>{if(x.closest('.community-tabs')){x.classList.toggle('active',x.dataset.communityTab===key);x.setAttribute('aria-pressed',String(x.dataset.communityTab===key))}});$('#community-panel').innerHTML={home,favorites,polls,alerts,newsletter}[key]();$('#community-mode').textContent=server?(profile?'Compte connecté':'Communauté en ligne'):'Mode local · aperçu public';refreshBadge();window.insightMonetization?.refresh();if(scroll)root.scrollIntoView({behavior:'smooth',block:'start'})}
 async function saveProfile(next){
  if(profile){const d=await request('profile',{...profile,...next});profile=d.profile}
  else{if('name' in next)local.nickname=next.name;if('bio' in next)local.bio=next.bio;if('favorites' in next)local.favorites=next.favorites;if(!store())throw Error('Le navigateur ne peut pas conserver ces préférences.')}
 }
 async function follow(item){
  if(!item?.name||!['team','league'].includes(item.kind))return;
  const id=String(item.id||item.name.toLowerCase()),existing=favs();
  if(existing.some(x=>x.kind===item.kind&&(x.id===id||x.name.toLowerCase()===item.name.toLowerCase()))){notify('Déjà dans vos favoris.');return false}
  if(existing.length>=50)throw Error('Limite de 50 favoris atteinte.');
  await saveProfile({favorites:[...existing,{kind:item.kind,id,name:item.name}]});show(tab);notify(item.name+' ajouté à vos favoris.');return true;
 }
 async function getPosts(){
  if(server){const d=await request('public');posts=d.posts||[];commentsEnabled=d.commentsEnabled!==false;newsletterEnabled=d.newsletterEnabled!==false;pollResults=Object.fromEntries((d.pollResults||[]).map(x=>[x.id,x]));}
  else{try{const r=await fetch('community.json');if(r.ok)posts=(await r.json()).filter(x=>x.status==='published')}catch{}}
  try {const r=await fetch(server?'/api/cms/public':'sportsdesk.json');if(r.ok){const d=await r.json();breaking=server?d.sportsdesk||[]:d}}catch{}
  refreshBadge();
  if(local.desktopAlerts&&typeof Notification!=='undefined'&&Notification.permission==='granted'){
   const unseen=news().filter(x=>!local.notified?.includes(x.id)&&!local.readAlerts.includes(x.id));
   for(const x of unseen.slice(0,3)){try{new Notification('Insight360 · Flash info',{body:x.title,tag:x.id});local.notified=[...(local.notified||[]),x.id].slice(-150)}catch{}}
   store();
  }
 }
 root.addEventListener('click',async e=>{
  const t=e.target.closest('[data-community-tab]');if(t){show(t.dataset.communityTab);return}
  const a=e.target.closest('[data-community-action]'),remove=e.target.closest('[data-remove-fav]'),open=e.target.closest('[data-open-fav]');
  try{
   if(remove){await saveProfile({favorites:favs().filter(x=>!(x.id===remove.dataset.removeFav&&x.kind===remove.dataset.favKind))});show();notify('Favori retiré.');return}
   if(open){const x=favs().find(x=>x.id===open.dataset.openFav&&x.kind===open.dataset.favKind);if(x){window.insightSportHub?.openFavorite?.(x);if(!window.insightSportHub?.openFavorite)location.hash='sport360'}return}
   if(!a)return;const action=a.dataset.communityAction;
   if(action==='switch-auth'){authMode=authMode==='login'?'register':'login';show('home')}
   if(action==='logout'){await request('logout',{});profile=null;await getPosts();show('home');notify('Déconnexion effectuée.')}
   if(action==='mark-read'){local.readAlerts=[...new Set([...local.readAlerts,...news().map(x=>x.id)])].slice(-250);store();show('alerts');notify('Alertes marquées comme lues.')}
   if(action==='notifications'){
    if(local.desktopAlerts){local.desktopAlerts=false;store();show('alerts');notify('Alertes navigateur désactivées.');return}
    if(typeof Notification==='undefined'){notify('Ce navigateur ne prend pas en charge les notifications. Les alertes restent disponibles ici.');return}
    const permission=await Notification.requestPermission();if(permission!=='granted'){notify('Autorisation non accordée. Les alertes restent disponibles ici.');return}
    local.desktopAlerts=true;store();show('alerts');notify('Alertes activées pendant la consultation du site.');await getPosts();
   }
  }catch(err){notify(err.message)}
 });
 root.addEventListener('submit',async e=>{
  const f=e.target;if(!f.matches('form'))return;e.preventDefault();const button=f.querySelector('button[type=submit],button:not([type])');if(button)button.disabled=true;
  try{
   const values=Object.fromEntries(new FormData(f));
   if(f.id==='community-auth-form'){const data=await request(authMode,{...values,consent:!!values.consent,favorites:local.favorites});profile=data.profile;await getPosts();show('home');notify('Compte connecté.');}
   if(f.id==='community-profile-form'){await saveProfile({name:values.name,bio:values.bio});show('home');notify('Profil enregistré.');}
   if(f.id==='community-favorite-form'){await follow({kind:values.kind,name:values.name.trim()});}
   if(f.dataset.communityPoll){const poll=f.dataset.communityPoll,choice=Number(values.choice);if(values.choice===undefined)throw Error('Choisissez une réponse.');if(server){if(!profile){show('home');notify('Connectez-vous pour voter.');return}pollResults[poll]=await request('vote',{poll,choice});}else{local.votes[poll]=choice;store()}show('polls');notify(server?'Vote enregistré.':'Vote enregistré uniquement sur cet appareil.');}
   if(f.id==='community-newsletter-form'){const r=await fetch('/api/cms/newsletter',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:values.email,consent:!!values.consent})});const d=await r.json();if(!r.ok)throw Error(d.error);f.reset();notify('Inscription enregistrée. L’envoi sera activé par la rédaction.');}
  }catch(err){notify(err.message)}finally{if(button)button.disabled=false}
 });
 const reactions=[['like','👍','J’aime'],['love','❤️','Passion'],['insight','💡','Intéressant']];
 function articleUrl(a){const u=new URL(location.href);u.search='';u.hash='article-'+a.id;if(a.demo===false&&COMMUNITY_SERVER){u.hash='';u.searchParams.set('article',a.id)}return u.href}
 function articleReactionMarkup(data,shared,a){const mine=shared?data?.myReaction:local.reactions[a.id];return reactions.map(([id,icon,label])=>`<button type="button" class="community-reaction ${mine===id?'selected':''}" aria-pressed="${mine===id}" data-article-reaction="${id}"><span>${icon}</span> ${label}${shared&&data?' '+(data.counts[id]||0):''}</button>`).join('')}
 async function decorateArticle(a){
  const run=++articleRun,content=document.querySelector('#article-content');if(!content)return;activeArticle=a;content.dataset.communityArticle=a.id;
  const current=()=>run===articleRun&&String(content.dataset.communityArticle)===String(a.id);
  content.querySelector('.community-article')?.remove();
  const shared=server&&a.demo===false,u=articleUrl(a),encoded=encodeURIComponent(u),title=encodeURIComponent(a.title);
  const box=document.createElement('section');box.className='community-article';
  box.innerHTML=`<h3>Partager et réagir</h3><div class="community-share-links"><a href="https://wa.me/?text=${title}%20${encoded}" target="_blank" rel="noopener noreferrer">WhatsApp</a><a href="https://www.facebook.com/sharer/sharer.php?u=${encoded}" target="_blank" rel="noopener noreferrer">Facebook</a><a href="https://twitter.com/intent/tweet?url=${encoded}&text=${title}" target="_blank" rel="noopener noreferrer">X</a><button type="button" data-article-share>Partager…</button></div><div class="community-reaction-row">${articleReactionMarkup(null,false,a)}</div><p class="community-note">${shared?'Réactions des membres connectés.':'Réactions locales, sans compteur public.'}</p><p class="community-note" role="status"></p><div class="community-comments"></div>`;
  const rel=content.querySelector('.related');if(rel)rel.before(box);else content.append(box);
  let state=null;const feedback=box.querySelector('[role=status]'),row=box.querySelector('.community-reaction-row'),comments=box.querySelector('.community-comments');
  if(shared){try{state=await request('article?id='+encodeURIComponent(a.id));if(!current())return;row.innerHTML=articleReactionMarkup(state,true,a)}catch(err){if(current())feedback.textContent=err.message}}
  box.addEventListener('click',async e=>{const b=e.target.closest('[data-article-reaction]');try{
    if(e.target.closest('[data-article-share]')){if(navigator.share)await navigator.share({title:a.title,url:u});else if(navigator.clipboard){await navigator.clipboard.writeText(u);feedback.textContent='Lien copié.';}else feedback.textContent=u;return}
    if(!b)return;const reaction=b.dataset.articleReaction;
    if(shared){if(!profile){feedback.textContent='Connectez-vous dans Communauté pour réagir.';return}state=await request('reaction',{article:String(a.id),reaction:state?.myReaction===reaction?'':reaction});if(current())row.innerHTML=articleReactionMarkup(state,true,a)}
    else{local.reactions[a.id]=local.reactions[a.id]===reaction?'':reaction;store();row.innerHTML=articleReactionMarkup(null,false,a);feedback.textContent='Réaction enregistrée sur cet appareil.'}
   }catch(err){if(err.name!=='AbortError')feedback.textContent=err.message}});
  if(shared&&!commentsEnabled){comments.innerHTML='<h4>Commentaires</h4><p class="community-note">Les commentaires sont actuellement désactivés.</p>';return;}
  if(!shared){comments.innerHTML='<h4>Commentaires</h4><p class="community-note">Les commentaires publics sont réservés aux articles publiés sur le serveur communautaire.</p>';return}
  comments.innerHTML='<h4>Commentaires</h4><div class="community-comment-list">Chargement…</div>'+(profile?'<form class="community-form"><label>Votre commentaire<textarea name="text" maxlength="2500" required rows="3"></textarea></label><button class="community-primary">Envoyer pour modération</button></form>':'<p class="community-note">Connectez-vous dans Communauté pour commenter.</p>');
  try{const r=await fetch((a.access==='premium'?'/api/community/premium-comments?id=':'/api/cms/comments?article=')+encodeURIComponent(a.id));const d=await r.json();if(!current())return;comments.querySelector('.community-comment-list').innerHTML=d.comments?.length?d.comments.map(x=>`<article><strong>${escape(x.name)}</strong><p>${escape(x.text)}</p></article>`).join(''):'<p class="community-empty">Aucun commentaire approuvé.</p>'}catch{if(current())comments.querySelector('.community-comment-list').textContent='Commentaires indisponibles.'}
  comments.querySelector('form')?.addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;try{await request('comment',{article:String(a.id),text:new FormData(form).get('text')});form.reset();feedback.textContent='Merci ! Votre commentaire attend la modération.'}catch(err){feedback.textContent=err.message}});
 }
 window.insightCommunity={follow,decorateArticle,profile:()=>profile,show:(key)=>show(key,true)};
 show('home');
 (async()=>{
  if(COMMUNITY_SERVER&&location.protocol!=='file:'){try{const d=await request('session');server=true;profile=d.profile}catch{}}
  try{await getPosts()}catch{}show(tab);
  if(document.querySelector('#article-dialog')?.open&&typeof articles!=='undefined'){const id=Number(document.querySelector('#article-content').dataset.communityArticle||location.hash.match(/^#article-(\d+)$/)?.[1]||new URLSearchParams(location.search).get('article'));const a=articles.find(x=>x.id===id);if(a&&a.access!=='premium')decorateArticle(a)}
  setInterval(async()=>{if(document.hidden)return;try{await getPosts();if(tab==='alerts')show('alerts')}catch{}},120000);
 })();
})();
