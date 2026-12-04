function galleryUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

'use strict';
const registrationForm=document.querySelector('#regForm');registrationForm?.addEventListener('submit',e=>{e.preventDefault();const branch=new FormData(registrationForm).get('branch');if(!branch)return;location.href='https://wa.me/905467695853?text='+encodeURIComponent('Merhaba, Tokyo Spor Okulu '+branch+' branşına kayıt olmak istiyorum. Kayıt koşulları ve ders programı hakkında bilgi alabilir miyim?')});
(async()=>{try{const r=await fetch('api/gallery');if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))return;const items=await r.json(),g=document.querySelector('#galleryItems');if(!g||!Array.isArray(items))return;for(const item of items){const url=galleryUrl(item?.url);if(!url)continue;const a=document.createElement('a');a.className='glass';a.href=url;a.target='_blank';a.rel='noopener noreferrer';if(item.kind==='image'){const img=document.createElement('img');img.src=url;img.alt=item.title;img.loading='lazy';img.referrerPolicy='no-referrer';a.append(img)}const p=document.createElement('p');p.textContent=item.title;a.append(p);g.append(a)}}catch{}})();