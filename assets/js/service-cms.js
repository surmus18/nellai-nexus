/* Progressive CMS hydration. Static source pages remain the original design/content baseline. */
(async function(){
 const clean=s=>String(s||'').trim(), slugFrom=a=>{try{return new URL(a.href,location.href).pathname.match(/services\/([^/]+)/)?.[1]||''}catch{return''}};
 const esc=s=>clean(s).replace(/\/$/,'');
 const fallbackImage='/assets/images/logo.jpg';
 const setServiceImage=(img,svc)=>{img.alt=svc.display_image_url?svc.name:`${svc.name} (service photos coming soon)`;img.onerror=()=>{if(img.dataset.nnFallbackApplied)return;img.dataset.nnFallbackApplied='true';img.src=fallbackImage};img.src=svc.display_image_url||fallbackImage};
 try{
  const response=await fetch('/api/services',{headers:{Accept:'application/json'},cache:'no-store'});
  if(!response.ok)return;const data=await response.json(),services=(data.services||[]).filter(s=>s.status==='published').sort((a,b)=>a.sort_order-b.sort_order);
  if(!services.length)return;
  const bySlug=new Map(services.map(s=>[s.slug,s]));
  // Service navigation links in the original desktop/footer menus.
  const isCardLink=a=>!!a.closest('main')&&!!a.closest('main').querySelector('img')&&!!a.closest('main').querySelector('h2,h3');
  document.querySelectorAll('a[href*="services/"]').forEach(a=>{const slug=slugFrom(a),svc=bySlug.get(slug);if(!svc){if(slug)a.remove();return}a.href='/services/'+svc.slug;if(isCardLink(a)||a.closest('section'))return;const label=a.querySelector('span')||[...a.childNodes].find(n=>n.nodeType===3);if(label){if(label.nodeType===3)label.textContent=' '+svc.name;else label.textContent=svc.name}else a.textContent=svc.name});
  // Update all original service cards in place, retaining their existing classes and layout.
  const getCard=a=>{let n=a;for(let i=0;i<7&&n&&n!==document.body;i++,n=n.parentElement){if(n.querySelector('img')&&n.querySelector('h2,h3')&&n.querySelector('p'))return n}return null};
  const groups=new Map();
  if(location.pathname==='/'||location.pathname==='/index.html'||location.pathname==='/services'||location.pathname==='/services.html')document.querySelectorAll('a[href*="services/"]').forEach(a=>{if(a.closest('header,footer'))return;const card=getCard(a),slug=slugFrom(a);if(!card||!slug)return;let list=groups.get(card.parentElement);if(!list)groups.set(card.parentElement,list=[]);if(!list.some(x=>x.card===card))list.push({card,slug})});
  for(const [parent,items] of groups){
   const home=location.pathname==='/'||location.pathname.endsWith('/index.html');
   const ordered=home?services.slice(0,4):services;
   const template=items[0]?.card;
   for(const item of items){const svc=bySlug.get(item.slug);if(!svc){item.card.hidden=true;continue}item.card.dataset.cmsSlug=svc.slug;item.card.hidden=false;
    const link=item.card.querySelector('a[href*="services/"]');if(link)link.href='/services/'+svc.slug;
    const heading=item.card.querySelector('h2,h3');if(heading)heading.textContent=svc.name;
    const p=item.card.querySelector('p');if(p)p.textContent=svc.description||'';
    const img=item.card.querySelector('img');if(img)setServiceImage(img,svc);const wa=item.card.querySelector('a[href*="wa.me"]');if(wa){const u=new URL(wa.href);u.searchParams.set('text','Hello Nellai Nexus, I am enquiring about '+svc.name);wa.href=u.href}
   }
   const present=new Set(items.map(i=>i.slug));
   for(const svc of ordered){if(present.has(svc.slug)||!template)continue;const copy=template.cloneNode(true);copy.hidden=false;copy.dataset.cmsSlug=svc.slug;copy.querySelectorAll('a[href*="services/"]').forEach(a=>a.href='/services/'+svc.slug);const h=copy.querySelector('h2,h3');if(h)h.textContent=svc.name;const p=copy.querySelector('p');if(p)p.textContent=svc.description||'';const img=copy.querySelector('img');if(img)setServiceImage(img,svc);const wa=copy.querySelector('a[href*="wa.me"]');if(wa){const u=new URL(wa.href);u.searchParams.set('text','Hello Nellai Nexus, I am enquiring about '+svc.name);wa.href=u.href}parent.append(copy)}
   const sequence=ordered.map(s=>parent.querySelector('[data-cms-slug="'+CSS.escape(s.slug)+'"]')).filter(Boolean);sequence.forEach(n=>parent.append(n));
  }
  // Rebuild the existing service mega menus from the published catalog, retaining original styling.
  document.querySelectorAll('.mega-menu .grid').forEach(menu=>{const seed=menu.querySelector('a');if(!seed)return;menu.replaceChildren();for(const svc of services){const a=seed.cloneNode(true);a.href='/services/'+svc.slug;const span=a.querySelector('span');if(span)span.textContent=svc.name;else{const text=[...a.childNodes].find(n=>n.nodeType===3);if(text)text.textContent=' '+svc.name;else a.textContent=svc.name}menu.append(a)}});
  const serviceSelect=document.querySelector('#q_service');if(serviceSelect){const first=serviceSelect.querySelector('option');serviceSelect.replaceChildren();if(first)serviceSelect.append(first);for(const svc of services){const option=document.createElement('option');option.value=svc.name;option.textContent=svc.name;serviceSelect.append(option)}}
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const n=walker.currentNode;if(/\b12\b/.test(n.nodeValue)&&/service/i.test(n.nodeValue))n.nodeValue=n.nodeValue.replace(/\b12\b/g,String(services.length))}
  document.querySelectorAll('meta[content]').forEach(m=>{if(/\b12\b/.test(m.content)&&/service/i.test(m.content))m.content=m.content.replace(/\b12\b/g,String(services.length))});
  // Original service pages keep their layout; only explicitly CMS-managed images change.
  const match=location.pathname.match(/^\/services\/([^/.]+)\/?$/);
  if(match){const svc=bySlug.get(match[1]);if(!svc)return;const media=(svc.images||[]).filter(i=>i.status==='active').sort((a,b)=>(b.is_primary||0)-(a.is_primary||0)||a.sort_order-b.sort_order);
   const main=document.querySelector('main')||document.body,targets=[...main.querySelectorAll('img[data-nn-managed-image]')];
   targets.forEach((img,index)=>{const image=media[index];img.hidden=!image;if(image){img.src=image.url;img.alt=image.alt_text||svc.name;img.onerror=()=>{img.hidden=true}}});
   if(media.length>targets.length&&targets.length){const last=targets[targets.length-1];for(let i=targets.length;i<media.length;i++){const img=last.cloneNode(false);img.hidden=false;img.src=media[i].url;img.alt=media[i].alt_text||svc.name;img.removeAttribute('data-nn-managed-image');img.onerror=()=>{img.hidden=true};last.parentElement.append(img)}}
   const countTargets=document.querySelectorAll('a,span,h2,h3');countTargets.forEach(el=>{if(/all\\s+12\\s+services|all 12 event services|all 12 services with/i.test(el.textContent))el.textContent=el.textContent.replace(/12/g,String(services.length))})
  }
  // Keep visible count labels aligned with published catalog size.
  document.querySelectorAll('a,span').forEach(el=>{if(/all 12 (event )?services/i.test(el.textContent))el.textContent=el.textContent.replace(/12/g,String(services.length))});
 }catch(e){console.warn('Nellai Nexus CMS content could not be refreshed.',e)}
})();
