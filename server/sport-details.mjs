/* Server-only sports-data proxy. The browser never receives premium keys. */
const sportDetailCache=new Map();
async function sportDetailFetch(url,headers={}){
 const r=await fetch(url,{headers:{Accept:'application/json',...headers},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Sports provider unavailable');return r.json();
}
async function sportDetails(params,env={}){
 const kind=params.get('kind'),p=Object.fromEntries(params);const request=insightSportData.spec(kind,p);
 const viaFootball=!!(env.API_FOOTBALL_KEY&&request.football);
 if(kind==='transfers'&&!viaFootball){const err=Error('Les transferts automatiques nécessitent une clé API-Football.');err.status=503;throw err;}
 if(kind==='stats'&&p.provider==='API-Football'&&!viaFootball){const err=Error('Les statistiques de ce fournisseur ne sont pas disponibles.');err.status=503;throw err;}
 const provider=viaFootball?'API-Football':'TheSportsDB',coverage=viaFootball?'selon abonnement':env.SPORTSDB_API_KEY?'premium':'free';
 const key=JSON.stringify([provider,coverage,kind,p]);const hit=sportDetailCache.get(key),ttl=kind==='stats'?120000:kind==='standings'?900000:3600000;
 if(hit&&Date.now()-hit.at<ttl)return hit.data;
 let json;
 if(viaFootball){
  const headers={'x-apisports-key':env.API_FOOTBALL_KEY},f=request.football;
  json=await sportDetailFetch('https://v3.football.api-sports.io/'+f.path+'?'+new URLSearchParams(f.query),headers);
  if(kind==='transfers'){
   if(!Array.isArray(json.response)||json.errors&&Object.keys(json.errors).length)throw Error('Provider rejected query');
   const name=String(p.q||'').trim().toLowerCase(), matches=json.response.filter(t=>t.team?.name?.toLowerCase()===name),selected=matches.length===1?matches[0]:json.response.length===1?json.response[0]:null;
   if(!selected)return {provider,coverage,items:[],message:'Aucun club unique trouvé. Précisez le nom exact.'};
   const team=selected.team?.id;if(!Number.isInteger(team))throw Error('Invalid team');
   json=await sportDetailFetch('https://v3.football.api-sports.io/transfers?'+new URLSearchParams({team:String(team)}),headers);
  }
 }else{const token=encodeURIComponent(env.SPORTSDB_API_KEY||'123');json=await sportDetailFetch('https://www.thesportsdb.com/api/v1/json/'+token+'/'+request.path+'?'+new URLSearchParams(request.query));}
 const data={provider,coverage,items:insightSportData.normalize(kind,json,request,provider)};
 if(sportDetailCache.size>=120)sportDetailCache.delete(sportDetailCache.keys().next().value);sportDetailCache.set(key,{at:Date.now(),data});return data;
}
