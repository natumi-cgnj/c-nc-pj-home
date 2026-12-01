/* The single home entrance for the shared Fund / Diet presentation skin. */
(function(global){
  'use strict';
  const skin=global.WorldSkin, dialog=document.getElementById('homeSkinDialog');
  if(!skin||!dialog)return;
  const options=document.getElementById('homeSkinOptions'), notice=document.getElementById('homeSkinNotice');
  const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const t=value=>global.AppLanguage?.ui(value)||value;
  let editing=null, ready=typeof global.CloudSync?.whenReady!=='function', previousFocus=null;
  function message(value=''){notice.textContent=t(value);}
  function render(){
    const selected=skin.activeId();
    options.innerHTML=skin.list().map(world=>{
      const active=world.id===selected;
      if(editing===world.id)return '<form class="home-skin-edit-form" data-skin-edit-form="'+world.id+'">'+
        '<input type="text" name="title" maxlength="30" required aria-label="'+h(t('世界题目'))+'" value="'+h(world.title)+'">'+
        '<button type="button" class="home-skin-edit" data-skin-cancel>Cancel</button><button type="submit" class="home-skin-edit">Save</button></form>';
      return '<div class="home-skin-row'+(active?' is-active':'')+'">'+
        '<button type="button" class="home-skin-option" role="radio" aria-checked="'+active+'" data-skin-select="'+world.id+'"'+(!ready?' disabled':'')+'>'+
        '<span class="world-option-dot" aria-hidden="true"></span><span class="home-skin-name">'+h(world.title)+'</span></button>'+
        '<button type="button" class="home-skin-edit" data-skin-edit="'+world.id+'" aria-label="Edit '+h(world.title)+'"'+(!ready?' disabled':'')+'>Edit</button></div>';
    }).join('');
    message(ready?'':'同步中…');
  }
  function close(){
    editing=null;
    if(typeof dialog.close==='function'){if(dialog.open)dialog.close();}
    else dialog.removeAttribute('open');
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    previousFocus=null;
  }
  function open(){
    if(dialog.open)return;
    if(global.activeCatKey&&typeof global.closeCategoryPopup==='function')global.closeCategoryPopup();
    if(document.getElementById('homeToolsDialog')?.open)global.closeHomeTools?.();
    previousFocus=document.activeElement;editing=null;render();
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  }
  dialog.addEventListener('click',event=>{
    if(event.target===dialog){
      const rect=dialog.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
      return;
    }
    const choice=event.target.closest('[data-skin-select]'), edit=event.target.closest('[data-skin-edit]');
    if(choice&&ready){
      try{const id=skin.select(choice.dataset.skinSelect);close();global.showTip?.(skin.title(id));}
      catch(_){message('这次没有保存成功，请重试');}
    }else if(edit&&ready){
      editing=edit.dataset.skinEdit;render();
      const input=options.querySelector('input[name=title]');input?.focus();input?.select();
    }else if(event.target.closest('[data-skin-cancel]')){editing=null;render();}
  });
  dialog.addEventListener('submit',event=>{
    const form=event.target.closest('[data-skin-edit-form]');if(!form)return;
    event.preventDefault();if(!ready)return;
    const value=form.elements.namedItem('title').value;
    try{skin.rename(form.dataset.skinEditForm,value);editing=null;render();}
    catch(_){message('这次没有保存成功，请重试');}
  });
  dialog.addEventListener('close',()=>{editing=null;});
  const refresh=()=>{skin.applyDocument();if(dialog.open&&!editing)render();};
  const release=()=>{ready=true;refresh();};
  global.addEventListener('storage',event=>{if(skin.isRelevantKey(event.key))refresh();});
  global.addEventListener('omniverse:skinchange',refresh);
  global.addEventListener('liminal-cloud-ready',release);
  if(!ready)Promise.resolve().then(()=>global.CloudSync.whenReady()).then(release,release);
  global.openHomeSkin=open;global.closeHomeSkin=close;
  skin.applyDocument();
})(window);
