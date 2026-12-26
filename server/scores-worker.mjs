const sports=new Set(['','Soccer','Basketball','Tennis','American Football','Baseball','Ice Hockey','Rugby','Volleyball','Handball','Motorsport','Cricket','Fighting']);
const day=()=>new Date().toISOString().slice(0,10);
const cache=new Map();
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function matchedLeague(actual, requested){
  if(!requested)return true;const a=norm(actual),b=norm(requested),cleaned=b.replace(/^(english|spanish|french|german|italian|brazilian) /,'');
  return a.includes(b)||a.includes(cleaned)||(a.length>=3&&b.includes(a));
}
function footballState(s){
 if(['FT','AET','PEN'].includes(s))return 'finished';
 if(['1H','HT','2H','ET','BT','P','LIVE'].includes(s))return 'live';
 if(['NS','TBD'].includes(s))return 'scheduled';
 if(['PST','CANC','ABD','AWD','WO','SUSP','INT'].includes(s))return 'other';
 return 'unknown';
}
function dbState(s,date){
 const v=norm(s);
 if(/^(ft|aet|pen|match finished|finished|final|after extra time|after penalties|game over|completed|match ended)$/.test(v))return 'finished';
 if(/^(1h|2h|ht|et|bt|p|live|in play|in progress|halftime|half time|first half|second half|quarter [1-4]|period [1-3]|q[1-4]|p[1-3])$/.test(v))return 'live';
 if(/^(ns|tbd|not started|scheduled|time to be defined|upcoming)$/.test(v)||!v&&date>day())return 'scheduled';
 if(/postpon|cancel|abandon|suspend|interrupt|award|walkover/.test(v)||['pst','canc','abd','awd','wo','susp','int'].includes(v))return 'other';
 return 'unknown';
}
export function normalizeFootball(e){
 const f=e.fixture||{},l=e.league||{},t=e.teams||{},g=e.goals||{},s=f.status||{},when=String(f.date||'');
 return {id:String(f.id),league:l.name||'Compétition non précisée',sport:'Football',country:l.country||'',home:t.home?.name||'Équipe à confirmer',away:t.away?.name||'',homeScore:g.home??null,awayScore:g.away??null,homeLogo:t.home?.logo,awayLogo:t.away?.logo,date:when.slice(0,10),time:s.short==='TBD'?'':when.slice(11,16),sort:when.slice(11,16)||'99:99',status:footballState(s.short),rawStatus:s.short||'',minute:Number.isFinite(s.elapsed)?s.elapsed:null};
}
export function normalizeSportsDB(e){
 const date=e.dateEvent||'',time=e.strTime||'';
 return {id:String(e.idEvent||e.strEvent),league:e.strLeague||'Compétition non précisée',sport:e.strSport||'Sport',country:e.strCountry||'',home:e.strHomeTeam||e.strEvent||'Événement',away:e.strAwayTeam||'',homeScore:e.intHomeScore??null,awayScore:e.intAwayScore??null,homeLogo:e.strHomeTeamBadge,awayLogo:e.strAwayTeamBadge,date,time,sort:time||'99:99',status:dbState(e.strStatus||e.strProgress||'',date),rawStatus:e.strStatus||'',minute:null};
}
async function getJSON(url,headers={}){
 const r=await fetch(url,{headers:{Accept:'application/json',...headers},signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Provider unavailable');
 return r.json();
}
export async function scores(params,env={}){
 const date=params.get('date')||day(),sport=params.get('sport')||'',league=(params.get('league')||'').trim();
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!sports.has(sport)||league.length>120)throw new RangeError('invalid query');
 const football=Boolean(env.API_FOOTBALL_KEY&&sport==='Soccer');
 const premium=Boolean(env.SPORTSDB_API_KEY);
 const key=JSON.stringify([date,sport,football?'':league,football,premium]);
 const hit=cache.get(key);
 let data;
 if(hit&&Date.now()-hit.time<(date===day()?180000:900000))data=hit.data;
 else{
   if(football){
     const q=new URLSearchParams({date,timezone:'UTC'});
     const json=await getJSON('https://v3.football.api-sports.io/fixtures?'+q,{'x-apisports-key':env.API_FOOTBALL_KEY});
     if(!Array.isArray(json.response)||json.errors&&Object.keys(json.errors).length)throw Error('Provider rejected request');
     data={provider:'API-Football',coverage:'football',matches:json.response.map(normalizeFootball)};
   }else{
     const q=new URLSearchParams({d:date});
     if(sport)q.set('s',sport);
     if(league)q.set('l',league);
     const token=encodeURIComponent(env.SPORTSDB_API_KEY||'123');
     const json=await getJSON('https://www.thesportsdb.com/api/v1/json/'+token+'/eventsday.php?'+q);
     if(!('events' in json))throw Error('Provider returned invalid data');
     data={provider:'TheSportsDB',coverage:premium?'premium':'free',matches:(Array.isArray(json.events)?json.events:[]).map(normalizeSportsDB)};
   }
   // Keep only a bounded short-lived cache. API credentials never leave this server.
   if(cache.size>=80)cache.delete(cache.keys().next().value);cache.set(key,{data,time:Date.now()});
 }
 return football&&league?{...data,matches:data.matches.filter(m=>matchedLeague(m.league,league))}:data;
}
export function makeWorker(assets){
 return {async fetch(request,env={}){
   const u=new URL(request.url);
   if(typeof communityHandle==='function'){const publicCommunity=await communityHandle(request,env);if(publicCommunity)return publicCommunity;}
   if(typeof cmsHandle==='function'){const handled=await cmsHandle(request,env);if(handled)return handled;}
   if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405});
   if(u.pathname==='/api/sport-data'){
     try{if(typeof sportDetails!=='function')throw Error('Unavailable');return Response.json(await sportDetails(u.searchParams,env),{headers:{'Cache-Control':'private, max-age=60','X-Content-Type-Options':'nosniff'}})}
     catch(e){return Response.json({error:e instanceof RangeError?'Selection invalide':e.status?e.message:'Le fournisseur sportif est momentanement indisponible.'},{status:e instanceof RangeError?400:e.status||502,headers:{'Cache-Control':'no-store'}})}
   }
   if(u.pathname==='/api/scores'){
     try{return Response.json(await scores(u.searchParams,env),{headers:{'Cache-Control':'private, max-age=60'}})}
     catch(e){return Response.json({error:e instanceof RangeError?'Sélection invalide':'Le fournisseur de données est momentanément indisponible.'},{status:e instanceof RangeError?400:502,headers:{'Cache-Control':'no-store'}})}
   }
   const file=u.pathname==='/'?assets['/index.html']:u.pathname==='/admin'||u.pathname==='/admin/'?assets['/admin.html']:assets[u.pathname];
   if(!file)return new Response('Not found',{status:404});
   let content=file[0];
   if(u.pathname==='/'&&env.DB&&typeof cmsSettings==='function'){
     try{
       const s=await cmsSettings(env.DB),id=u.searchParams.get('article'),a=id?await cmsGet(env.DB,'articles',id):null;
       const real=a&&cmsPublicArticle(a)?a:null;
       const html=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
       content=content.replace(/<title>.*?<\/title>/i,'<title>'+html(real?.seoTitle||real?.title||s.seoTitle)+'</title>').replace(/<meta name="description" content="[^"]*">/i,'<meta name="description" content="'+html(real?.seoDescription||real?.desc||s.seoDescription)+'">');
     }catch{}
   }
   return new Response(request.method==='HEAD'?null:content,{headers:{'Content-Type':file[1],'Cache-Control':u.pathname==='/'?'no-cache':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
 }};
}
