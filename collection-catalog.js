/* Photo-first collection lanes and their lightweight record editor. */
(function(global){
  'use strict';
  const C=global.CollectionCatalogModel,I=global.TechoInventoryModel,E=global.StationeryEventsModel;
  if(!C||!I?.COLLECTION||!E)return;
  const $=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const sig=value=>JSON.stringify(value??null);
  const lang=()=>global.AppLanguage?.uiLanguage||'zh';
  const l=(zh,ja,en)=>lang()==='ja'?ja:lang()==='en'?en:zh;
  const labels={
    food:()=>l('餐品','フード','Food'),merch:()=>l('特典','特典','Bonus'),shopping:()=>l('商品','グッズ','Goods'),content:()=>l('体验','体験','Experience'),
    keeping:()=>l('持有','保有','Keeping'),gifted:()=>l('已赠出','譲渡済み','Gifted'),sold:()=>l('已出售','売却済み','Sold'),removed:()=>l('已移除','手放した','Removed'),discarded:()=>l('已丢弃','処分済み','Discarded'),
    pending:()=>l('待整理','未整理','Pending'),processed:()=>l('已整理','整理済み','Sorted'),
    save:()=>l('保存','保存','Save'),cancel:()=>l('取消','キャンセル','Cancel'),remove:()=>l('删除','削除','Delete'),name:()=>l('名称（选填）','名前（任意）','Name (optional)'),note:()=>l('备注','メモ','Note'),
    date:()=>l('日期','日付','Date'),price:()=>l('价格','価格','Price'),status:()=>l('持有状态','保有状況','Ownership'),processing:()=>l('整理状态','整理状況','Sorting'),
    image:()=>l('选择图片','画像を選ぶ','Choose image'),removeImage:()=>l('移除图片','画像を削除','Remove image'),
    groupName:()=>l('分组名称','グループ名','Group name'),type:()=>l('类型','種類','Type'),syncing:()=>l('同步中…','同期中…','Syncing…'),
    stale:()=>l('记录已更新，请重新打开','記録が更新されました。開き直してください','Record changed. Reopen it.'),
    emptySlot:()=>l('请选择图片或填写名称','写真または名前を入力してください','Choose a photo or enter a name'),
    invalidDate:()=>l('请选择有效日期','有効な日付を選択してください','Choose a valid date'),
    saved:()=>l('已保存','保存しました','Saved'),uploading:()=>l('上传中…','アップロード中…','Uploading…'),
    uploadFailed:()=>l('图片上传失败','画像のアップロードに失敗しました','Image upload failed'),
    confirm:()=>l('删除这条图鉴记录？实体库存会保留。','この記録を削除しますか？現物は残ります。','Delete this catalog record? Physical items will be kept.'),
    confirmDispose:()=>l('将这份实体物品移出当前持有？入手历史会保留。','現物を保有記録から外しますか？入手履歴は残ります。','Remove this physical copy from inventory? Acquisition history will remain.'),
    saveError:()=>l('未能保存，请重试','保存できませんでした','Could not save. Try again.'),
    checked:()=>l('已打卡','記録済み','Checked in')
  };
  const t=key=>labels[key]?.()||key;
  const h=key=>esc(t(key));
  const dateText=v=>esc(String(v||'').replace(/-/g,'.'));
  const today=()=>{
    const d=new Date();if(d.getHours()<4)d.setDate(d.getDate()-1);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  const refKey=(ownerType,ownerId,laneId='')=>JSON.stringify([ownerType,ownerId,laneId]);
  const attrs=ref=>' data-ca-owner="'+esc(ref.ownerType)+'" data-ca-id="'+esc(ref.ownerId)+'"'+(ref.laneId?' data-ca-lane="'+esc(ref.laneId)+'"':'')+(ref.slotId?' data-ca-slot="'+esc(ref.slotId)+'"':'')+(ref.recordId?' data-ca-record="'+esc(ref.recordId)+'"':'');
  const button=(action,label,ref,classes='se-btn',extra='')=>'<button class="'+classes+'" type="button" data-ca-action="'+action+'"'+attrs(ref)+extra+'>'+label+'</button>';
  const closed=new Set(),scrolls=new Map();
  let dialog=null,draft=null,ready=false;

  function tile(ref,group,slot,index,inventory){
    const info=C.slotState(slot,inventory,I),url=C.imageURL(slot.image),name=slot.name||group.name+' · '+(index+1);
    return '<button type="button" class="ca-tile'+(info.recorded?' is-recorded':'')+(info.completed?' is-complete':'')+'" data-ca-action="open-slot"'+attrs({...ref,slotId:slot.id})+' aria-label="'+esc(name)+'" title="'+esc(name)+'">'+
      (url?'<img loading="lazy" draggable="false" alt="" src="'+esc(url)+'">':'<span class="ca-tile-fallback">'+esc(name)+'</span>')+
      (info.count>1?'<span class="ca-badge count">×'+info.count+'</span>':'')+(info.completed?'<span class="ca-badge check">✓</span>':'')+
      (info.dot?'<span class="ca-status '+info.dot+'" aria-hidden="true"></span>':'')+'</button>';
  }
  function render(ownerType,ownerId,groups,inventory){
    const ref={ownerType,ownerId},key=refKey(ownerType,ownerId),open=!closed.has(key);
    const lanes=(groups||[]).map(group=>{
      const laneRef={...ref,laneId:group.id},laneKey=refKey(ownerType,ownerId,group.id),laneOpen=!closed.has(laneKey);
      return '<article class="ca-lane-group"><div class="ca-lane-head">'+
        button('fold-lane',esc(group.name||t(group.type)),laneRef,'ca-lane-title',' aria-expanded="'+laneOpen+'"')+
        '<div class="ca-lane-actions">'+button('edit-lane','Edit',laneRef,'se-mini')+button('add-slot','+',laneRef,'se-btn se-section-add',' aria-label="Add image"')+'</div></div>'+
        '<div class="ca-lane" data-ca-scroll="'+esc(laneKey)+'"'+(laneOpen?'':' hidden')+'>'+group.slots.map((slot,index)=>tile(laneRef,group,slot,index,inventory)).join('')+'</div></article>';
    }).join('');
    return '<section class="se-section ca-catalog"><div class="se-section-head"><h3 class="se-section-title">'+button('fold-catalog','CATALOG',ref,'se-fold-toggle',' aria-expanded="'+open+'"')+'</h3>'+button('add-lane','+',ref,'se-btn se-section-add',' aria-label="Add catalog group"')+'</div><div class="ca-catalog-body"'+(open?'':' hidden')+'>'+lanes+'</div></section>';
  }
  function restoreScroll(){
    if(typeof document==='undefined')return;
    for(const lane of document.querySelectorAll('.ca-lane[data-ca-scroll]'))if(scrolls.has(lane.dataset.caScroll))lane.scrollLeft=scrolls.get(lane.dataset.caScroll);
  }
  function context(ref){
    const inventory=I.read(global.localStorage),events=E.read(global.localStorage);
    const owner=ref.ownerType==='event'?E.eventById(events,ref.ownerId):I.groupById(inventory,ref.ownerId);
    if(!owner)throw new Error('stale');
    const groups=owner.catalogGroups||[],group=ref.laneId?C.groupById(groups,ref.laneId):null;
    if(ref.laneId&&!group)throw new Error('stale');
    const slot=ref.slotId?C.slotById(group,ref.slotId):null;
    if(ref.slotId&&!slot)throw new Error('stale');
    const record=ref.recordId?(C.physical(slot.type)?slot.copies:slot.checkins).find(r=>r.id===ref.recordId):null;
    if(ref.recordId&&!record)throw new Error('stale');
    const category=ref.ownerType==='event'?E.categoryById(events,owner.categoryId)?.name:I.pageById(inventory,'system',owner.pageId)?.name;
    return {inventory,events,owner,groups,group,slot,record,ownerType:ref.ownerType,category};
  }
  function refresh(){
    global.StationeryEventsPage?.refresh();global.TechoInventoryPage?.refresh();restoreScroll();
  }
  function commit(ref,change){
    if(!ready)throw new Error('syncing');
    const data=context(ref),beforeI=sig(data.inventory),beforeE=sig(data.events);
    change(data);
    const nextI=I.normalize(data.inventory),nextE=E.normalize(data.events),changes=[];
    if(sig(nextI)!==beforeI)changes.push([I.KEY,nextI]);
    if(sig(nextE)!==beforeE)changes.push([E.KEY,nextE]);
    C.writeAtomically(global.localStorage,changes);
    refresh();
  }
  function message(value){
    if($('caMessage'))$('caMessage').textContent=value||'';
    else if(value&&typeof global.toast==='function')global.toast(value);
  }
  function fail(error){
    const known=['stale','syncing','invalidDate','emptySlot'];
    message(t(known.includes(error?.message)?error.message:'saveError'));
    if(!known.includes(error?.message))console.warn('Catalog edit failed',error);
  }
  function show(title,body,current,actions=''){
    draft=current;
    dialog.innerHTML='<form class="se-form" id="caForm" autocomplete="off"><div class="se-dialog-header"><h2>'+esc(title)+'</h2><button class="se-close" type="button" data-ca-action="close" data-close aria-label="'+h('cancel')+'">×</button></div>'+body+'<p class="se-msg" id="caMessage" role="alert"></p>'+actions+'</form>';
    if(!dialog.open)dialog.showModal();
  }
  function formActions(remove=false){
    return '<div class="se-form-actions">'+(remove?'<button class="se-btn danger" type="button" data-ca-action="delete">'+h('remove')+'</button>':'')+'<button class="se-btn" type="button" data-ca-action="close" data-close>'+h('cancel')+'</button><button class="se-btn primary" type="submit">'+h('save')+'</button></div>';
  }
  const field=(id,label,value='',type='text',required=false)=>'<label for="'+id+'" class="se-label">'+h(label)+'</label><input id="'+id+'" type="'+type+'" value="'+esc(value)+'"'+(required?' required':'')+'>';
  const notes=(id,value='')=>'<label class="se-label" for="'+id+'">'+h('note')+'</label><textarea id="'+id+'" rows="2">'+esc(value)+'</textarea>';
  const tagField=(id,label)=>'<div class="se-label">'+h(label)+'</div><input id="'+id+'" type="hidden"><div id="'+id+'Tags" class="techo-tags" role="group"></div>';
  function tagChoices(id,values,selected){global.TechoTags.render(id,values.map(value=>({value,label:t(value)})),selected);}
  function photo(image){
    const url=C.imageURL(image);
    return '<img class="ca-slot-photo" id="caPreview" alt=""'+(url?' src="'+esc(url)+'"':' hidden')+'><div class="ca-dialog-photo-actions"><button class="se-btn" type="button" data-ca-action="choose-image">'+h('image')+'</button><button class="se-btn" type="button" data-ca-action="remove-image" id="caRemoveImage"'+(url?'':' hidden')+'>'+h('removeImage')+'</button><input id="caFile" type="file" accept="image/*" hidden></div>';
  }
  function photoControls(){
    const url=C.imageURL(draft?.image),img=$('caPreview');
    if(url)img.setAttribute('src',url);else img.removeAttribute('src');
    img.hidden=!url;$('caRemoveImage').hidden=!url;
  }
  function openGroup(ref){
    const data=context(ref),group=data.group;
    show(group?'Edit Group':'+ Group',field('caGroupName','groupName',group?.name||'', 'text',true)+tagField('caType','type'),
      {mode:'group',ref,original:sig(group),newId:I.makeId('catalog_group')},formActions(!!group));
    tagChoices('caType',C.TYPES,group?.type||'food');
  }
  function openSlotEditor(ref){
    const data=context(ref),slot=data.slot;
    show(slot?'Edit Image':'+ Image',photo(slot?.image||'')+field('caName','name',slot?.name||'')+notes('caNote',slot?.note||''),
      {mode:'slot',ref,original:sig(slot),image:slot?.image||'',newId:I.makeId('catalog_slot'),uploading:false},formActions(!!slot));
  }
  function recordRow(ref,record,slot,inventory){
    const copy=C.physical(slot.type)?C.copyView(record,inventory,I):record,url=C.imageURL(record.image);
    const status=C.physical(slot.type)?[t(copy.status),t(copy.processStatus),record.price].filter(Boolean).join(' · '):'';
    return '<button type="button" class="ca-record-row" data-ca-action="edit-record"'+attrs({...ref,recordId:record.id})+'><span class="ca-record-body"><span class="ca-record-date">'+dateText(record.date)+'</span>'+
      (record.note?'<span class="ca-record-note">'+esc(record.note)+'</span>':'')+(status?'<span class="ca-record-status">'+esc(status)+'</span>':'')+'</span>'+
      (url?'<img loading="lazy" alt="" src="'+esc(url)+'">':'')+'</button>';
  }
  function openSlot(ref){
    const data=context(ref),slot=data.slot,group=data.group,url=C.imageURL(slot.image),title=slot.name||group.name;
    const records=C.physical(slot.type)?slot.copies:slot.checkins;
    const legacy=slot.legacyMark?'<div class="ca-record-row"><span class="ca-record-body"><span class="ca-record-date">'+(dateText(slot.last.date)||h('checked'))+'</span>'+(slot.last.note?'<span class="ca-record-note">'+esc(slot.last.note)+'</span>':'')+'</span>'+(C.imageURL(slot.last.image)?'<img alt="" src="'+esc(C.imageURL(slot.last.image))+'">':'')+button('clear-mark','×',ref,'se-mini',' aria-label="Clear check-in"')+'</div>':'';
    show(title||'CATALOG',(url?'<img class="ca-slot-photo" alt="" src="'+esc(url)+'">':'')+(slot.note?'<p class="ca-slot-note">'+esc(slot.note)+'</p>':'')+
      '<div class="ca-slot-tools">'+button('edit-slot','Edit',ref)+'</div><div class="ca-record-head"><h3>'+ (C.physical(slot.type)?'ACQUIRED':'CHECK-IN')+'</h3>'+button('add-record','+',ref)+'</div>'+
      '<div class="ca-record-list">'+legacy+records.map(record=>recordRow(ref,record,slot,data.inventory)).join('')+'</div>',
      {mode:'view',ref});
  }
  function openRecord(ref){
    const data=context(ref),record=data.record,slot=data.slot,owned=C.physical(slot.type);
    const actual=record&&owned?C.copyView(record,data.inventory,I):record;
    const status=actual?.status||'keeping',processing=actual?.processStatus||'pending';
    const linked=record?.inventoryId?I.itemById(data.inventory,record.inventoryId):null;
    const body=field('caDate','date',record?record.date:today(),'date',!record)+
      (owned?field('caPrice','price',record?.price||'')+tagField('caStatus','status')+tagField('caProcessing','processing'):'')+
      notes('caNote',record?.note||'')+photo(record?.image||'');
    show(record?'Edit Record':'+ Record',body,{mode:'record',ref,original:sig(record),linkedOriginal:sig(linked),image:record?.image||'',newId:I.makeId('catalog_record'),uploading:false},formActions(!!record));
    if(owned){tagChoices('caStatus',[...new Set(['keeping','gifted','sold','removed',status])],status);tagChoices('caProcessing',[...new Set(['pending','processed',processing])],processing);}
  }
  function save(){
    const edit=draft;if(!edit||edit.mode==='view')return;
    if(edit.uploading)return message(t('uploading'));
    const ref=edit.ref;
    if(edit.mode==='group'){
      const name=$('caGroupName').value.trim(),type=$('caType').value;
      if(!name)return $('caGroupName').focus();
      commit(ref,data=>{
        if(sig(data.group)!==edit.original)throw new Error('stale');
        if(data.group){data.group.name=name;data.group.type=type;}
        else data.owner.catalogGroups.push({id:edit.newId,name,type,slots:[]});
      });
      closed.delete(refKey(ref.ownerType,ref.ownerId));dialog.close();
    }else if(edit.mode==='slot'){
      const name=$('caName').value.trim(),note=$('caNote').value.trim();
      if(!name&&!edit.image&&!ref.slotId)throw new Error('emptySlot');
      const newRef={...ref,slotId:ref.slotId||edit.newId};
      commit(ref,data=>{
        if(sig(data.slot)!==edit.original)throw new Error('stale');
        if(data.slot)Object.assign(data.slot,{name,note,image:edit.image});
        else data.group.slots.push({id:edit.newId,type:data.group.type,name,note,image:edit.image,legacyMark:false,last:{},checkins:[],copies:[]});
      });
      openSlot(newRef);
    }else if(edit.mode==='record'){
      const data=context(ref),owned=C.physical(data.slot.type),old=data.record;
      const date=$('caDate').value||old?.date||'';
      if(!date&&!old||date&&!C.validDate(date)&&date!==old?.date)throw new Error('invalidDate');
      const status=owned?$('caStatus').value:'',processing=owned?$('caProcessing').value:'';
      const record={id:old?.id||edit.newId,date,note:$('caNote').value.trim(),image:edit.image};
      if(owned)Object.assign(record,{status,processStatus:processing,price:$('caPrice').value.trim(),soldPrice:old?.soldPrice||'',inventoryId:old?.inventoryId||null});
      const linked=old?.inventoryId?I.itemById(data.inventory,old.inventoryId):null;
      if(owned&&linked&&status!=='keeping'&&!global.confirm(t('confirmDispose')))return;
      commit(ref,current=>{
        if(sig(current.record)!==edit.original)throw new Error('stale');
        if(owned){
          const currentLinked=current.record?.inventoryId?I.itemById(current.inventory,current.record.inventoryId):null;
          if(sig(currentLinked)!==edit.linkedOriginal)throw new Error('stale');
          const next=C.applyCopy(current.inventory,I,current,current.group,current.slot,record,current.record);
          if(current.record)current.slot.copies[current.slot.copies.findIndex(r=>r.id===current.record.id)]=next;
          else current.slot.copies.push(next);
        }else if(current.record)current.slot.checkins[current.slot.checkins.findIndex(r=>r.id===current.record.id)]=record;
        else current.slot.checkins.push(record);
      });
      const slotRef={...ref};delete slotRef.recordId;openSlot(slotRef);
    }
  }
  function removeDraft(){
    const edit=draft;if(!edit?.ref||!global.confirm(t('confirm')))return;const ref=edit.ref;
    commit(ref,data=>{
      const record=edit.mode==='group'?data.group:edit.mode==='slot'?data.slot:data.record;
      if(sig(record)!==edit.original)throw new Error('stale');
      if(edit.mode==='group')data.owner.catalogGroups=data.groups.filter(group=>group.id!==ref.laneId);
      else if(edit.mode==='slot')data.group.slots=data.group.slots.filter(slot=>slot.id!==ref.slotId);
      else if(edit.mode==='record'){
        const field=C.physical(data.slot.type)?'copies':'checkins';
        data.slot[field]=data.slot[field].filter(row=>row.id!==ref.recordId);
      }
    });
    if(edit.mode==='record'){const slotRef={...ref};delete slotRef.recordId;openSlot(slotRef);}else dialog.close();
  }
  function fold(node,ref,kind){
    const key=refKey(ref.ownerType,ref.ownerId,kind==='lane'?ref.laneId:''),open=closed.has(key);
    if(open)closed.delete(key);else closed.add(key);
    const target=kind==='lane'?node.closest('.ca-lane-group')?.querySelector('.ca-lane'):node.closest('.ca-catalog')?.querySelector('.ca-catalog-body');
    if(target)target.hidden=!open;node.setAttribute('aria-expanded',String(open));
    if(open)restoreScroll();
  }
  function click(ev){
    const node=ev.target.closest?.('[data-ca-action]');if(!node)return;
    const action=node.dataset.caAction,ref={ownerType:node.dataset.caOwner,ownerId:node.dataset.caId,laneId:node.dataset.caLane,slotId:node.dataset.caSlot,recordId:node.dataset.caRecord};
    try{
      if(action==='close')return dialog.close();
      if(action==='choose-image')return $('caFile').click();
      if(action==='remove-image'){draft.image='';photoControls();return;}
      if(action==='delete')return removeDraft();
      if(action==='fold-catalog'||action==='fold-lane')return fold(node,ref,action==='fold-lane'?'lane':'catalog');
      if(!ready)throw new Error('syncing');
      if(action==='add-lane'||action==='edit-lane')openGroup(ref);
      else if(action==='add-slot'||action==='edit-slot')openSlotEditor(ref);
      else if(action==='open-slot')openSlot(ref);
      else if(action==='add-record'||action==='edit-record')openRecord(ref);
      else if(action==='clear-mark'&&global.confirm(t('confirm'))){commit(ref,data=>{data.slot.legacyMark=false;data.slot.last={};});openSlot(ref);}
    }catch(error){fail(error);}
  }
  async function upload(ev){
    if(ev.target.id!=='caFile'||!ev.target.files?.[0]||!draft)return;
    const edit=draft;edit.uploading=true;message(t('uploading'));
    try{
      const url=await global.CloudinaryAssets.uploadImage(ev.target.files[0]);
      if(draft!==edit)return;edit.image=url;photoControls();message('');
    }catch(error){
      if(draft!==edit)return;message(t('uploadFailed')+' · '+(global.CloudinaryAssets?.describeError?.(error,lang())||error?.message||''));
    }finally{edit.uploading=false;if(draft===edit)ev.target.value='';}
  }
  function mount(){
    if(dialog)return;
    dialog=document.createElement('dialog');dialog.className='se-dialog ca-dialog';dialog.id='caDialog';dialog.setAttribute('data-app-back-layer','');document.body.appendChild(dialog);
    document.addEventListener('click',click);
    dialog.addEventListener('submit',ev=>{ev.preventDefault();try{save();}catch(error){fail(error);}});
    dialog.addEventListener('change',upload);dialog.addEventListener('close',()=>{draft=null;});
    document.addEventListener('scroll',ev=>{const target=ev.target;if(target?.dataset?.caScroll)scrolls.set(target.dataset.caScroll,target.scrollLeft);},true);
  }
  global.CollectionCatalogPage=Object.freeze({render,tile,mount,setReady:value=>{ready=!!value;},restoreScroll});
})(window);
