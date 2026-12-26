/* Shared URL validation for the public player and the CMS. Never accepts arbitrary embed HTML. */
const insightVideoLinks = (() => {
  const youtube = /^[A-Za-z0-9_-]{11}$/;
  const mediaPath = /^\/media\/[a-f0-9-]{36}$/;
  const exact = (u, names) => names.includes(u.hostname.toLowerCase());
  function parse(value) {
    const raw = String(value || '').trim();
    if (mediaPath.test(raw)) return {platform:'Fichier MP4',url:raw,embed:raw,mode:'video',kind:'video'};
    let u; try { u = new URL(raw); } catch { return null; }
    if (u.protocol !== 'https:' || u.username || u.password || u.port || raw.length > 1500) return null;
    const p=u.pathname.split('/').filter(Boolean), host=u.hostname.toLowerCase();
    if (exact(u,['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtube-nocookie.com'])) {
      const id = host==='youtu.be' ? p[0] : p[0]==='watch' ? u.searchParams.get('v') : ['shorts','live','embed'].includes(p[0]) ? p[1] : '';
      if (!youtube.test(id || '')) return null;
      const kind=p[0]==='shorts'?'short':p[0]==='live'?'live':'video';
      return {platform:'YouTube',url:u.href,embed:'https://www.youtube-nocookie.com/embed/'+id+'?rel=0&playsinline=1',mode:'iframe',kind};
    }
    if (exact(u,['facebook.com','www.facebook.com','m.facebook.com','fb.watch'])) {
      const reel=p[0]==='reel'&&/^\d+$/.test(p[1]||'');
      const video=p.includes('videos')&&/^\d+$/.test(p.at(-1)||'') || (p[0]==='watch'&&/^\d+$/.test(u.searchParams.get('v')||''));
      const live=p.includes('live')&&/^\d+$/.test(u.searchParams.get('v')||p.at(-1)||'');
      const share=p[0]==='share'&&p.length>=2 || host==='fb.watch'&&p.length===1;
      if(!reel&&!video&&!live&&!share)return null;
      const embed=reel||video||live?'https://www.facebook.com/plugins/video.php?'+new URLSearchParams({href:u.href,show_text:'false',width:'720',autoplay:'false'}):'';
      return {platform:'Facebook',url:u.href,embed,mode:embed?'iframe':'link',kind:reel?'short':live?'live':'video'};
    }
    if (exact(u,['tiktok.com','www.tiktok.com','m.tiktok.com','vm.tiktok.com','vt.tiktok.com'])) {
      const post=p[0]?.startsWith('@')&&p[1]==='video'&&/^\d{10,25}$/.test(p[2]||'');
      const live=p[0]?.startsWith('@')&&p[1]==='live';
      const share=['vm.tiktok.com','vt.tiktok.com'].includes(host)&&p.length===1||p[0]==='t'&&p.length===2;
      if(!post&&!live&&!share)return null;
      return {platform:'TikTok',url:u.href,embed:post?'https://www.tiktok.com/player/v1/'+p[2]+'?autoplay=0&description=1&music_info=1':'',mode:post?'iframe':'link',kind:live?'live':'short'};
    }
    if (exact(u,['instagram.com','www.instagram.com']) && ['reel','reels','p','tv'].includes(p[0]) && /^[A-Za-z0-9_-]+$/.test(p[1]||'')) {
      const kind=p[0]==='reel'||p[0]==='reels'?'short':'video';
      // The original link is always offered. Embedding may be disabled by the creator.
      return {platform:'Instagram',url:u.href,embed:'https://www.instagram.com/'+(kind==='short'?'reel':p[0])+'/'+p[1]+'/embed/',mode:'iframe',kind};
    }
    return null;
  }
  return {parse};
})();
