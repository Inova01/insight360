(() => {
  'use strict';
  const DEMO_ORDER = [0, 3, 4, 5, 12];
  const DEMO_SIDE = [1, 2];
  const slot = a => Number.isInteger(Number(a.featuredPosition)) && Number(a.featuredPosition) >= 1 && Number(a.featuredPosition) <= 5 ? Number(a.featuredPosition) : 0;
  function chooseFeatured(items, demo = false) {
    const unique = [...new Map(items.map(a => [String(a.id), a])).values()];
    if (demo) {
      const hero = DEMO_ORDER.map(id => unique.find(a => a.id === id)).filter(Boolean);
      const side = DEMO_SIDE.map(id => unique.find(a => a.id === id)).filter(Boolean);
      return { hero, side };
    }
    const pinned = unique.filter(a => slot(a)).sort((a,b) => slot(a) - slot(b));
    const legacy = unique.filter(a => !slot(a) && a.featured);
    const selected = [...pinned, ...legacy];
    const hero = (selected.length ? selected : unique).slice(0,5);
    const ids = new Set(hero.map(a => String(a.id)));
    return {hero, side: unique.filter(a => !ids.has(String(a.id))).slice(0,2)};
  }
  const lead = document.querySelector('.lead-grid');
  const initialSide = lead?.querySelector('.side-stories')?.outerHTML;
  let dispose = () => {};
  function heroMarkup(a, index, total, demo) {
    const original = demo && a.id === 0;
    const desc = original ? 'Une équipe. Un peuple. Et cette même envie de vibrer ensemble.' : (a.desc || '');
    return `<button class="hero featured-slide story-open" type="button" data-id="${esc(a.id)}" aria-label="${esc(a.title)}" aria-hidden="${index !== 0}" tabindex="${index === 0 ? 0 : -1}"><img src="${esc(cmsCover(a,1600))}" loading="${index === 0 ? 'eager' : 'lazy'}" alt=""><div class="hero-shade"></div><div class="hero-top"><span class="tag">${original ? 'GRAND ANGLE' : 'À LA UNE'}</span><span class="image-caption">${esc(a.sport)} / ${esc(a.category)}</span></div><div class="hero-copy"><span class="kicker">${original ? 'LA PASSION QUI NOUS RASSEMBLE' : esc(a.category)}</span><h2 class="${String(a.title).length > 65 ? 'featured-long-title' : ''}">${esc(a.title)}</h2><p>${esc(desc)}</p><div class="hero-bottom"><span>${esc(a.author || 'Par la rédaction Insight360')} <span>·</span> ${esc(a.time)} min de lecture</span><span class="round-arrow">↗</span></div></div></button>`;
  }
  function sideMarkup(list) {
    return list.length ? `<div class="side-stories">${list.map(a => `<button class="side-story story-open" type="button" data-id="${esc(a.id)}"><img src="${esc(cmsCover(a,700))}" alt=""><div class="side-shade"></div><div class="side-copy"><span class="tag white">${esc(a.category)}</span><h2>${esc(a.title)}</h2><span class="story-meta">${esc(a.sport)} · ${esc(a.time)} MIN <b>↗</b></span></div></button>`).join('')}</div>` : '';
  }
  function render(items, demo = false) {
    if (!lead) return;
    dispose();
    dispose = () => {};
    const {hero,side}=chooseFeatured(items,demo);
    if (!hero.length) {
      lead.classList.add('featured-full');
      lead.innerHTML='<div class="cms-empty-lead"><h2>Les nouvelles publications arrivent bientôt.</h2><p>Retrouvez les prochains articles de la rédaction Insight360.</p></div>';
      return;
    }
    lead.classList.toggle('featured-full',!side.length);
    const controls = hero.length > 1 ? `<div class="featured-controls"><button type="button" class="featured-control featured-prev" aria-label="Article précédent">‹</button><div class="featured-dots" role="group" aria-label="Choisir un article">${hero.map((a,i)=>`<button type="button" data-slide="${i}" class="featured-dot" aria-label="Article ${i+1} : ${esc(a.title)}" aria-current="${i===0}"><span></span></button>`).join('')}</div><span class="featured-counter" aria-hidden="true">1 / ${hero.length}</span><button type="button" class="featured-control featured-play" aria-label="Mettre le défilement en pause">Ⅱ</button><button type="button" class="featured-control featured-next" aria-label="Article suivant">›</button></div>` : '';
    lead.innerHTML=`<div class="featured-carousel" role="region" aria-roledescription="carrousel" aria-label="Articles à la une"><div class="featured-window"><div class="featured-track">${hero.map((a,i)=>heroMarkup(a,i,hero.length,demo)).join('')}</div></div>${controls}<span class="featured-live" aria-live="polite"></span></div>`+(demo && initialSide ? initialSide : sideMarkup(side));
    if (hero.length < 2) return;
    const carousel=lead.querySelector('.featured-carousel');
    const view=carousel.querySelector('.featured-window');
    const track=carousel.querySelector('.featured-track');
    const slides=[...track.querySelectorAll('.featured-slide')];
    const dots=[...carousel.querySelectorAll('.featured-dot')];
    const play=carousel.querySelector('.featured-play');
    const live=carousel.querySelector('.featured-live');
    const counter=carousel.querySelector('.featured-counter');
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let current=0, paused=motion.matches, hover=false, focused=false, timer, start=null, suppressClick=false;
    const clear=()=>clearTimeout(timer);
    const schedule=()=>{
      clear();
      if(!paused&&!hover&&!focused&&!document.hidden) timer=setTimeout(()=>go(current+1,false),6000);
    };
    function updatePlay(){
      play.textContent=paused?'▶':'Ⅱ';
      play.setAttribute('aria-label',paused?'Lancer le défilement automatique':'Mettre le défilement en pause');
      play.setAttribute('aria-pressed',String(paused));
    }
    function go(index, manual=true) {
      const old=slides[current];
      const moveFocus=manual&&document.activeElement===old;
      current=(index+slides.length)%slides.length;
      track.style.transform=`translate3d(-${current*100}%,0,0)`;
      slides.forEach((slide,i)=>{slide.tabIndex=i===current?0:-1;slide.setAttribute('aria-hidden',String(i!==current));});
      dots.forEach((dot,i)=>dot.setAttribute('aria-current',String(i===current)));
      counter.textContent=`${current+1} / ${slides.length}`;
      if(manual)live.textContent=`Article ${current+1} sur ${slides.length} : ${hero[current].title}`;
      if(moveFocus)slides[current].focus({preventScroll:true});
      schedule();
    }
    carousel.querySelector('.featured-prev').onclick=()=>go(current-1);
    carousel.querySelector('.featured-next').onclick=()=>go(current+1);
    dots.forEach(dot=>dot.onclick=()=>go(Number(dot.dataset.slide)));
    play.onclick=()=>{paused=!paused;updatePlay();schedule()};
    carousel.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;clear()}});
    carousel.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hover=false;schedule()}});
    carousel.addEventListener('focusin',()=>{focused=true;clear()});
    carousel.addEventListener('focusout',e=>{if(!carousel.contains(e.relatedTarget)){focused=false;schedule()}});
    carousel.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(current+(e.key==='ArrowLeft'?-1:1));}});
    view.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;start={x:e.clientX,y:e.clientY};clear();suppressClick=false});
    view.addEventListener('pointerup',e=>{
      if(!start)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;
      if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.2){suppressClick=true;go(current+(dx<0?1:-1));setTimeout(()=>{suppressClick=false},400)}
      else schedule();
    });
    view.addEventListener('pointercancel',()=>{start=null;schedule()});
    view.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){start=null;schedule()}});
    view.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopPropagation();suppressClick=false}},true);
    const motionChange=()=>{if(motion.matches)paused=true;updatePlay();schedule()};
    document.addEventListener('visibilitychange',schedule);
    motion.addEventListener('change',motionChange);
    dispose=()=>{clear();document.removeEventListener('visibilitychange',schedule);motion.removeEventListener('change',motionChange)};
    updatePlay();schedule();
  }
  window.insightFeatured={render,chooseFeatured};
  if(lead)render(articles,true);
})();
