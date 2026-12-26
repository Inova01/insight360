(()=>{'use strict';
const qs=s=>document.querySelector(s);
const safeUrl=s=>{if(/^\/media\/[a-f0-9-]{36}$/.test(s||''))return s;try{const u=new URL(s);return u.protocol==='https:'?u.href:''}catch{return ''}};
let publicData;
async function post(path,body){const r=await fetch('/api/cms/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'Une erreur est survenue.');return d}
function setText(sel,txt){const n=qs(sel);if(n&&typeof txt==='string')n.textContent=txt}
function renderFeatured(a){
 const lead=qs('.lead-grid');if(!lead)return;
 if(!a.length){lead.innerHTML='<div class="cms-empty-lead"><h2>Les nouvelles publications arrivent bientôt.</h2><p>Retrouvez les prochains articles de la rédaction Insight360.</p></div>';return}
 const top=[...a].sort((x,y)=>Number(!!y.featured)-Number(!!x.featured)).slice(0,3);
 const hero=top[0],cards=top.slice(1);
 lead.innerHTML=`<button class="hero story-open" data-id="${hero.id}"><img src="${esc(cmsCover(hero,1400))}" alt=""><div class="hero-shade"></div><div class="hero-top"><span class="tag">À LA UNE</span><span class="image-caption">${esc(hero.category)}</span></div><div class="hero-copy"><span class="kicker">${esc(hero.sport)}</span><h2>${esc(hero.title)}</h2><p>${esc(hero.desc)}</p><div class="hero-bottom"><span>${esc(hero.author||'Insight360')} · ${hero.time} min de lecture</span></div></div></button>`+(cards.length?`<div class="side-stories">${cards.map(x=>`<button class="side-story story-open" data-id="${x.id}"><img src="${esc(cmsCover(x))}" alt=""><div class="side-shade"></div><div class="side-copy"><span class="tag white">${esc(x.category)}</span><h2>${esc(x.title)}</h2><span class="story-meta">${esc(x.sport)} · ${x.time} MIN</span></div></button>`).join('')}</div>`:'');
}
function renderPublic(data){
 publicData=data;const s=data.settings,a=data.articles;
 if(s.accent)document.documentElement.style.setProperty('--red',s.accent);
 if(s.seoTitle)document.title=s.seoTitle;
 const meta=qs('meta[name=description]');if(meta)meta.content=s.seoDescription;
 setText('.intro h1',s.tagline);setText('.intro p',s.intro);setText('.topbar .wrap>span:first-child',s.footer);
 const logo=safeUrl(s.logo);
 document.querySelectorAll('a.brand').forEach(b=>{if(logo)b.innerHTML=`<img class="cms-logo" src="${esc(logo)}" alt="${esc(s.title)}">`;else if(s.title!=='Insight360')b.textContent=s.title;});
 const ap=qs('#apropos .about-copy');if(ap){const p=ap.querySelector('p');if(p)p.textContent=s.about;}
 document.querySelectorAll('a[href*="facebook.com"]').forEach(n=>{const link=safeUrl(s.facebook);if(link)n.href=link;else n.hidden=true});
 const result=qs('#match-center');if(result&&!s.scores){result.hidden=true;document.querySelectorAll('a[href="#resultats"],a[href="#match-center"]').forEach(n=>n.hidden=true)}
 if(a.length||!s.showDemo){
   articles.splice(0,articles.length,...a);renderFeatured(a);const edition=qs('.edition>span:first-child');if(edition)edition.textContent='INSIGHT360 · PUBLICATIONS ÉDITORIALES';
   const fs=qs('.filters');if(fs){fs.querySelectorAll('[data-filter]').forEach(x=>{if(!['Tous','Favoris'].includes(x.dataset.filter))x.remove()});const favorite=fs.querySelector('[data-filter="Favoris"]');[...new Set([...data.categories,...a.map(x=>x.category)])].slice(0,16).forEach(c=>{const b=document.createElement('button');b.dataset.filter=c;b.textContent=c;b.onclick=()=>filter(c);fs.insertBefore(b,favorite)});}
   const bf=qs('.blog-filters');if(bf){bf.innerHTML='<button data-topic="Tous" class="selected">Tous les sujets</button>';[...new Set(a.filter(x=>x.blog).map(x=>x.topic))].forEach(t=>{const b=document.createElement('button');b.dataset.topic=t;b.textContent=t;bf.appendChild(b)});bf.querySelectorAll('button').forEach(b=>b.onclick=()=>{topic=b.dataset.topic;blogLimit=4;renderBlog()})}
   render();renderBlog();
   document.querySelectorAll('.story-open[data-id]').forEach(n=>{if(!articles.some(x=>String(x.id)===n.dataset.id))n.hidden=true});
 }
 const pages=qs('#cms-pages');if(pages&&data.pages.length){pages.hidden=false;qs('#cms-page-list').innerHTML=data.pages.map(p=>`<details class="cms-page"><summary>${esc(p.title)}</summary><p>${esc(p.content)}</p></details>`).join('')}
 const sp=qs('#cms-sponsor');if(sp&&s.sponsorName){sp.hidden=false;const link=safeUrl(s.sponsorLink);sp.innerHTML=`<div><small>PARTENAIRE</small><h3>${esc(s.sponsorName)}</h3><p>${esc(s.sponsorText)}</p></div>${link?`<a href="${esc(link)}" target="_blank" rel="noopener sponsored">Découvrir le partenaire</a>`:''}`}
 if(s.newsletter)qs('#cms-newsletter').hidden=false;
 const footerText=qs('.footer-main p');if(footerText)footerText.textContent=s.footer;
 const original=openArticle;
 openArticle=function(id){
   original(id);const article=articles.find(x=>x.id===id);
   if(!article||article.demo!==false)return;
   const content=qs('#article-content');
   document.title=article.seoTitle||article.title+' | '+s.title;
   const video=safeUrl(article.video);if(video){const node=document.createElement('div');node.className='cms-video';if(/^\/media\//.test(video)||/\.mp4(?:\?|$)/i.test(video)){node.innerHTML=`<video controls preload="metadata" src="${esc(video)}"></video>`}else{node.innerHTML=`<a target="_blank" rel="noopener" href="${esc(video)}">Regarder la vidéo</a>`};content.querySelector('.article-body')?.before(node)}
   const share=qs('#share-article');if(share)share.onclick=async()=>{const url=new URL(location.origin);url.searchParams.set('article',article.id);try{await navigator.clipboard.writeText(url.href);setText('#article-feedback','Lien copié.')}catch{setText('#article-feedback',url.href)}};
   if(s.comments)loadComments(article.id,content);
 };
 const articleId=Number(new URLSearchParams(location.search).get('article')||location.hash.match(/^#article-(\d+)$/)?.[1]);if(articleId&&articles.some(a=>a.id===articleId))openArticle(articleId);
}
async function loadComments(id,content){
 const box=document.createElement('section');box.className='cms-comments';box.innerHTML='<h3>Commentaires</h3><div class="cms-comment-list">Chargement…</div><form class="cms-comment-form"><label>Nom<input name="name" required maxlength="80"></label><label>Votre commentaire<textarea name="text" required maxlength="2500"></textarea></label><button>Envoyer pour modération</button><p role="status"></p></form>';content.appendChild(box);
 try{const res=await fetch('/api/cms/comments?article='+id);const data=await res.json();box.querySelector('.cms-comment-list').innerHTML=data.comments?.length?data.comments.map(c=>`<div class="cms-comment"><strong>${esc(c.name)}</strong><p>${esc(c.text)}</p></div>`).join(''):'<p>Aucun commentaire approuvé.</p>'}catch{box.querySelector('.cms-comment-list').textContent='Commentaires indisponibles.'}
 box.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const form=ev.currentTarget,feedback=form.querySelector('[role=status]');try{await post('comments',{article:String(id),...Object.fromEntries(new FormData(form))});feedback.textContent='Merci ! Votre commentaire sera visible après modération.';form.reset()}catch(error){feedback.textContent=error.message}};
}
const newsletter=qs('#cms-newsletter-form');if(newsletter)newsletter.onsubmit=async ev=>{ev.preventDefault();const data=new FormData(newsletter);try{await post('newsletter',{email:data.get('email'),consent:!!data.get('consent')});setText('#newsletter-feedback','Votre inscription est enregistrée.');newsletter.reset()}catch(err){setText('#newsletter-feedback',err.message)}};
(async()=>{if(location.protocol==='file:')return;try{const res=await fetch('/api/cms/public');if(!res.ok)return;const d=await res.json();renderPublic(d);fetch('/api/cms/view',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).catch(()=>{})}catch{}})();
})();
