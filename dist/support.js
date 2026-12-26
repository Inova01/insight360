(() => {
  'use strict';
  const root=document.querySelector('#soutenir');if(!root)return;
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const groups=[['Haïti · Portefeuilles mobiles',[['moncash','MonCash','M','Portefeuille mobile'],['natcash','NatCash','N','Portefeuille mobile']]],['Haïti · Virements bancaires',[['unibank','Unibank','U','Virement bancaire'],['sogebank','Sogebank','S','Virement bancaire'],['bnc','BNC','BNC','Virement bancaire']]],['International',[['paypal','PayPal','P','Lien de donation'],['zelle','Zelle','Z','Virement via Zelle'],['cashapp','Cash App','$','Identifiant Cash App'],['westernunion','Western Union','WU','Transfert international']]]];
  const keys={paypal:'donationPaypal',zelle:'donationZelle',cashapp:'donationCashapp',westernunion:'donationWesternunion',moncash:'donationMoncash',natcash:'donationNatcash',sogebank:'donationSogebank',unibank:'donationUnibank',bnc:'donationBnc'};
  const banks={sogebank:[['USD · Dollars','donationSogebankUsd'],['HTG · Gourdes','donationSogebankHtg']],unibank:[['USD · Dollars','donationUnibankUsd'],['HTG · Gourdes','donationUnibankHtg']]};
  let config={},fromCMS=false;
  function paymentLink(key,value){
    if(key==='cashapp'&&/^\$[A-Za-z0-9]{1,20}$/.test(value))return 'https://cash.app/'+value;
    if(!['paypal','cashapp'].includes(key))return '';
    try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
      if(key==='paypal'&&['paypal.com','www.paypal.com','paypal.me','www.paypal.me'].includes(u.hostname)&&u.pathname!=='/')return u.href;
      if(key==='cashapp'&&['cash.app','www.cash.app'].includes(u.hostname)&&/^\/\$[A-Za-z0-9]{1,20}\/?$/.test(u.pathname))return u.href;
    }catch{}return '';
  }
  function draw(settings,authoritative=false){
    if(authoritative)fromCMS=true;else if(fromCMS)return;config=settings||{};
    const value=key=>String(config[key]||'').trim();
    root.querySelector('#support-message').textContent=value('donationMessage')||'Votre soutien aide Insight360 à développer un journalisme sportif indépendant, des reportages et des contenus pour la communauté.';
    const beneficiary=root.querySelector('#support-beneficiary');
    beneficiary.hidden=!value('donationBeneficiary');
    beneficiary.querySelector('strong').textContent=value('donationBeneficiary');
    let count=0;
    function details(label,key){return '<div class="support-account"><span>'+escape(label)+'</span><div class="support-details">'+escape(value(key))+'</div><button class="support-action" type="button" data-copy-method="'+escape(key)+'">Copier</button></div>';}
    root.querySelector('#support-methods').innerHTML=groups.map(([name,methods])=>'<div class="support-group"><h3>'+escape(name)+'</h3><div class="support-grid">'+methods.map(([key,label,mark,desc])=>{
      const v=value(keys[key]),link=paymentLink(key,v),accounts=(banks[key]||[]).filter(([,k])=>value(k));
      const ready=key==='paypal'||key==='cashapp'?!!link:!!(v||accounts.length);if(ready)count++;
      let body='<p class="support-pending">Coordonnées à venir</p>';
      if(ready)body=link?'<a href="'+escape(link)+'" target="_blank" rel="noopener noreferrer" class="support-action">Faire un don ↗</a>':accounts.length?accounts.map(([l,k])=>details(l,k)).join('')+(v?details('Instructions complémentaires',keys[key]):''):details(['moncash','natcash'].includes(key)?'Numéro de réception':'Coordonnées',keys[key]);
      return '<article class="support-method"><div class="support-top"><span class="support-mark support-'+escape(key)+'" aria-hidden="true">'+escape(mark)+'</span><div><h4>'+escape(label)+'</h4><span>'+escape(desc)+'</span></div></div>'+body+'</article>';
    }).join('')+'</div></div>').join('');
    root.querySelector('#support-status').textContent=count?'Les dons sont effectués directement auprès du service choisi, hors de ce site. Vérifiez le bénéficiaire, le numéro et la devise avant toute confirmation. Insight360 ne traite pas les paiements ici.':'Les moyens de donation sont en cours de configuration. Aucun versement n’est actuellement demandé sur cette page.';
  }
  root.addEventListener('click',async ev=>{const b=ev.target.closest('[data-copy-method]');if(!b)return;const key=b.dataset.copyMethod;const allowed=Object.values(keys).concat(Object.values(banks).flat().map(([,k])=>k));if(!allowed.includes(key))return;const value=String(config[key]||'').trim();if(!value)return;const feedback=root.querySelector('#support-feedback');try{await navigator.clipboard.writeText(value);b.textContent='Copié !';feedback.textContent='Coordonnées copiées.';setTimeout(()=>{b.textContent='Copier'},2500);}catch{feedback.textContent='Sélectionnez et copiez les coordonnées affichées.';}});
  window.insightSupport={render:draw};draw({});
  const embedded=document.querySelector('#support-config');
  if(embedded){try{draw(JSON.parse(embedded.textContent));}catch{}}
  else if(location.protocol!=='file:')fetch('donations.json?v=4',{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(data=>draw(data)).catch(()=>{});

})();
