(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const sports = [
    ['','Tous les sports'],['Soccer','Football'],['Basketball','Basketball'],['Tennis','Tennis'],['American Football','Football US'],['Baseball','Baseball'],['Ice Hockey','Hockey'],['Rugby','Rugby'],['Volleyball','Volleyball'],['Handball','Handball'],['Motorsport','Sports mécaniques'],['Cricket','Cricket'],['Fighting','Sports de combat']
  ];
  const presets = {
    '': [['FIFA World Cup','Coupe du monde FIFA','International'],['UEFA Champions League','Ligue des champions','Europe'],['English Premier League','Premier League','Angleterre'],['Spanish La Liga','La Liga','Espagne'],['NBA','NBA','États-Unis'],['CONCACAF Gold Cup','Gold Cup','Concacaf']],
    Soccer:[['FIFA World Cup','Coupe du monde FIFA','International'],['UEFA Champions League','Ligue des champions','Europe'],['English Premier League','Premier League','Angleterre'],['Spanish La Liga','La Liga','Espagne'],['French Ligue 1','Ligue 1','France'],['German Bundesliga','Bundesliga','Allemagne'],['Italian Serie A','Serie A','Italie'],['CONCACAF Gold Cup','Gold Cup','Concacaf'],['CONCACAF Champions Cup','Champions Cup','Concacaf'],['Copa Libertadores','Copa Libertadores','Amérique du Sud'],['Africa Cup of Nations','CAN','Afrique'],['Brazilian Serie A','Brasileirão','Brésil'],['Major League Soccer','MLS','Amérique du Nord']],
    Basketball:[['NBA','NBA','États-Unis'],['WNBA','WNBA','États-Unis'],['EuroLeague','EuroLeague','Europe'],['FIBA World Cup','Coupe du monde FIBA','International']],
    Tennis:[['ATP Tour','ATP Tour','International'],['WTA Tour','WTA Tour','International'],['Wimbledon','Wimbledon','Royaume-Uni']],
    'American Football':[['NFL','NFL','États-Unis']], Baseball:[['MLB','MLB','États-Unis']], 'Ice Hockey':[['NHL','NHL','Amérique du Nord']], Rugby:[['Rugby World Cup','Coupe du monde','International'],['Six Nations Championship','Six Nations','Europe']], Motorsport:[['Formula 1','Formule 1','International'],['MotoGP','MotoGP','International']], Cricket:[['ICC Cricket World Cup','Coupe du monde','International']]
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const day = () => new Date().toISOString().slice(0,10);
  const allowedLogo = value => { try { const u=new URL(value);return u.protocol==='https:'?u.href:''; } catch {return '';} };
  const mode=$('#results-mode'),message=$('#results-message'),list=$('#results-list'),dateInput=$('#results-date');
  let sport='Soccer',league='',status='all',matches=[],provider='TheSportsDB',coverage='free',sequence=0,controller=null,lastUpdated=null,loaded=false,refreshTimer;
  dateInput.value=day();
  const statusMap = raw => {
    const s=norm(raw);
    if (/^(ft|aet|pen|match finished|finished|final|after extra time|after penalties|game over|completed|match ended)$/.test(s)) return 'finished';
    if (/^(1h|2h|ht|et|bt|p|live|in play|in progress|halftime|half time|first half|second half|quarter [1-4]|period [1-3]|q[1-4]|p[1-3])$/.test(s)) return 'live';
    if (/^(ns|tbd|not started|scheduled|time to be defined|upcoming)$/.test(s)) return 'scheduled';
    if (/postpon|cancel|abandon|suspend|interrupt|award|walkover/.test(s)||['pst','canc','abd','awd','wo','susp','int'].includes(s)) return 'other';
    return 'unknown';
  };
  function normalizeSportsDB(e) {
    const date=e.dateEvent||dateInput.value, time=e.strTime||'';
    let state=statusMap(e.strStatus||e.strProgress||'');
    if(state==='unknown'&&date>day())state='scheduled';
    return {id:String(e.idEvent||e.strEvent),league:e.strLeague||'Compétition non précisée',sport:e.strSport||sport||'Sport',country:e.strCountry||'',home:e.strHomeTeam||e.strEvent||'Événement',away:e.strAwayTeam||'',homeScore:e.intHomeScore,awayScore:e.intAwayScore,homeLogo:e.strHomeTeamBadge,awayLogo:e.strAwayTeamBadge,date,time,sort:time||'99:99',status:state,rawStatus:e.strStatus||'',minute:null};
  }
  function renderSportButtons(){
    $('#results-sports').innerHTML=sports.map(([id,label])=>`<button data-sport="${esc(id)}" class="${id===sport?'is-active':''}" aria-pressed="${id===sport}">${esc(label)}</button>`).join('');
  }
  function renderPresets(){
    $('#results-presets').innerHTML=(presets[sport]||[]).map(([id,label,region])=>`<button class="results-league-btn ${id===league?'is-active':''}" data-league="${esc(id)}">${esc(label)}<small>${esc(region)}</small></button>`).join('');
    const all=$('.results-sidebar > [data-league=""]');all.classList.toggle('is-active',!league);all.setAttribute('aria-pressed',String(!league));
    $('#results-presets').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.league===league)));
  }
  function renderCountries(){
    const select=$('#results-country'), previous=select.value;
    const countries=[...new Set(matches.map(m=>m.country).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
    select.innerHTML='<option value="">Tous les pays</option>'+countries.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
    select.value=countries.includes(previous)?previous:'';
    select.disabled=countries.length===0;
  }
  function showMessage(text){message.textContent=text;message.hidden=!text}
  const matchedLeague = (actual,requested) => {
    if(!requested)return true;
    const a=norm(actual),b=norm(requested);
    if(a.includes(b)||b.includes(a)&&a.length>=3)return true;
    const cleaned=b.replace(/^(english|spanish|french|german|italian|brazilian) /,'');
    return a.includes(cleaned);
  };
  function team(name,logo) {
    const initials=String(name||'?').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();
    const url=allowedLogo(logo);
    return `<span class="results-team">${url?`<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:`<span class="team-initials" aria-hidden="true">${esc(initials)}</span>`}${esc(name)}</span>`;
  }
  const validScore=s=>s!==null&&s!==undefined&&s!==''&&Number.isFinite(Number(s));
  const score=s=>validScore(s)?esc(s):'–';
  function row(m){
    let label={finished:'Terminé',live:'En cours',scheduled:'À venir',other:'Indisponible',unknown:'Non confirmé'}[m.status]||'Non confirmé';
    if(m.status==='other')label=/postpon|pst/i.test(m.rawStatus)?'Reporté':/cancel|canc/i.test(m.rawStatus)?'Annulé':'Interrompu';
    const time=typeof m.time==='string' && /^\d{2}:\d{2}/.test(m.time)?m.time.slice(0,5):'';
    const detail=m.status==='live'&&Number.isFinite(m.minute)?m.minute+"′":time;
    const hasScore=m.status!=='scheduled'&&(validScore(m.homeScore)||validScore(m.awayScore));
    return `<div class="results-match"><div class="results-match-status ${esc(m.status)}">${esc(label)}${detail?`<br>${esc(detail)}`:''}</div><div class="results-match-teams">${team(m.home,m.homeLogo)}${m.away?team(m.away,m.awayLogo):''}</div><div class="results-match-scores"><span>${hasScore?score(m.homeScore):'–'}</span>${m.away?`<span>${hasScore?score(m.awayScore):'–'}</span>`:''}</div>${/^\d{1,12}$/.test(String(m.id))?`<button type="button" class="results-stat-link" data-match-stats="${esc(m.id)}" data-home="${esc(m.home)}" data-away="${esc(m.away)}">Statistiques &#8599;</button>`:''}</div>`;
  }
  list.addEventListener('click',ev=>{const b=ev.target.closest('[data-match-stats]');if(b)window.insightSportHub?.openStats({id:b.dataset.matchStats,home:b.dataset.home,away:b.dataset.away,provider});});
  function render(){
    const q=norm($('#results-search').value),country=$('#results-country').value;
    const filtered=matches.filter(m=>(status==='all'||m.status===status)&&(!country||m.country===country)&&(!q||norm([m.home,m.away,m.league,m.country,m.sport].join(' ')).includes(q))&&(!league||coverage==='free'||matchedLeague(m.league,league)));
    $('#results-count').textContent=loaded?`${filtered.length} rencontre${filtered.length!==1?'s':''} affichée${filtered.length!==1?'s':''}`:'Chargement…';
    $('#results-updated').textContent=lastUpdated?'Actualisé à '+new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'UTC'}).format(lastUpdated)+' UTC':'';
    const groups=new Map();
    for(const m of filtered){const k=[m.sport,m.country,m.league].join('|');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m)}
    list.innerHTML=[...groups.values()].map(g=>{const first=g[0];return `<section class="results-league-group"><h4 class="results-league-heading">${esc(first.league)}<span>${esc([first.country,first.sport].filter(Boolean).join(' · '))}</span></h4>${g.sort((a,b)=>String(a.sort).localeCompare(String(b.sort))).map(row).join('')}</section>`}).join('');
    if(loaded)showMessage(filtered.length?'':matches.length?'Aucune rencontre ne correspond à ces filtres. Modifiez votre recherche.':'Aucune rencontre n’a été retournée pour cette sélection. Cela ne signifie pas qu’aucun match n’a eu lieu.');
  }
  async function freeRequest(signal){
    const params=new URLSearchParams({d:dateInput.value});
    if(sport)params.set('s',sport);
    if(league)params.set('l',league);
    const resp=await fetch('https://www.thesportsdb.com/api/v1/json/123/eventsday.php?'+params,{signal,headers:{Accept:'application/json'}});
    if(!resp.ok)throw Error('SportsDB '+resp.status);
    const json=await resp.json();
    if(!('events' in json))throw Error('Réponse API invalide');
    return {provider:'TheSportsDB',coverage:'free',matches:(Array.isArray(json.events)?json.events:[]).map(normalizeSportsDB)};
  }
  async function fetchData(signal){
    if(location.protocol!=='file:'){
      try{
        const query=new URLSearchParams({date:dateInput.value,sport,league});
        const res=await fetch('/api/scores?'+query,{signal,headers:{Accept:'application/json'}});
        if(res.ok&&res.headers.get('content-type')?.includes('application/json')){
          const data=await res.json();if(data&&Array.isArray(data.matches))return data;
        }
      }catch(e){if(e.name==='AbortError')throw e}
    }
    return freeRequest(signal);
  }
  async function load(){
    clearInterval(refreshTimer);
    const id=++sequence;controller?.abort();controller=new AbortController();
    const signal=controller.signal;
    const timeout=setTimeout(()=>{if(id===sequence)controller?.abort()},16000);
    loaded=false;matches=[];renderCountries();render();showMessage('Chargement des rencontres…');
    list.setAttribute('aria-busy','true');$('#results-refresh').disabled=true;
    try{
      const data=await fetchData(signal);if(id!==sequence)return;
      provider=data.provider;coverage=data.coverage;matches=data.matches;renderCountries();
      lastUpdated=new Date();loaded=true;
      mode.textContent=coverage==='free'?'Accès gratuit · limité':coverage==='football'?'API-Football connectée':'API multisport premium';
      const pa=$('#results-provider');pa.textContent=provider;pa.href=provider==='API-Football'?'https://www.api-football.com/':'https://www.thesportsdb.com/';
      $('#results-coverage').textContent=coverage==='free'?'Accès gratuit TheSportsDB : jusqu’à 3 événements par requête de journée. Filtrez un sport ou une compétition. Les scores en direct et la couverture complète nécessitent une clé premium. Horaires UTC.':coverage==='football'?'Données de football selon la couverture et l’abonnement API-Football. Les scores en cours peuvent être décalés. Horaires UTC.':'Données multisports selon la couverture TheSportsDB premium. Horaires UTC ; actualisation selon le fournisseur.';
      render();
      if(coverage!=='free'&&dateInput.value===day())refreshTimer=setInterval(()=>{if(!document.hidden)load()},180000);
    }catch(e){
      if(id!==sequence)return;
      matches=[];list.innerHTML='';$('#results-count').textContent='Données indisponibles';$('#results-updated').textContent='';
      mode.textContent='Connexion indisponible';showMessage('Impossible de récupérer les données sportives pour le moment. Vérifiez la connexion Internet, choisissez une autre date ou consultez le fournisseur via le lien ci-dessous. Aucun score fictif n’est affiché.');
    }finally{clearTimeout(timeout);if(id===sequence){list.setAttribute('aria-busy','false');$('#results-refresh').disabled=false}}
  }
  function setLeague(value){league=value.trim();$('#results-league').value=league;renderPresets();load()}
  $('#results-sports').addEventListener('click',e=>{const b=e.target.closest('[data-sport]');if(!b)return;sport=b.dataset.sport;league='';$('#results-league').value='';renderSportButtons();renderPresets();load()});
  $('.results-sidebar').addEventListener('click',e=>{const b=e.target.closest('[data-league]');if(b)setLeague(b.dataset.league)});
  $('#results-league-form').addEventListener('submit',e=>{e.preventDefault();setLeague($('#results-league').value)});
  $('#results-status').addEventListener('click',e=>{const b=e.target.closest('[data-status]');if(!b)return;status=b.dataset.status;$('#results-status').querySelectorAll('button').forEach(t=>{t.classList.toggle('is-active',t===b);t.setAttribute('aria-pressed',String(t===b))});render()});
  $('#results-search').addEventListener('input',render);$('#results-country').addEventListener('change',render);
  function shift(n){const d=new Date(dateInput.value+'T12:00:00Z');if(!Number.isFinite(+d))return;d.setUTCDate(d.getUTCDate()+n);dateInput.value=d.toISOString().slice(0,10);load()}
  $('#results-prev').onclick=()=>shift(-1);$('#results-next').onclick=()=>shift(1);
  $('#results-today').onclick=()=>{dateInput.value=day();load()};dateInput.onchange=()=>{if(dateInput.value)load()};$('#results-refresh').onclick=()=>{if(dateInput.value)load()};
  window.insightScores={openLeague(name){const q=norm(name);let found=null;for(const [sportId,items] of Object.entries(presets)){const match=items.find(([id,label])=>norm(id)===q||norm(label)===q);if(match){found={sportId,id:match[0]};if(sportId)break;}}sport=found?.sportId||'';league=found?.id||name;$('#results-search').value='';renderSportButtons();setLeague(league);document.querySelector('#tab-scores')?.click();document.querySelector('#resultats')?.scrollIntoView({behavior:'smooth',block:'start'});}};
  renderSportButtons();renderPresets();load();
})();
