(()=>{'use strict';
const root=document.querySelector('#apropos');if(!root)return;
function imageUrl(value){const s=String(value||'');if(/^\/media\/[a-f0-9-]{36}$/.test(s)||/^assets\/[a-z0-9_-]+\.(?:webp|jpe?g|png)$/i.test(s))return s;try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
function render(settings){const gallery=root.querySelector('.profile-gallery');for(const figure of root.querySelectorAll('[data-profile-field]')){const src=imageUrl(settings[figure.dataset.profileField]);const img=figure.querySelector('img');figure.hidden=!src;if(src){img.onerror=()=>{figure.hidden=true;gallery.hidden=!gallery.querySelector('figure:not([hidden])')};img.src=src}else img.removeAttribute('src');}gallery.hidden=!gallery.querySelector('figure:not([hidden])')}
window.insightProfile={render};
})();
