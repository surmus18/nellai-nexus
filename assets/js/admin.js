(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const localKey = 'nn-admin-local-identity';
  const localHost = ['localhost','127.0.0.1','::1'].includes(location.hostname);
  const state = {admin:null,services:[],images:[],service:null,preview:null,filter:'all',query:'',replacement:null,imageUrls:new Map(),busy:false};
  const el = (tag, cls, text) => { const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n; };
  const btn = (text, cls, fn, disabled) => { const n=el('button',cls,text); n.type='button'; n.disabled=!!disabled; n.addEventListener('click',fn); return n; };
  function localEmail(){ if(!localHost)return ''; try{return sessionStorage.getItem(localKey)||''}catch{return ''} }
  function headers(extra){ const h=new Headers(extra||{}); if(localEmail())h.set('x-nn-local-admin',localEmail()); return h; }
  function showAuth(message,title){
    $('auth-title').textContent=title||'Sign-in required'; $('auth-message').textContent=message;
    $('auth-screen').hidden=false; $('local-auth-form').hidden=!localHost; $('login-again').hidden=localHost;
    $('local-signout').hidden=!localHost||!localEmail();
  }
  function notice(message,type){
    const n=$('notice'); clearTimeout(state.noticeTimer); n.textContent=message; n.className='notice notice-'+(type||'info'); n.hidden=false;
    state.noticeTimer=setTimeout(()=>n.hidden=true,6500);
  }
  async function api(path,options){
    const opts=Object.assign({credentials:'same-origin'},options||{}); opts.headers=headers(opts.headers);
    if(opts.body && !(opts.body instanceof FormData) && !opts.headers.has('content-type'))opts.headers.set('content-type','application/json');
    let r; try{r=await fetch(path,opts)}catch{throw new Error('Could not reach the admin service. Check the connection and try again.')}
    let body=null; if((r.headers.get('content-type')||'').includes('application/json')){try{body=await r.json()}catch{}}
    if(r.status===401)showAuth('Your admin session is unavailable or has expired.');
    if(!r.ok)throw new Error(body&&body.error&&body.error.message||'The request could not be completed.');
    return body;
  }
  function imageSource(s){return s.fallback_image_path?'/'+s.fallback_image_path.replace(/^\//,''):''}
  function renderStats(){
    const active=state.services.filter(s=>s.status!=='deleted');
    $('stat-total').textContent=active.length; $('stat-published').textContent=active.filter(s=>s.status==='published').length;
    $('stat-drafts').textContent=active.filter(s=>s.status==='draft').length;
  }
  function filtered(){
    const q=state.query.trim().toLowerCase();
    return state.services.filter(s=>(state.filter==='all'||s.status===state.filter)&&(!q||[s.name,s.slug,s.description].some(v=>String(v||'').toLowerCase().includes(q))));
  }
  function renderServices(){
    const grid=$('services-grid'); const count=k=>state.services.filter(s=>s.status===k).length;
    $('count-all').textContent=state.services.length; $('count-published').textContent=count('published');
    $('count-draft').textContent=count('draft'); $('count-deleted').textContent=count('deleted'); renderStats(); grid.replaceChildren();
    if(state.loading){grid.append(el('div','empty-loading','Loading event services...'));return}
    const rows=filtered(); if(!rows.length){const empty=el('div','empty-state');empty.append(el('strong','',state.services.length?'No services match this view':'Your catalog is empty'));empty.append(el('span','',state.services.length?'Try another filter or search term.':'Add your first event service to get started.'));grid.append(empty);return}
    rows.forEach(s=>grid.append(card(s)));
  }
  function card(s){
    const c=el('article','service-card'+(s.status==='deleted'?' service-card-deleted':'')), wrap=el('div','service-image-wrap'), uploaded=(s.images||[]).find(i=>i.status==='active'), src=s.display_image_url||imageSource(s);
    if(src||uploaded){const img=el('img','service-image');if(src)img.src=src;img.alt=s.name||'Event service';img.loading='lazy';img.onerror=()=>img.hidden=true;wrap.append(img)}
    const status=s.status==='published'?'Published':s.status==='deleted'?'Deleted':'Draft';
    wrap.append(el('span','status-badge status-'+s.status,status),el('span','order-badge','#'+s.sort_order));c.append(wrap);
    const b=el('div','service-card-body');b.append(el('h3','service-title',s.name),el('div','service-slug','/'+s.slug),el('p','service-description',s.description||'No description has been added yet.'));
    const actions=el('div','service-card-actions'), menu=el('div','service-card-menu');
    if(s.status==='deleted')menu.append(btn('Restore','button button-outline',()=>restoreService(s)));
    else{
      menu.append(btn('Edit','button button-quiet',()=>openEditor(s)),btn('Preview','button button-quiet',()=>openPreview(s)));
      if(s.status==='draft')menu.append(btn('Publish','button button-outline',()=>openPreview(s)));
      else menu.append(btn('Unpublish','button button-quiet',()=>changePublication(s,'unpublish')));
    }
    actions.append(menu); if(state.admin&&state.admin.role==='owner'&&s.status!=='deleted')actions.append(btn('Delete','button button-danger',()=>deleteService(s)));
    b.append(actions);c.append(b);return c;
  }
  async function loadServices(){
    state.loading=true;renderServices();
    try{const r=await api('/api/admin/services');state.services=Array.isArray(r.services)?r.services:[];state.loading=false;renderServices()}
    catch(e){state.loading=false;renderServices();throw e}
  }
  const actionNames={'service.create':'Created a service','service.update':'Updated service details','service.publish':'Published a service','service.unpublish':'Unpublished a service','service.delete':'Moved a service to Deleted','service.restore':'Restored a service','image.upload':'Uploaded an image','image.replace':'Replaced an image','image.update':'Updated image details','image.reorder':'Changed image order','image.delete':'Moved an image to Deleted','image.restore':'Restored an image','storage.cleanup':'Ran image storage cleanup'};
  function dateLabel(value){const d=new Date(value);return isNaN(d.getTime())?'':d.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}
  async function loadAudit(){
    const list=$('activity-list');list.replaceChildren(el('div','loading-row','Loading activity...'));
    try{
      const r=await api('/api/admin/audit?limit=5'), rows=Array.isArray(r.activities)?r.activities:[];
      list.replaceChildren();if(!rows.length){list.append(el('div','loading-row','No activity has been recorded yet.'));return}
      rows.forEach(row=>{const line=el('div','activity-row'),copy=el('div','activity-copy');copy.append(el('div','activity-title',(actionNames[row.action]||String(row.action||'Updated content').replace(/[._]/g,' '))+(row.service_name?': '+row.service_name:'')),el('div','activity-detail',row.actor_email||'Admin'));line.append(el('div','activity-marker',(row.actor_email||'?').slice(0,1).toUpperCase()),copy,el('time','activity-time',dateLabel(row.created_at)));list.append(line)})
    }catch(e){list.replaceChildren(el('div','loading-row','Activity could not be loaded. '+e.message))}
  }
  async function refreshAll(){
    $('catalog-state').hidden=false;$('catalog-state').textContent='Refreshing services...';
    const rs=await Promise.allSettled([loadServices(),loadAudit()]);$('catalog-state').hidden=true;
    const failed=rs.find(x=>x.status==='rejected');if(failed)notice(failed.reason.message||'Some content could not be refreshed.','error');
  }
  function openModal(id){$(id).hidden=false;document.body.style.overflow='hidden'}
  function closeModal(id){
    $(id).hidden=true;if(!document.querySelector('.modal-backdrop:not([hidden])'))document.body.style.overflow='';
    if(id==='editor-modal')resetEditor();if(id==='replace-modal')resetReplacement();
  }
  function resetEditor(){state.service=null;state.images=[];$('service-form').reset();$('form-error').hidden=true;$('image-manager').hidden=true;$('publication-field').hidden=false;$('field-publication').value='draft';$('image-grid').replaceChildren();$('image-empty').hidden=false;$('image-empty').textContent='No images are attached yet. Select images to upload them with the new service.';$('upload-progress').hidden=true;$('preview-publish').hidden=true;$('description-count').textContent='0';clearImageUrls()}
  function slugify(v){return String(v||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80)}
  function saveButtonLabel(s){return s?(s.status==='draft'?'Save draft':'Save changes'):($('field-publication').value==='publish'?'Create and publish':'Create draft')}
  function openEditor(s){
    state.service=s?Object.assign({},s):null;$('service-form').reset();$('form-error').hidden=true;
    $('editor-title').textContent=s?'Edit event service':'Add event service';$('field-name').value=s?s.name:'';
    $('field-slug').value=s?s.slug:'';$('field-slug').dataset.touched=s?'true':'false';
    $('field-order').value=s?s.sort_order:String(Math.max(0,...state.services.map(x=>Number(x.sort_order)||0))+1);
    $('field-description').value=s?s.description||'':'';$('description-count').textContent=$('field-description').value.length;
    $('field-publication').value='draft';$('publication-field').hidden=!!s;
    $('save-service').textContent=saveButtonLabel(s);$('image-manager').hidden=false;$('preview-publish').hidden=!s||s.status!=='draft';
    if(s)loadImages(s.id).catch(e=>imageError(e.message));else{state.images=[];renderPendingUploads()}
    openModal('editor-modal');
  }
  function fieldError(field,message){field.setAttribute('aria-invalid','true');field.focus();$('form-error').textContent=message;$('form-error').hidden=false}
  function setBusy(node,label){const old=node.textContent;node.disabled=true;node.textContent=label;return()=>{node.disabled=false;node.textContent=old}}
  async function saveService(event){
    event.preventDefault();const name=$('field-name').value.trim(),slug=$('field-slug').value.trim(),order=Number($('field-order').value);
    if(!name||name.length>120)return fieldError($('field-name'),'Enter a service name from 1 to 120 characters.');
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>80)return fieldError($('field-slug'),'Use lowercase letters, numbers and single hyphens for the URL slug.');
    if(!Number.isInteger(order)||order<0)return fieldError($('field-order'),'Display order must be a non-negative whole number.');
    const payload={name,slug,description:$('field-description').value.trim(),sort_order:order},existing=state.service;
    const selectedFiles=existing?[]:Array.from($('image-upload').files||[]),publishAfterSave=!existing&&$('field-publication').value==='publish';
    if(selectedFiles.length>5){$('form-error').textContent='Upload no more than five images with one service.';$('form-error').hidden=false;return}
    const uploadIssue=selectedFiles.map(validateFile).find(Boolean);if(uploadIssue){$('form-error').textContent=uploadIssue;$('form-error').hidden=false;return}
    if(selectedFiles.reduce((sum,file)=>sum+file.size,0)>55*1024*1024){$('form-error').textContent='The selected images exceed 55 MB in total.';$('form-error').hidden=false;return}
    const done=setBusy($('save-service'),existing?'Saving...':'Creating...');
    let draftCreated=false,imagesUploaded=false;$('form-error').hidden=true;
    try{
      const r=await api(existing?'/api/admin/services/'+encodeURIComponent(existing.id):'/api/admin/services',{method:existing?'PATCH':'POST',body:JSON.stringify(payload)});
      const saved=r.service;
      if(!existing)draftCreated=true;
      if(selectedFiles.length){await uploadServiceFiles(saved.id,selectedFiles);imagesUploaded=true;$('image-upload').value=''}
      if(publishAfterSave)await api('/api/admin/services/'+encodeURIComponent(saved.id)+'?action=publish',{method:'POST'});
      closeModal('editor-modal');await refreshAll();
      notice(existing?'Service changes saved.':publishAfterSave?'Service created, images uploaded, and published.':'Draft created. You can add images or publish it later.','success');
    }catch(e){
      if(draftCreated){
        closeModal('editor-modal');await refreshAll();
        const recovery=selectedFiles.length&&!imagesUploaded?'The draft was saved, but image upload failed. Edit the draft and retry the upload.':publishAfterSave?'The draft and selected images were saved, but publishing failed. Edit the draft and try publishing again.':'The draft was saved, but a later step failed.';
        notice(recovery+' '+e.message,'error');
      }else{$('form-error').textContent=e.message;$('form-error').hidden=false}
    }finally{done();if(state.service)$('save-service').textContent=saveButtonLabel(state.service)}
  }

  async function deleteService(s){
    if(!state.admin||state.admin.role!=='owner')return notice('Only an owner can delete services.','error');
    if(!confirm('Move “'+s.name+'” to Deleted? It can be restored during the recovery period.'))return;
    try{await api('/api/admin/services/'+encodeURIComponent(s.id),{method:'DELETE'});await refreshAll();notice('Service moved to Deleted. It can be restored for 30 days.','success')}
    catch(e){notice(e.message,'error')}
  }
  async function restoreService(s){
    try{await api('/api/admin/services/'+encodeURIComponent(s.id)+'?action=restore',{method:'POST'});await refreshAll();notice('Service restored.','success')}
    catch(e){notice(e.message,'error')}
  }
  async function changePublication(s,action){
    if(action==='publish')return openPreview(s);
    if(!confirm('Unpublish “'+s.name+'”? Customers will no longer see it.'))return;
    try{await api('/api/admin/services/'+encodeURIComponent(s.id)+'?action='+action,{method:'POST'});await refreshAll();notice('Service unpublished.','success')}
    catch(e){notice(e.message,'error')}
  }
  function openPreview(s){
    state.preview=s;$('preview-name').textContent=s.name||'';$('preview-description').textContent=s.description||'No description has been added yet.';
    $('preview-slug').textContent='/'+(s.slug||'');$('confirm-publish').hidden=s.status!=='draft';
    const active=(s.images||[]).filter(i=>i.status==='active').sort((a,b)=>a.sort_order-b.sort_order).slice(0,3);
    $('preview-fallback-note').textContent=active.length?'This preview uses the uploaded service gallery.':(s.fallback_image_path?'This preview uses the current static fallback image.':'Add an image to show a visual preview.');
    const gallery=$('preview-gallery');gallery.replaceChildren();
    if(active.length)active.forEach(i=>appendCmsImage(gallery,i));
    else if(imageSource(s)){const img=el('img');img.src=imageSource(s);img.alt=s.name||'Service image';gallery.append(img)}
    openModal('preview-modal');
  }
  async function publishFromPreview(){
    const s=state.preview;if(!s)return;const finish=setBusy($('confirm-publish'),'Publishing...');
    try{await api('/api/admin/services/'+encodeURIComponent(s.id)+'?action=publish',{method:'POST'});closeModal('preview-modal');closeModal('editor-modal');await refreshAll();notice('Service published and visible on the public site.','success')}
    catch(e){notice(e.message,'error')}finally{finish()}
  }
  function clearImageUrls(){state.imageUrls.forEach(url=>URL.revokeObjectURL(url));state.imageUrls.clear()}
  function renderPendingUploads(){
    clearImageUrls();const files=Array.from($('image-upload').files||[]),grid=$('image-grid');grid.replaceChildren();
    $('image-empty').hidden=files.length>0;$('image-empty').textContent='No images are attached yet. Select images to upload them with the new service.';
    files.forEach((file,index)=>{
      const tile=el('article','image-tile'),preview=el('div','image-tile-preview'),img=el('img');img.alt=file.name;const url=URL.createObjectURL(file);state.imageUrls.set('pending-'+index,url);img.src=url;preview.append(img);
      const body=el('div','image-tile-body');body.append(el('div','pending-image-name',file.name),el('div','source-kind-label','Selected for upload'));tile.append(preview,body);grid.append(tile);
    });
  }
  async function protectedImageUrl(id){
    if(state.imageUrls.has(id))return state.imageUrls.get(id);
    const r=await fetch('/api/admin/images/'+encodeURIComponent(id)+'/preview',{credentials:'same-origin',headers:headers()});
    if(r.status===401)showAuth('Your admin session is unavailable or has expired.');
    if(!r.ok)throw new Error('Image preview is unavailable.');
    const url=URL.createObjectURL(await r.blob());state.imageUrls.set(id,url);return url;
  }
  function appendCmsImage(parent,image){const img=el('img');img.alt=image.alt_text||'Service image';parent.append(img);if(image.source_kind==='r2')protectedImageUrl(image.id).then(url=>{if(img.isConnected)img.src=url}).catch(()=>{img.hidden=true});else img.src=image.url||''}
  async function loadImages(serviceId){
    clearImageUrls();const r=await api('/api/admin/services/'+encodeURIComponent(serviceId)+'/images');
    if(!state.service||state.service.id!==serviceId)return;state.images=Array.isArray(r.images)?r.images:[];renderImages();
  }
  function imageError(message){$('image-empty').textContent=message||'Images could not be loaded.';$('image-empty').hidden=false}
  function activeImages(){return state.images.filter(i=>i.status==='active').slice().sort((a,b)=>a.sort_order-b.sort_order)}
  function renderImages(){
    const grid=$('image-grid');grid.replaceChildren();const sorted=state.images.slice().sort((a,b)=>a.status===b.status?a.sort_order-b.sort_order:(a.status==='active'?-1:1));
    $('image-empty').hidden=sorted.some(i=>i.status==='active');sorted.forEach(i=>grid.append(imageTile(i)));
  }
  function imageTile(image){
    const tile=el('article','image-tile'),preview=el('div','image-tile-preview'),img=el('img');img.alt=image.alt_text||'Service gallery image';preview.append(img);
    if(image.is_primary)preview.append(el('span','primary-tag','Primary image'));if(image.status==='deleted')preview.append(el('span','primary-tag deleted-image-tag','Deleted'));
    if(image.source_kind==='r2')protectedImageUrl(image.id).then(url=>{if(img.isConnected)img.src=url}).catch(()=>{img.hidden=true});else img.src=image.url||'';tile.append(preview);
    const body=el('div','image-tile-body'),label=el('label','','Alt text'),input=el('input');input.type='text';input.maxLength=300;input.value=image.alt_text||'';input.setAttribute('aria-label','Alt text for image');label.append(input);body.append(label,el('div','source-kind-label',image.source_kind==='r2'?'Uploaded to local R2':image.source_kind==='external'?'Existing external image reference':'Repository image reference'));
    const actions=el('div','image-tile-actions');
    if(image.status==='active'){
      actions.append(btn('Save alt text','mini-button',()=>updateImage(image,{alt_text:input.value.trim()})));
      actions.append(btn(image.is_primary?'Primary':'Make primary','mini-button',()=>setPrimary(image.id),!!image.is_primary));
      const rows=activeImages(),idx=rows.findIndex(x=>x.id===image.id);
      actions.append(btn('Move up','mini-button',()=>moveImage(image.id,-1),idx<=0),btn('Move down','mini-button',()=>moveImage(image.id,1),idx<0||idx>=rows.length-1));
      actions.append(btn('Replace','mini-button',()=>chooseReplacement(image)),btn('Delete','mini-button mini-button-danger',()=>deleteImage(image)));
    }else if(image.status==='deleted'){actions.append(btn('Restore','mini-button',()=>restoreImage(image)));if(image.source_kind==='r2'&&state.admin&&state.admin.role==='owner')actions.append(btn('Permanently delete','mini-button mini-button-danger',()=>permanentlyDeleteImage(image)));}
    body.append(actions);tile.append(body);return tile;
  }
  async function updateImage(image,changes){
    try{await api('/api/admin/images/'+encodeURIComponent(image.id),{method:'PATCH',body:JSON.stringify(changes)});await loadImages(state.service.id);closeModal('editor-modal');notice('Image details saved.','success')}
    catch(e){notice(e.message,'error')}
  }
  async function setPrimary(id){
    const order=activeImages().map((i,index)=>({id:i.id,sort_order:index}));
    try{await api('/api/admin/services/'+encodeURIComponent(state.service.id)+'/images',{method:'PATCH',body:JSON.stringify({order,primary_image_id:id})});await loadImages(state.service.id);await loadServices();closeModal('editor-modal');notice('Primary image updated.','success')}
    catch(e){notice(e.message,'error')}
  }
  async function moveImage(id,delta){
    const rows=activeImages(),idx=rows.findIndex(i=>i.id===id),next=idx+delta;if(idx<0||next<0||next>=rows.length)return;
    [rows[idx],rows[next]]=[rows[next],rows[idx]];const order=rows.map((i,index)=>({id:i.id,sort_order:index})),primary=rows.find(i=>!!i.is_primary);
    try{await api('/api/admin/services/'+encodeURIComponent(state.service.id)+'/images',{method:'PATCH',body:JSON.stringify({order,primary_image_id:primary?primary.id:null})});await loadImages(state.service.id);await loadServices();closeModal('editor-modal');notice('Image order updated.','success')}
    catch(e){notice(e.message,'error')}
  }
  async function deleteImage(i){
    if(!confirm('Move this image to Deleted? You can restore it for 30 days.'))return;
    try{await api('/api/admin/images/'+encodeURIComponent(i.id),{method:'DELETE'});await loadImages(state.service.id);await loadServices();closeModal('editor-modal');notice('Image moved to Deleted.','success')}
    catch(e){notice(e.message,'error')}
  }
  async function permanentlyDeleteImage(i){if(!confirm('PERMANENTLY delete this uploaded image from local R2? This cannot be undone.'))return;try{await api('/api/admin/images/'+encodeURIComponent(i.id)+'?permanent=1',{method:'DELETE'});await loadImages(state.service.id);await loadServices();closeModal('editor-modal');notice('Uploaded image permanently deleted.','success')}catch(e){notice(e.message,'error')}}
  async function restoreImage(i){
    try{await api('/api/admin/images/'+encodeURIComponent(i.id)+'?action=restore',{method:'POST'});await loadImages(state.service.id);await loadServices();closeModal('editor-modal');notice('Image restored.','success')}
    catch(e){notice(e.message,'error')}
  }
  function validateFile(file){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))return 'Choose a JPEG, PNG, or WebP image.';
    if(file.size<1||file.size>10*1024*1024)return 'Each image must be between 1 byte and 10 MB.';return '';
  }
  async function uploadServiceFiles(serviceId,files){
    const form=new FormData();files.forEach(file=>form.append('files',file,file.name));
    return api('/api/admin/services/'+encodeURIComponent(serviceId)+'/images',{method:'POST',body:form});
  }
  function chooseReplacement(i){
    const picker=document.createElement('input');picker.type='file';picker.accept='image/jpeg,image/png,image/webp';
    picker.addEventListener('change',()=>{
      const file=picker.files&&picker.files[0];if(!file)return;const issue=validateFile(file);if(issue)return notice(issue,'error');
      $('replace-current-image').src=state.imageUrls.get(i.id)||(i.source_kind!=='r2'?i.url:'')||'';if(state.replacement&&state.replacement.url)URL.revokeObjectURL(state.replacement.url);
      const url=URL.createObjectURL(file);state.replacement={image:i,file,url};$('replace-new-image').src=url;$('replace-error').hidden=true;$('confirm-replacement').disabled=false;openModal('replace-modal');
    },{once:true});picker.click();
  }
  function resetReplacement(){
    if(state.replacement&&state.replacement.url)URL.revokeObjectURL(state.replacement.url);state.replacement=null;
    $('replace-current-image').removeAttribute('src');$('replace-new-image').removeAttribute('src');$('confirm-replacement').disabled=true;$('replace-error').hidden=true;
  }
  async function confirmReplacement(){
    if(!state.replacement)return;const r=state.replacement,form=new FormData();form.append('file',r.file,r.file.name);
    const finish=setBusy($('confirm-replacement'),'Replacing...');
    try{await api('/api/admin/images/'+encodeURIComponent(r.image.id),{method:'PUT',body:form});closeModal('replace-modal');await loadImages(state.service.id);await loadServices();closeModal('editor-modal');notice('Image replaced. The previous version is retained for recovery.','success')}
    catch(e){$('replace-error').textContent=e.message;$('replace-error').hidden=false}finally{finish()}
  }
  async function uploadImages(){
    const picker=$('image-upload'),files=Array.from(picker.files||[]);if(!files.length)return;
    if(files.length>5){notice('Upload no more than five images per request.','error');picker.value='';return}
    const issue=files.map(validateFile).find(Boolean);if(issue){notice(issue,'error');picker.value='';return}
    if(files.reduce((sum,f)=>sum+f.size,0)>55*1024*1024){notice('The upload batch exceeds 55 MB.','error');picker.value='';return}
    $('upload-progress').hidden=false;$('upload-progress-label').textContent='Uploading '+files.length+' image'+(files.length===1?'...':'s...');$('upload-progress-value').textContent='15%';$('upload-progress-bar').value=15;picker.disabled=true;
    try{const r=await uploadServiceFiles(state.service.id,files);$('upload-progress-bar').value=100;$('upload-progress-value').textContent='100%';picker.value='';await loadImages(state.service.id);await loadServices();closeModal('editor-modal');const n=(r.images||[]).length;notice(n+' image'+(n===1?'':'s')+' uploaded.','success')}
    catch(e){$('upload-progress-label').textContent='Upload failed';notice(e.message,'error')}
    finally{picker.disabled=false;setTimeout(()=>$('upload-progress').hidden=true,1200)}
  }

  async function initialize(){
    $('local-signout').hidden=!localHost||!localEmail();
    try{
      const r=await api('/api/admin/me');state.admin=r.admin;$('admin-role').textContent=state.admin.role;$('admin-email').textContent=state.admin.email;
      $('local-signout').hidden=!localHost||!localEmail();$('auth-screen').hidden=true;await refreshAll();
    }catch(e){
      showAuth(e.message,e.message.toLowerCase().includes('not authorized')?'Identity not authorized':'Sign-in required');
    }
  }
  $('local-auth-form').addEventListener('submit',async event=>{
    event.preventDefault();const email=$('local-admin-email').value.trim().toLowerCase();if(!email)return;
    try{sessionStorage.setItem(localKey,email)}catch{return showAuth('This browser could not store the temporary local identity.')}
    $('auth-message').textContent='Checking the local admin allowlist...';await initialize();
  });
  $('login-again').addEventListener('click',()=>location.reload());
  $('local-signout').addEventListener('click',()=>{try{sessionStorage.removeItem(localKey)}catch{}state.admin=null;showAuth('Enter a temporary local admin identity to continue.')});
  $('refresh-button').addEventListener('click',refreshAll);$('activity-refresh').addEventListener('click',loadAudit);
  $('add-service').addEventListener('click',()=>openEditor(null));$('catalog-add-service').addEventListener('click',()=>openEditor(null));
  $('service-form').addEventListener('submit',saveService);$('preview-publish').addEventListener('click',()=>{if(state.service)openPreview(state.service)});$('confirm-publish').addEventListener('click',publishFromPreview);
  $('confirm-replacement').addEventListener('click',confirmReplacement);$('image-upload').addEventListener('change',()=>state.service?uploadImages():renderPendingUploads());
  $('field-publication').addEventListener('change',()=>{$('save-service').textContent=saveButtonLabel(state.service)});
  $('field-name').addEventListener('input',()=>{if($('field-slug').dataset.touched!=='true')$('field-slug').value=slugify($('field-name').value)});
  $('field-slug').addEventListener('input',()=>$('field-slug').dataset.touched='true');
  $('field-description').addEventListener('input',()=>$('description-count').textContent=$('field-description').value.length);
  document.querySelectorAll('[data-filter]').forEach(node=>node.addEventListener('click',()=>{
    state.filter=node.dataset.filter;document.querySelectorAll('[data-filter]').forEach(item=>item.classList.toggle('filter-active',item===node));renderServices();
  }));
  $('service-search').addEventListener('input',event=>{state.query=event.target.value;renderServices()});
  document.querySelectorAll('[data-close]').forEach(node=>node.addEventListener('click',()=>closeModal(node.dataset.close)));
  document.querySelectorAll('.modal-backdrop').forEach(node=>node.addEventListener('click',event=>{if(event.target===node)closeModal(node.id)}));
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){const modal=Array.from(document.querySelectorAll('.modal-backdrop')).find(n=>!n.hidden);if(modal)closeModal(modal.id)}});
  document.querySelectorAll('.nav-item').forEach(node=>node.addEventListener('click',()=>document.querySelectorAll('.nav-item').forEach(item=>item.classList.toggle('nav-item-active',item===node))));
  initialize();
})();
