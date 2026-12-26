(() => {
  'use strict';
  const root=document.querySelector('#soutenir');if(!root)return;
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const groups=[['International', [['paypal','PayPal','P','Lien de donation'],['zelle','Zelle','Z','Virement via Zelle'],['cashapp','Cash App','$','Identifiant Cash App'],['westernunion','Western Union','WU','Transfert international']]],['Haïti', [['moncash','MonCash','M','Portefeuille mobile'],['natcash','NatCash','N','Portefeuille mobile'],['sogebank','Sogebank','S','Virement bancaire'],['unibank','Unibank','U','Virement bancaire'],['bnc','BNC','BNC','Virement bancaire']]]];
  const keys={paypal:'donationPaypal',zelle:'donationZelle',cashapp:'donationCashapp',westernunion:'donationWesternunion',moncash:'donationMoncash',natcash:'donationNatcash',sogebank:'donationSogebank',unibank:'donationUnibank',bnc:'donationBnc'};
  let config={},fromCMS=false;
  function paymentLink(key,value){
    if(key==='cashapp'&&/^\$[A-Za-z0-9]{1,20}$/.test(value))return 'https://cash.app/'+value;
    if(!['paypal','cashapp'].includes(key))return '';
    try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
      if(key==='paypal'&&['paypal.com','www.paypal.com','paypal.me','www.paypal.me'].includes(u.hostname)&&u.pathname!=='/') return u.href;
      if(key==='cashapp'&&['cash.app','www.cash.app'].includes(u.hostname)&&/^\/\$[A-Za-z0-9]{1,20}\/?$/.test(u.pathname))return u.href;
    }catch{}return '';
  }
  function draw(settings,authoritative=false){
    if(authoritative)fromCMS=true;else if(fromCMS)return;config=settings||{};
    const message=root.querySelector('#support-message');message.textContent=String(config.donationMessage||'Votre soutien aide Insight360 à développer un journalisme sportif indépendant, des reportages et des contenus pour la communauté.');
    let count=0;
    root.querySelector('#support-methods').innerHTML=groups.map(([name,methods])=>`<div class="support-group"><h3>${escape(name)}</h3><div class="support-grid">${methods.map(([key,label,mark,desc])=>{const value=String(config[keys[key]]||'').trim();const link=paymentLink(key,value);const ready=key==='paypal'||key==='cashapp'?!!link:!!value;if(ready)count++;return `<article class="support-method"><div class="support-top"><span class="support-mark support-${key}" aria-hidden="true">${escape(mark)}</span><div><h4>${escape(label)}</h4><span>${escape(desc)}</span></div></div>${ready?link?`<a href="${escape(link)}" target="_blank" rel="noopener noreferrer" class="support-action">Faire un don ↗</a>`:`<div class="support-details">${escape(value)}</div><button class="support-action" type="button" data-copy-method="${key}">Copier les coordonnées</button>`:'<p class="support-pending">Coordonnées à venir</p>'}</article>`;}).join('')}</div></div>`).join('');
    root.querySelector('#support-status').textContent=count?'Les dons sont effectués auprès du service choisi, hors de ce site. Vérifiez toujours le bénéficiaire avant de confirmer.':'Les moyens de donation sont en cours de configuration. Aucun versement n’est actuellement demandé sur cette page.';
  }
  root.addEventListener('click',async ev=>{const b=ev.target.closest('[data-copy-method]');if(!b)return;const value=String(config[keys[b.dataset.copyMethod]]||'');if(!value)return;try{await navigator.clipboard.writeText(value);b.textContent='Coordonnées copiées';setTimeout(()=>{b.textContent='Copier les coordonnées'},2500);}catch{root.querySelector('#support-feedback').textContent='Sélectionnez et copiez les coordonnées affichées.';}});
  window.insightSupport={render:draw};draw({});
  if(location.protocol!=='file:')fetch('donations.json').then(r=>r.ok?r.json():{}).then(data=>draw(data)).catch(()=>{});
})();
