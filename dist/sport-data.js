/* Shared sports provider request specifications and normalizers. No private key in this file. */
const insightSportData = (()=>{
  const leagues=[['4328','39','Premier League','Angleterre'],['4335','140','La Liga','Espagne'],['4331','78','Bundesliga','Allemagne'],['4334','61','Ligue 1','France'],['4332','135','Serie A','Italie']];
  const clean=(v,n=160)=>String(v??'').trim().slice(0,n), numeric=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v);
  const id=v=>/^\d{1,12}$/.test(String(v??''))?String(v):'';
  const currentSeason=()=>{const d=new Date();const y=d.getUTCFullYear()-(d.getUTCMonth()<6?1:0);return `${y}-${y+1}`;};
  const names=v=>clean(v,80);
  const kinds=new Set(['standings','team','player','roster','calendar','team-calendar','stats','transfers']);
  function spec(kind,p={}){
    if(!kinds.has(kind))throw new RangeError('Unknown sports resource');
    const league=leagues.find(l=>l[0]===String(p.league||''));
    const season=String(p.season||currentSeason());
    if(kind==='standings'){
      if(!league||!/^20\d{2}-20\d{2}$/.test(season)||Number(season.slice(5))!==Number(season.slice(0,4))+1)throw new RangeError('Invalid league or season');
      return {path:'lookuptable.php',query:{l:league[0],s:season},key:'table',football:{path:'standings',query:{league:league[1],season:season.slice(0,4)}}};
    }
    if(kind==='team'||kind==='player'||kind==='transfers'){
      const q=names(p.q);if(q.length<2||q.length>80)throw new RangeError('Invalid name');
      if(kind==='transfers')return {football:{path:'teams',query:{search:q}},key:'response'};
      return {path:kind==='team'?'searchteams.php':'searchplayers.php',query:{[kind==='team'?'t':'p']:q},key:kind==='team'?'teams':'player'};
    }
    if(kind==='calendar'){
      if(!league)throw new RangeError('Invalid league');return {path:p.period==='past'?'eventspastleague.php':'eventsnextleague.php',query:{id:league[0]},key:'events'};
    }
    const entity=id(p.id);if(!entity)throw new RangeError('Invalid entity id');
    if(kind==='stats')return {path:'lookupeventstats.php',query:{id:entity},key:'eventstats',football:String(p.provider)==='API-Football'?{path:'fixtures/statistics',query:{fixture:entity}}:null};
    if(kind==='roster')return {path:'lookup_all_players.php',query:{id:entity},key:'player'};
    return {path:p.period==='past'?'eventslast.php':'eventsnext.php',query:{id:entity},key:'events'};
  }
  const standing=(r)=>({rank:numeric(r.intRank),id:id(r.idTeam),name:clean(r.strTeam),badge:clean(r.strBadge,500),played:numeric(r.intPlayed),won:numeric(r.intWin),draw:numeric(r.intDraw),lost:numeric(r.intLoss),gf:numeric(r.intGoalsFor),ga:numeric(r.intGoalsAgainst),gd:numeric(r.intGoalDifference),points:numeric(r.intPoints),season:clean(r.strSeason),group:clean(r.strGroup),form:clean(r.strForm,12),updated:clean(r.dateUpdated)});
  const footballStanding=(r,season,group)=>({rank:numeric(r.rank),id:id(r.team?.id),name:clean(r.team?.name),badge:clean(r.team?.logo,500),played:numeric(r.all?.played),won:numeric(r.all?.win),draw:numeric(r.all?.draw),lost:numeric(r.all?.lose),gf:numeric(r.all?.goals?.for),ga:numeric(r.all?.goals?.against),gd:numeric(r.goalsDiff),points:numeric(r.points),season:clean(season),group:clean(r.group||group),form:clean(r.form,12),updated:clean(r.update)});
  const team=r=>({id:id(r.idTeam),name:clean(r.strTeam),sport:clean(r.strSport),country:clean(r.strCountry),league:clean(r.strLeague),stadium:clean(r.strStadium),founded:clean(r.intFormedYear),image:clean(r.strBadge||r.strLogo,500),description:clean(r.strDescriptionFR||r.strDescriptionEN,1300),descriptionLanguage:r.strDescriptionFR?'fr':'en'});
  const player=r=>({id:id(r.idPlayer),name:clean(r.strPlayer),sport:clean(r.strSport),country:clean(r.strNationality),team:clean(r.strTeam),position:clean(r.strPosition),born:clean(r.dateBorn),number:clean(r.strNumber),image:clean(r.strThumb||r.strCutout,500),description:clean(r.strDescriptionFR||r.strDescriptionEN,1000),descriptionLanguage:r.strDescriptionFR?'fr':'en'});
  const event=r=>({id:id(r.idEvent),home:clean(r.strHomeTeam||r.strEvent),away:clean(r.strAwayTeam),homeBadge:clean(r.strHomeTeamBadge,500),awayBadge:clean(r.strAwayTeamBadge,500),homeScore:numeric(r.intHomeScore),awayScore:numeric(r.intAwayScore),league:clean(r.strLeague),date:clean(r.dateEvent),time:clean(r.strTime,8),status:clean(r.strStatus),venue:clean(r.strVenue),sport:clean(r.strSport),provider:'TheSportsDB'});
  function normalize(kind,raw,request,provider='TheSportsDB'){
    if(provider==='API-Football'){
      if(!Array.isArray(raw.response)||raw.errors&&Object.keys(raw.errors).length)throw Error('Provider response invalid');
      if(kind==='standings')return raw.response.flatMap(l=>(l.league?.standings||[]).flatMap(g=>g.map(r=>footballStanding(r,request.query.s, r.group)))).filter(r=>r.name);
      if(kind==='stats'){const [home,away]=raw.response;const a=home?.statistics||[],b=away?.statistics||[];return [...new Set([...a,...b].map(x=>x.type))].map(label=>({label:clean(label),home:a.find(x=>x.type===label)?.value??null,away:b.find(x=>x.type===label)?.value??null}));}
      if(kind==='transfers')return raw.response.flatMap(p=>(p.transfers||[]).map(r=>({player:clean(p.player?.name),date:clean(r.date),type:clean(r.type),from:clean(r.teams?.out?.name),to:clean(r.teams?.in?.name)}))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,50);
      return [];
    }
    let rows=raw[request.key];if(rows==null&&Object.hasOwn(raw,request.key))rows=[];
    if(!Array.isArray(rows))throw Error('Provider response invalid');
    if(kind==='standings')return rows.map(standing).filter(r=>r.name);
    if(kind==='team')return rows.map(team).filter(r=>r.name);
    if(kind==='player'||kind==='roster')return rows.map(player).filter(r=>r.name);
    if(kind==='stats')return rows.map(r=>({label:clean(r.strStat),home:r.intHome??null,away:r.intAway??null})).filter(r=>r.label);
    return rows.map(event).filter(r=>r.home);
  }
  return {leagues,currentSeason,spec,normalize};
})();
