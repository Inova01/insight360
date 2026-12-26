(() => {
  'use strict';
  const root=document.querySelector('#insight-tv');
  if(!root)return;
  const $=s=>root.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const labels={live:'Direct',video:'Vidéo',replay:'Replay',short:'Short / Reel'};
  let videos=[],filter='all',activeId='',loaded=false,fromCMS=false;
  const player=$('#tv-player'),detail=$('#tv-detail'),list=$('#tv-list');
  function poster(v){
    const value=String(v.image||'');
    if(/^\/media\/[a-f0-9-]{36}$/.test(value))return value;
    try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}
    if(v.info.platform==='YouTube'){const id=v.info.embed.match(/\/embed\/([\w-]{11})/)?.[1];if(id)return 'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg';}
    return '';
  }
  function time(v){if(!v.eventAt)return '';const d=new Date(v.eventAt);return Number.isFinite(+d)?d.toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'}):'';}
  function meta(v){return `<span class="tv-type${v.kind==='live'?' tv-live':''}">${esc(labels[v.kind])}</span><span>${esc(v.info.platform)}</span>${time(v)?`<span>· ${esc(time(v))}</span>`:''}`;}
  function stop(){player.replaceChildren();player.classList.remove('tv-portrait','tv-playing');loaded=false;}
  function empty(){
    stop();player.innerHTML='<div class="tv-empty-visual"><div><span class="tv-broadcast-mark" aria-hidden="true">▶</span><p>LES IMAGES DU SPORT</p><h3>Prochainement sur Insight360 TV.</h3><span>Interviews, analyses, directs et moments forts.</span></div></div>';
    detail.innerHTML='<div class="tv-empty-detail"><h3>Aucune vidéo publiée pour le moment.</h3><p>Retrouvez en attendant les publications de Denizard sur ses réseaux officiels.</p></div>';
  }
  function select(v){
    stop();activeId=v.id;
    const img=poster(v), canPlay=v.info.mode!=='link';
    player.classList.toggle('tv-portrait',v.kind==='short');
    player.innerHTML=`<div class="tv-preview">${img?`<img src="${esc(img)}" alt="" loading="lazy">`:''}<div class="tv-preview-shade"></div>${canPlay?`<button class="tv-play" type="button" aria-label="Lire ${esc(v.title)}"><span aria-hidden="true">▶</span> Lire la vidéo</button>`:`<a class="tv-play" href="${esc(v.info.url)}" target="_blank" rel="noopener noreferrer">Ouvrir sur ${esc(v.info.platform)} ↗</a>`}</div>`;
    detail.innerHTML=`<div class="tv-meta">${meta(v)}</div><h3>${esc(v.title)}</h3>${v.description?`<p>${esc(v.description)}</p>`:''}<a class="tv-source" href="${esc(v.info.url)}" target="_blank" rel="noopener noreferrer">${v.info.mode==='video'?'Ouvrir le fichier':'Voir sur '+esc(v.info.platform)} ↗</a>${canPlay&&v.info.mode==='iframe'?'<p class="tv-note">Le lecteur est chargé à votre demande. Si la plateforme refuse la lecture, utilisez le lien ci-dessus.</p>':''}`;
    player.querySelector('button')?.addEventListener('click',()=>{
      if(loaded)return;loaded=true;player.classList.add('tv-playing');
      if(v.info.mode==='video'){const el=document.createElement('video');el.controls=true;el.preload='metadata';el.playsInline=true;el.src=v.info.embed;player.replaceChildren(el);}
      else {const frame=document.createElement('iframe');frame.src=v.info.embed;frame.title=v.title+' — '+v.info.platform;frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';player.replaceChildren(frame);}
    });
  }
  function draw(){
    const subset=videos.filter(v=>filter==='all'||v.kind===filter);
    root.querySelectorAll('[data-tv-filter]').forEach(b=>{const selected=b.dataset.tvFilter===filter;b.setAttribute('aria-pressed',String(selected));b.classList.toggle('active',selected);});
    const chosen=subset.find(v=>v.id===activeId)||subset[0];
    if(chosen)select(chosen);else {activeId='';empty();if(filter!=='all')detail.querySelector('h3').textContent='Aucun contenu dans cette catégorie.';}
    list.innerHTML=subset.length?subset.map(v=>{const img=poster(v);return `<button class="tv-item" type="button" data-tv-id="${esc(v.id)}" aria-pressed="${v.id===activeId}"><span class="tv-thumb">${img?`<img src="${esc(img)}" alt="" loading="lazy">`:''}<span aria-hidden="true">▶</span></span><span class="tv-item-copy"><span class="tv-meta">${meta(v)}</span><strong>${esc(v.title)}</strong></span></button>`}).join(''):'<div class="tv-list-empty"><h3>À retrouver ici</h3><ul><li>Émissions et interviews</li><li>Prochains directs</li><li>Replays, Shorts et Reels</li></ul></div>';
  }
  root.addEventListener('click',e=>{
    const tab=e.target.closest('[data-tv-filter]');if(tab){filter=tab.dataset.tvFilter;draw();return;}
    const item=e.target.closest('[data-tv-id]');if(item){const v=videos.find(x=>x.id===item.dataset.tvId);if(!v)return;select(v);list.querySelectorAll('[data-tv-id]').forEach(b=>b.setAttribute('aria-pressed',String(b===item)));}
  });
  function render(items,authoritative=false){
    if(authoritative)fromCMS=true;else if(fromCMS)return;
    videos=(Array.isArray(items)?items:[]).filter(v=>v&&v.status==='published'&&typeof v.title==='string'&&v.title.trim()).map((v,i)=>({...v,id:String(v.id??i),info:insightVideoLinks.parse(v.url)})).filter(v=>v.info).map(v=>({...v,kind:Object.hasOwn(labels,v.kind)?v.kind:v.info.kind})).sort((a,b)=>Number(!!b.featured)-Number(!!a.featured)||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
    draw();
  }
  window.insightTV={render};
  render([]);
  if(location.protocol!=='file:')fetch('videos.json').then(r=>r.ok?r.json():[]).then(data=>render(data)).catch(()=>{});
})();
