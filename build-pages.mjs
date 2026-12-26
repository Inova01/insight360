import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('./dist/', import.meta.url));
if (!process.argv[2]) throw new Error('Usage: node build-pages.mjs <nouveau-dossier-de-sortie>');
const out = resolve(process.argv[2]);
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const scores = readFileSync(join(dist, 'scores.js'), 'utf8');
function replaceOnce(text, from, to) {
  if (!text.includes(from)) throw new Error('Source modifiee: ' + from);
  return text.replace(from, to);
}
let publicHtml = replaceOnce(html, '<a href="/admin" class="cms-admin-link">Espace rédaction</a>', '');
publicHtml = replaceOnce(publicHtml, '<script src="cms-public.js"></script>', '');
// Inline only the explicitly approved public donation configuration. Escape HTML-significant
// characters to avoid script-tag termination and never use CMS database records here.
const donationConfig=JSON.stringify(JSON.parse(readFileSync(join(dist,'donations.json'),'utf8'))).replace(/</g,'\\u003c');
const supportTag='<script src="support.js?v=4"></script>';
publicHtml=replaceOnce(publicHtml,supportTag,'<script type="application/json" id="support-config">'+donationConfig+'</script>'+supportTag);
const pagesBase='https://inova01.github.io/insight360/';
publicHtml=publicHtml.replace('</head>','<link rel="canonical" href="'+pagesBase+'"><meta property="og:title" content="Insight360 — Le sport, sans frontières."><meta property="og:description" content="Actualités, chroniques et résultats sportifs."><meta property="og:url" content="'+pagesBase+'"><meta property="og:type" content="website"></head>');
const publicScores = replaceOnce(scores, "if(location.protocol!=='file:'){", 'if(false){');
mkdirSync(out);
// Only these explicitly listed public assets are included. No CMS, database,
// environment files, administration scripts, or server API code.
for (const file of ['profile.css','profile.js','style.css','expanded.css','scores.css','cms-public.css','content.js','app-v2.js','featured-carousel.js','featured-carousel.css','video-links.js','videos.js','videos.css','videos.json','support.js','support.css','responsive.css','donations.json','sport-data.js','sport-hub.css','sportsdesk.json','community.css','community.json','monetization.css','monetization.json','articles.json']) {
  copyFileSync(join(dist, file), join(out, file));
}
mkdirSync(join(out,'assets'));
for(const key of ['portrait','professional','radio','football','terrain']){const file='assets/denizard-'+key+'.jpg';copyFileSync(join(dist,file),join(out,file));}
writeFileSync(join(out, 'index.html'), publicHtml);
writeFileSync(join(out, 'scores.js'), publicScores);
writeFileSync(join(out,'sport-hub.js'),replaceOnce(readFileSync(join(dist,'sport-hub.js'),'utf8'),'const USE_SERVER=true;','const USE_SERVER=false;'));
writeFileSync(join(out,'community.js'),replaceOnce(readFileSync(join(dist,'community.js'),'utf8'),'const COMMUNITY_SERVER=true;','const COMMUNITY_SERVER=false;'));
writeFileSync(join(out,'monetization.js'),replaceOnce(readFileSync(join(dist,'monetization.js'),'utf8'),'const MONETIZATION_SERVER=true;','const MONETIZATION_SERVER=false;'));
writeFileSync(join(out, '.nojekyll'), '');
writeFileSync(join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+pagesBase+'</loc></url></urlset>');
console.log('Insight360: public static preview built.');
