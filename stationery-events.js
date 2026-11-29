(function(global){
  'use strict';
  const M=global.StationeryEventsModel,T=global.TechoInventoryModel;
  if(!M||!T)return;
  const L={
    home:['← Home','← Home','← Home'],title:['手账活动','手帳・文具イベント','Stationery events'],
    log:['参加过的活动','参加したイベント','Attended events'],cart:['暂存购物车','気になるものリスト','Saved for later'],
    newEvent:['+ 活动','+ イベント','+ Event'],
    newCategory:['+ 分类','+ カテゴリ','+ Category'],categoryName:['分类名','カテゴリ名','Category name'],
    newCategoryTitle:['添加分类','カテゴリを追加','Add category'],editCategoryTitle:['编辑分类','カテゴリを編集','Edit category'],
    belongsTo:['归属分类','所属カテゴリ','Category'],
    duplicateCategory:['这个分类名已存在','同じカテゴリ名があります','This category name already exists'],
    invalidCategory:['请填写分类名','カテゴリ名を入力してください','Enter a category name'],
    removeCategory:['删除分类','カテゴリを削除','Remove category'],
    deleteCategory:['删除这个分类？其中的活动记录会移回 LOG。','このカテゴリを削除しますか？記録は LOG に戻ります。','Remove this category? Its event records will be moved back to LOG.'],
    edit:['编辑','編集','Edit'],back:['← 列表','← 一覧','← List'],
    backCart:['← 暂存','← リスト','← Saved list'],
    eventName:['展会名','イベント名','Event name'],date:['参加日期','参加日','Attended on'],location:['地点','開催場所','Location'],
    poster:['海报','ポスター','Poster'],ticket:['チケット','チケット','チケット'],shortNote:['一句记录','ひとこと','A short note'],
    happy:['开心点','嬉しかったこと','Happy moments'],interesting:['巧合／有意思','偶然・面白かったこと','Coincidences / interesting things'],
    summary:['小总结','ひとことまとめ','Highlights'],eachLine:['每行一点','1行に1つ','One per line'],
    bought:['入手','入手','Acquired'],missedShort:['心动','気になる','Liked'],missed:['心动但未入手','気になったもの（未入手）','Liked but not acquired'],
    addBought:['+ 入手','+ 入手品','+ Acquired'],addMissed:['+ 心动','+ 気になるもの','+ Liked'],
    itemName:['物品名称','アイテム名','Item name'],category:['物品类别','カテゴリ','Category'],kind:['持有方式','保有方法','Management type'],
    consumable:['消耗品','消耗品','Consumable'],durable:['长期持有品','長期保有品','Long-term item'],
    existing:['关联已有 Techo 物品','既存の Techo アイテムを関連付ける','Link an existing Techo item'],
    newInventory:['新建 Techo 物品','Techo に新規追加','Create a new Techo item'],
    price:['价格（选填）','価格（任意）','Price (optional)'],reason:['未入手原因','入手しなかった理由','Reason not acquired'],
    expensive:['太贵了','高かった','Too expensive'],'sold-out':['没货了','売り切れ','Sold out'],
    hesitated:['犹豫没买','迷って買わなかった','Hesitated'],other:['其他','その他','Other'],
    note:['备注','メモ','Notes'],photo:['物品照片（选填）','商品写真（任意）','Item photo (optional)'],
    chooseImage:['选择图片','画像を選ぶ','Choose image'],removeImage:['移除图片','画像を削除','Remove image'],
    addCart:['加入暂存','リストに追加','Save for later'],removeCart:['移出暂存','リストから外す','Remove'],
    noEvents:['暂无活动记录','イベント記録がありません','No attended events yet'],
    noCart:['暂存购物车是空的','気になるものはありません','Nothing saved for later'],
    noMatch:['没有符合条件的记录','該当する記録がありません','No matching records'],
    noBought:['暂无入手记录','入手記録がありません','No acquired items'],
    noMissed:['暂无心动记录','気になったものはありません','No liked items'],
    noSummary:['—','—','—'],
    newEventTitle:['添加展会记录','イベント記録を追加','New event record'],
    editEventTitle:['编辑展会信息','イベント情報を編集','Edit event information'],
    editSummaryTitle:['编辑小总结','ひとことまとめを編集','Edit highlights'],
    newPurchase:['记录入手物品','入手品を記録','Record acquired item'],
    editPurchase:['编辑入手记录','入手記録を編集','Edit acquired item'],
    newWish:['记录心动物品','気になったものを記録','Record liked item'],
    editWish:['编辑心动记录','気になったものを編集','Edit liked item'],
    save:['保存','保存','Save'],cancel:['取消','キャンセル','Cancel'],delete:['删除记录','記録を削除','Delete record'],
    saved:['已保存','保存しました','Saved'],purchased:['已记录并加入 Techo','記録して Techo に追加しました','Recorded and added to Techo'],
    linked:['已关联 Techo 物品','Techo アイテムと関連付けました','Linked to Techo'],addedCart:['已加入暂存','リストに追加しました','Saved for later'],
    removedCart:['已移出暂存','リストから外しました','Removed from saved list'],deleted:['已删除记录','記録を削除しました','Record deleted'],
    uploading:['正在上传图片…','画像をアップロード中…','Uploading image…'],
    uploadFailed:['图片上传失败，请重试','画像のアップロードに失敗しました','Image upload failed. Try again.'],
    waitUpload:['请等待图片上传完成','アップロード完了をお待ちください','Wait for the image upload'],
    syncing:['同步中…','同期中…','Syncing…'],
    readError:['无法读取展会记录，请刷新后重试','イベント記録を読み込めません','Could not read the event log'],
    inventoryError:['无法读取 Techo，请刷新后重试','Techo の記録を読み込めません','Could not read Techo. Refresh and try again.'],
    saveError:['未能保存，请重试','保存できませんでした','Could not save. Try again.'],
    stale:['记录已在另一处更新，请重新打开编辑','記録が別の場所で更新されました。開き直してください','This record changed elsewhere. Reopen to edit.'],
    duplicateLink:['这个 Techo 物品已关联其他入手记录','この Techo アイテムは既に関連付けられています','This Techo item is already linked'],
    invalidDate:['请填写有效的参加日期','有効な参加日を入力してください','Enter a valid attended date'],
    deleteEvent:['删除这个展会记录和对应的暂存条目？Techo 物品会保留。','イベント記録と対応するリスト項目を削除しますか？Techo のアイテムは残ります。','Delete this event and its saved-list entries? Techo items will be kept.'],
    deletePurchase:['删除这条展会入手记录？Techo 物品会保留。','購入記録を削除しますか？Techo のアイテムは残ります。','Delete the purchase history? Its Techo item will be kept.'],
    deleteWish:['删除这条心动记录及其暂存条目？','未購入記録とリスト項目を削除しますか？','Delete this missed-item history and its saved-list entry?'],
    eventCount:['{n} 场','{n} 件','{n} events'],itemCount:['{n} 件','{n} 件','{n} items']
  };
  const lang=()=>global.AppLanguage?.uiLanguage||'zh';
  function t(key,values={}){
    const tuple=L[key],source=tuple?tuple[lang()==='ja'?1:lang()==='en'?2:0]:key;
    return source.replace(/\{(\w+)\}/g,(whole,k)=>Object.hasOwn(values,k)?String(values[k]):whole);
  }
  const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const h=(key,values)=>e(t(key,values));
  const mark=key=>'<span data-se-text="'+key+'">'+h(key)+'</span>';
  const $=id=>document.getElementById(id);
  const tag=(value,label)=>({value,label});
  const renderTags=(field,choices,value)=>global.TechoTags.render(field,choices,value);
  const fieldTags=(id,scroll=false)=>'<input type="hidden" id="'+id+'"><div class="techo-tags'+(scroll?' techo-tags-scroll':'')+'" id="'+id+'Tags" role="group"></div>';
  const imageURL=value=>/^https:\/\//i.test(value||'')?value:'';
  const signature=value=>JSON.stringify(value??null);
  const today=()=>{
    const p=new Intl.DateTimeFormat('en',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const get=type=>p.find(part=>part.type===type).value;
    return get('year')+'-'+get('month')+'-'+get('day');
  };
  const splitLines=v=>v.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  let root,state=M.empty(),inventory=T.empty(),logError=false,inventoryError=false;
  let syncPending=typeof global.CloudSync?.whenReady==='function';
  const mutations=new Set(['new-category','edit-category','delete-category','new-event','edit-event','edit-summary','add-purchase','add-wish','edit-purchase','edit-wish','toggle-cart','open-inventory']);
  let view='log',activeCategoryId=null,cartOrigin=null;
  const expandedIds=new Set();
  let eventDraft=null,summaryDraft=null,itemDraft=null,categoryDraft=null,uploadSequence=0,toastTimer=null;
  const basicSnapshot=record=>record&&({name:record.name,date:record.date,location:record.location,poster:record.poster,ticket:record.ticket||'',categoryId:record.categoryId||null});
  const summarySnapshot=record=>record&&({note:record.note,happy:record.happy,interesting:record.interesting});
  function translate(scope=root){
    scope.querySelectorAll('[data-se-text]').forEach(node=>{node.textContent=t(node.dataset.seText);});
    scope.querySelectorAll('[data-se-placeholder]').forEach(node=>{node.placeholder=t(node.dataset.sePlaceholder);});
    scope.querySelectorAll('[data-se-aria]').forEach(node=>{node.setAttribute('aria-label',t(node.dataset.seAria));});
  }
  function imageEditor(prefix,poster=false){
    return `<div class="se-image-field"><img id="se${prefix}Preview" alt="" class="${poster?'poster-preview':''}" hidden><div class="se-image-actions"><button class="se-btn" type="button" data-action="choose-image" data-form="${prefix}" data-se-text="chooseImage"></button><button class="se-btn" id="se${prefix}RemoveImage" type="button" data-action="remove-image" data-form="${prefix}" data-se-text="removeImage" hidden></button><input type="file" id="se${prefix}File" accept="image/*" hidden></div></div>`;
  }
  function markup(){
    return `
      <div class="se-subnav">
        <nav class="se-tabs" aria-label="Stationery event sections"><button type="button" id="seLogTab" data-action="log" class="active">LOG</button><span id="seCustomTabs" class="se-custom-tabs"></span><button type="button" id="seCartTab" data-action="cart">CART <span class="se-tab-count" id="seCartBadge"></span></button></nav>
        <button class="se-btn primary se-add-category" type="button" id="seNewCategory" data-action="new-category" data-se-text="newCategory"></button>
      </div>
      <main class="se-shell">
        <section class="se-view active" id="seLogView">
          <div class="se-list-toolbar">
            <div class="se-heading"><h2 id="seLogHeading"></h2><span class="se-count" id="seLogCount"></span></div>
            <div class="se-list-actions"><button type="button" class="se-btn se-category-edit" id="seEditCategory" data-action="edit-category" data-se-aria="editCategoryTitle" hidden>⋯</button><button class="se-btn primary" type="button" id="seNewEvent" data-action="new-event" data-se-text="newEvent"></button></div>
          </div>
          <div class="se-event-list" id="seLogList"></div>
        </section>
        <section class="se-view" id="seCartView">
          <div class="se-list-toolbar">
            <div class="se-heading"><h2 data-se-text="cart"></h2><span class="se-count" id="seCartCount"></span></div>
          </div>
          <div class="se-item-list" id="seCartList"></div>
        </section>
      </main>
      <div class="se-toast" id="seToast" role="status" hidden></div>
      <dialog class="se-dialog" id="seEventDialog" data-app-back-layer aria-labelledby="seEventTitle">
        <form class="se-form" id="seEventForm" autocomplete="off">
          <div class="se-dialog-header"><h2 id="seEventTitle"></h2><button type="button" class="se-close" data-action="close-event" data-close data-se-aria="cancel">×</button></div>
          <label class="se-label" for="seEventName">${mark('eventName')}</label>
          <input id="seEventName" type="text" maxlength="150" required autofocus>
          <div class="se-fields"><div><label class="se-label" for="seEventDate">${mark('date')}</label><input type="date" id="seEventDate" required></div><div><label class="se-label" for="seEventLocation">${mark('location')}</label><input type="text" id="seEventLocation" maxlength="120"></div></div>
          <label class="se-label" for="seEventTicket">${mark('ticket')}</label><input id="seEventTicket" type="text" maxlength="60">
          <div class="se-label">${mark('poster')}</div>${imageEditor('Event',true)}
          <div id="seEventCategoryField" hidden><div class="se-label">${mark('belongsTo')}</div>${fieldTags('seEventCategory')}</div>
          <p class="se-msg" id="seEventMessage" role="alert"></p>
          <div class="se-form-actions"><button type="button" id="seDeleteEvent" class="se-btn danger" data-action="delete-event" data-se-text="delete"></button><button type="button" class="se-btn" data-action="close-event" data-close data-se-text="cancel"></button><button type="submit" class="se-btn primary" id="seSaveEvent" data-se-text="save"></button></div>
        </form>
      </dialog>
      <dialog class="se-dialog" id="seCategoryDialog" data-app-back-layer aria-labelledby="seCategoryTitle">
        <form class="se-form" id="seCategoryForm" autocomplete="off">
          <div class="se-dialog-header"><h2 id="seCategoryTitle"></h2><button type="button" class="se-close" data-action="close-category" data-close data-se-aria="cancel">×</button></div>
          <label class="se-label" for="seCategoryName">${mark('categoryName')}</label><input id="seCategoryName" type="text" maxlength="40" required autofocus>
          <p class="se-msg" id="seCategoryMessage" role="alert"></p>
          <div class="se-form-actions"><button type="button" id="seDeleteCategory" class="se-btn danger" data-action="delete-category" data-se-text="removeCategory" hidden></button><button type="button" class="se-btn" data-action="close-category" data-close data-se-text="cancel"></button><button type="submit" class="se-btn primary" data-se-text="save"></button></div>
        </form>
      </dialog>
      <dialog class="se-dialog" id="seSummaryDialog" data-app-back-layer aria-labelledby="seSummaryTitle">
        <form class="se-form" id="seSummaryForm" autocomplete="off">
          <div class="se-dialog-header"><h2 id="seSummaryTitle"></h2><button type="button" class="se-close" data-action="close-summary" data-close data-se-aria="cancel">×</button></div>
          <label class="se-label" for="seEventNote">${mark('shortNote')}</label><textarea id="seEventNote" rows="2" maxlength="200"></textarea>
          <label class="se-label" for="seEventHappy">${mark('happy')}</label><textarea id="seEventHappy" rows="3" maxlength="1800" data-se-placeholder="eachLine"></textarea>
          <label class="se-label" for="seEventInteresting">${mark('interesting')}</label><textarea id="seEventInteresting" rows="3" maxlength="1800" data-se-placeholder="eachLine"></textarea>
          <p class="se-msg" id="seSummaryMessage" role="alert"></p>
          <div class="se-form-actions"><button type="button" class="se-btn" data-action="close-summary" data-close data-se-text="cancel"></button><button type="submit" class="se-btn primary" data-se-text="save"></button></div>
        </form>
      </dialog>
      <dialog class="se-dialog" id="seItemDialog" data-app-back-layer aria-labelledby="seItemTitle">
        <form class="se-form" id="seItemForm" autocomplete="off">
          <div class="se-dialog-header"><h2 id="seItemTitle"></h2><button type="button" class="se-close" data-action="close-item" data-close data-se-aria="cancel">×</button></div>
          <div id="seExistingField" hidden><div class="se-label">${mark('existing')}</div>${fieldTags('seExisting',true)}</div>
          <label class="se-label" for="seItemName">${mark('itemName')}</label>
          <input id="seItemName" type="text" maxlength="120" required autofocus>
          <label class="se-label" for="seItemCategory">${mark('category')}</label><input id="seItemCategory" type="text" maxlength="60"><div class="techo-tags" id="seItemCategoryTags" role="group"></div><div id="seKindField"><div class="se-label">${mark('kind')}</div>${fieldTags('seItemKind')}</div>
          <label class="se-label" for="seItemPrice">${mark('price')}</label><input id="seItemPrice" type="text" maxlength="60"><div id="seReasonField" hidden><div class="se-label">${mark('reason')}</div>${fieldTags('seItemReason')}</div>
          <label class="se-label" for="seItemNote">${mark('note')}</label><textarea id="seItemNote" rows="2" maxlength="600"></textarea>
          <div class="se-label">${mark('photo')}</div>${imageEditor('Item')}
          <p class="se-msg" id="seItemMessage" role="alert"></p>
          <div class="se-form-actions"><button type="button" id="seDeleteItem" class="se-btn danger" data-action="delete-item" data-se-text="delete"></button><button type="button" class="se-btn" data-action="close-item" data-close data-se-text="cancel"></button><button type="submit" class="se-btn primary" id="seSaveItem" data-se-text="save"></button></div>
        </form>
      </dialog>`;
  }
  function empty(key,small=false){return '<div class="se-empty'+(small?' small':'')+'">'+h(key)+'</div>';}
  function poster(event){
    const url=imageURL(event.poster);
    return '<span class="se-poster" aria-hidden="true">'+(url?'<img loading="lazy" alt="" src="'+e(url)+'">':'<span class="se-poster-empty">POSTER</span>')+'</span>';
  }
  const formatDate=date=>e(date.replace(/-/g,'.'));
  function ticketAmount(value){
    const amount=String(value??'').trim();
    return amount?(/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(amount)?amount+'円':amount):'—';
  }
  function eventInfo(event){
    return `<span class="se-event-info"><span class="se-event-date">${formatDate(event.date)}</span><strong class="se-event-name">${e(event.name)}</strong>${event.location?'<span class="se-event-location">'+e(event.location)+'</span>':''}<span class="se-event-ticket"><span>${h('ticket')}</span><span class="se-ticket-amount">${e(ticketAmount(event.ticket))}</span></span></span>`;
  }
  function eventTallies(event){
    return `<span class="se-event-tallies"><span class="se-event-tally"><span>${h('bought')}</span><strong>${event.purchases.length}</strong></span><span class="se-event-tally"><span>${h('missedShort')}</span><strong>${event.missed.length}</strong></span></span>`;
  }
  const rowId=id=>'seEventRow-'+encodeURIComponent(id);
  const panelId=id=>'seExpanded-'+encodeURIComponent(id);
  function listCard(event){
    const open=expandedIds.has(event.id);
    return `<article class="se-event-entry" id="${e(rowId(event.id))}"><button type="button" class="se-event-card" data-action="open-event" data-id="${e(event.id)}" aria-expanded="${open}" aria-controls="${e(panelId(event.id))}">${poster(event)}${eventInfo(event)}${eventTallies(event)}</button><div class="se-event-expanded" id="${e(panelId(event.id))}"${open?'':' hidden'}>${open?renderExpanded(event):''}</div></article>`;
  }
  function media(item){
    const url=imageURL(item.image);
    return '<span class="se-item-media" aria-hidden="true">'+(url?'<img loading="lazy" alt="" src="'+e(url)+'">':e(Array.from(item.name)[0]))+'</span>';
  }
  function itemMeta(item,includeKind=false){return [item.category,includeKind?t(item.kind):'',item.price,item.note].filter(Boolean).map(e).join(' · ');}
  function purchasedRow(item,event){
    const exists=!inventoryError&&T.itemById(inventory,item.inventoryId);
    const link=exists?'<button class="se-mini open-techo" type="button" data-action="open-inventory" data-id="'+e(item.inventoryId)+'">Inventory</button>':'';
    return `<div class="se-item-row"><button class="se-row-main" type="button" data-action="edit-purchase" data-event="${e(event.id)}" data-id="${e(item.id)}">${media(item)}<span class="se-row-text"><strong class="se-row-name">${e(item.name)}</strong><span class="se-row-meta">${itemMeta(item,true)}</span></span></button><div class="se-row-actions">${link}</div></div>`;
  }
  function cartButton(item,event,cartView=false){
    const saved=M.isInCart(state,event.id,item.id);
    return `<button class="se-mini ${saved?'remove':'saved'}" type="button" data-action="toggle-cart" data-event="${e(event.id)}" data-id="${e(item.id)}" data-add="${!saved}" aria-pressed="${saved}">${h(saved?'removeCart':'addCart')}</button>`;
  }
  function wishRow(item,event,inCart=false){
    const meta=itemMeta(item);
    const contents=`${media(item)}<span class="se-row-text"><strong class="se-row-name">${e(item.name)}</strong><span class="se-row-meta"><span class="se-reason">${h(item.reason)}</span>${meta?' · '+meta:''}</span></span>`;
    const source=inCart?`<button class="se-cart-source" type="button" data-action="open-source" data-id="${e(event.id)}">${formatDate(event.date)} · ${e(event.name)}</button>`:'';
    return `<div class="se-item-row${inCart?' se-cart-row':''}">${inCart?`<div class="se-row-main">${media(item)}<div class="se-row-text"><button type="button" class="se-cart-name" data-action="edit-wish" data-event="${e(event.id)}" data-id="${e(item.id)}"><strong class="se-row-name">${e(item.name)}</strong></button><span class="se-row-meta"><span class="se-reason">${h(item.reason)}</span>${meta?' · '+meta:''}</span>${source}</div></div>`:`<button type="button" class="se-row-main" data-action="edit-wish" data-event="${e(event.id)}" data-id="${e(item.id)}">${contents}</button>`}<div class="se-row-actions">${cartButton(item,event,inCart)}</div></div>`;
  }
  function sectionHead(event,title,count,action,addLabel){
    return `<div class="se-section-head"><div class="se-section-title"><h3>${h(title)}</h3>${count!==null?'<span class="se-count">'+count+'</span>':''}</div><button class="se-btn" type="button" data-action="${action}" data-event="${e(event.id)}">${h(addLabel)}</button></div>`;
  }
  function summaryBox(key,entries){return `<div class="se-summary-card"><h4>${h(key)}</h4>${entries.length?'<ul>'+entries.map(v=>'<li>'+e(v)+'</li>').join('')+'</ul>':'<span class="se-summary-empty">'+h('noSummary')+'</span>'}</div>`;}
  function renderLog(){
    if(logError){$('seLogCount').textContent='';$('seLogList').innerHTML=empty('readError');return;}
    const events=M.eventsInCategory(state,activeCategoryId);
    $('seLogCount').textContent=t('eventCount',{n:events.length});
    $('seLogList').innerHTML=events.length?events.map(listCard).join(''):empty('noEvents');
  }
  function renderCart(){
    if(logError){$('seCartCount').textContent='';$('seCartList').innerHTML=empty('readError');return;}
    const rows=M.cartRows(state);
    $('seCartCount').textContent=t('itemCount',{n:rows.length});
    $('seCartList').innerHTML=rows.length?rows.map(({event,wish})=>wishRow(wish,event,true)).join(''):empty('noCart');
  }
  function renderExpanded(event){
    const note=event.note?'<p class="se-event-note">'+e(event.note)+'</p>':'<span class="se-summary-empty">'+h('noSummary')+'</span>';
    return `
      <div class="se-expanded-tools"><button type="button" class="se-btn" data-action="edit-event" data-event="${e(event.id)}">${h('editEventTitle')}</button></div>
      <section class="se-section">${sectionHead(event,'bought',event.purchases.length,'add-purchase','addBought')}<div class="se-item-list">${event.purchases.length?event.purchases.map(item=>purchasedRow(item,event)).join(''):empty('noBought',true)}</div></section>
      <section class="se-section">${sectionHead(event,'missed',event.missed.length,'add-wish','addMissed')}<div class="se-item-list">${event.missed.length?event.missed.map(item=>wishRow(item,event)).join(''):empty('noMissed',true)}</div></section>
      <section class="se-section">${sectionHead(event,'summary',null,'edit-summary','edit')}<div class="se-summary"><div class="se-summary-card se-summary-note"><h4>${h('shortNote')}</h4>${note}</div>${summaryBox('happy',event.happy)}${summaryBox('interesting',event.interesting)}</div></section>`;
  }
  function render(){
    if(activeCategoryId&&!M.categoryById(state,activeCategoryId))activeCategoryId=null;
    const activeCategory=M.categoryById(state,activeCategoryId);
    for(const id of expandedIds)if(!M.eventById(state,id))expandedIds.delete(id);
    if(cartOrigin&&!M.eventById(state,cartOrigin.id))cartOrigin=null;
    const ids={log:'seLogView',cart:'seCartView'};
    Object.entries(ids).forEach(([key,id])=>$(id).classList.toggle('active',key===view));
    $('seLogHeading').textContent=activeCategory?.name||t('log');
    $('seEditCategory').hidden=!activeCategory;
    $('seNewEvent').hidden=view!=='log';
    $('seNewEvent').disabled=logError||syncPending;
    $('seNewCategory').disabled=logError||syncPending;
    const logActive=view==='log'&&!activeCategoryId;
    $('seLogTab').classList.toggle('active',logActive);
    $('seLogTab').setAttribute('aria-current',logActive?'page':'false');
    $('seCustomTabs').innerHTML=(state.categories||[]).map(category=>{
      const selected=view==='log'&&category.id===activeCategoryId;
      return '<button type="button" class="se-custom-tab'+(selected?' active':'')+'" data-action="category-tab" data-id="'+e(category.id)+'" aria-current="'+(selected?'page':'false')+'" title="'+e(category.name)+'">'+e(category.name)+'</button>';
    }).join('');
    $('seCartTab').classList.toggle('active',view==='cart');
    $('seCartTab').setAttribute('aria-current',view==='cart'?'page':'false');
    $('seCartBadge').textContent=state.cart.length?String(state.cart.length):'';
    renderLog();renderCart();
    if(syncPending||logError){
      root.querySelectorAll('[data-action]').forEach(node=>{if(mutations.has(node.dataset.action))node.disabled=true;});
      if(syncPending){$('seLogCount').textContent=t('syncing');$('seCartCount').textContent=t('syncing');}
    }
  }
  function navigate(next,categoryId=activeCategoryId){view=next;activeCategoryId=categoryId||null;cartOrigin=null;render();global.scrollTo(0,0);}
  function revealRow(id){
    const button=$(rowId(id))?.querySelector('.se-event-card');
    button?.scrollIntoView?.({block:'nearest'});
    button?.focus({preventScroll:true});
  }
  function toggleEvent(id){
    if(logError||!M.eventById(state,id))return toast('stale');
    cartOrigin=null;
    if(expandedIds.has(id))expandedIds.delete(id);else expandedIds.add(id);
    render();
    $(rowId(id))?.querySelector('.se-event-card')?.focus({preventScroll:true});
  }
  function openSource(id){
    if(logError||!M.eventById(state,id))return toast('stale');
    const record=M.eventById(state,id);cartOrigin={id,wasOpen:expandedIds.has(id),previousCategoryId:activeCategoryId};
    activeCategoryId=record.categoryId||null;expandedIds.add(id);view='log';render();revealRow(id);
  }
  function refresh(){
    try{state=M.read(global.localStorage);logError=false;}catch(error){logError=true;console.warn('Stationery event log read failed',error);}
    try{inventory=T.read(global.localStorage);inventoryError=false;}catch(error){inventoryError=true;console.warn('Techo read failed',error);}
    render();
  }
  function commit(change){
    const current=M.read(global.localStorage),next=change(current);
    global.localStorage.setItem(M.KEY,JSON.stringify(next));state=next;logError=false;render();return next;
  }
  function toast(key){
    const node=$('seToast');node.textContent=t(key);node.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{node.hidden=true;},2200);
  }
  function message(prefix,key=''){const node=$('se'+prefix+'Message');node.textContent=key?t(key):'';node.dataset.message=key;}
  function errorKey(error){
    if(error?.message==='duplicate-inventory-link')return 'duplicateLink';
    if(error?.message==='invalid-date')return 'invalidDate';
    if(error?.message==='duplicate-category')return 'duplicateCategory';
    if(error?.message==='invalid-category')return 'invalidCategory';
    if(['stale','missing-event','missing-wish','missing-purchase','missing-inventory-item','missing-category'].includes(error?.message))return 'stale';
    return 'saveError';
  }
  function report(error,prefix){if(prefix)message(prefix,errorKey(error));else{toast(errorKey(error));refresh();}}
  const getDraft=prefix=>prefix==='Event'?eventDraft:itemDraft;
  function photoControls(prefix){
    const draft=getDraft(prefix);if(!draft)return;
    const url=imageURL(draft.image),img=$('se'+prefix+'Preview');
    if(url)img.src=url;else img.removeAttribute('src');
    img.hidden=!url;img.classList.toggle('uploading',!!draft.uploading);
    $('se'+prefix+'RemoveImage').hidden=!url&&!draft.uploading;
    $('seSave'+prefix).disabled=!!draft.uploading;
  }
  async function uploadPhoto(prefix){
    const draft=getDraft(prefix),input=$('se'+prefix+'File'),file=input.files?.[0];
    if(!draft||!file)return;
    const token=draft.token=++uploadSequence;
    draft.uploading=true;message(prefix,'uploading');photoControls(prefix);
    try{
      if(!global.CloudinaryAssets)throw new Error('no-upload-service');
      const url=await global.CloudinaryAssets.uploadImage(file);
      if(getDraft(prefix)!==draft||draft.token!==token)return;
      if(!imageURL(url))throw new Error('invalid-image');
      draft.image=url;message(prefix);
    }catch(error){
      if(getDraft(prefix)!==draft||draft.token!==token)return;
      message(prefix,'uploadFailed');console.warn('Stationery image upload failed',error);
    }finally{
      if(getDraft(prefix)===draft&&draft.token===token){draft.uploading=false;input.value='';photoControls(prefix);}
    }
  }
  function removePhoto(prefix){
    const draft=getDraft(prefix);if(!draft)return;
    draft.token=++uploadSequence;draft.image='';draft.uploading=false;
    $('se'+prefix+'File').value='';message(prefix);photoControls(prefix);
  }
  function openCategoryEditor(id=null){
    if(logError)return;
    const record=id?M.categoryById(state,id):null;if(id&&!record)return toast('stale');
    categoryDraft={id,newId:M.makeId('category'),original:signature(record)};
    $('seCategoryTitle').textContent=t(id?'editCategoryTitle':'newCategoryTitle');
    $('seCategoryName').value=record?.name||'';$('seDeleteCategory').hidden=!id;message('Category');$('seCategoryDialog').showModal();
  }
  function closeCategory(){categoryDraft=null;$('seCategoryDialog').close();}
  function saveCategory(ev){
    ev.preventDefault();const draft=categoryDraft;if(!draft)return;
    const name=$('seCategoryName').value.trim();if(!name)return $('seCategoryName').focus();
    try{
      commit(current=>{
        if(draft.id){if(signature(M.categoryById(current,draft.id))!==draft.original)throw new Error('stale');return M.renameCategory(current,draft.id,name);}
        return M.addCategory(current,name,draft.newId);
      });
      const id=draft.id||draft.newId;closeCategory();navigate('log',id);toast('saved');
    }catch(error){report(error,'Category');}
  }
  function deleteCategory(){
    const draft=categoryDraft;if(!draft?.id||!global.confirm(t('deleteCategory')))return;
    try{
      commit(current=>{if(signature(M.categoryById(current,draft.id))!==draft.original)throw new Error('stale');return M.removeCategory(current,draft.id);});
      closeCategory();navigate('log',null);toast('deleted');
    }catch(error){report(error,'Category');}
  }
  function eventCategoryOptions(value){
    renderTags('seEventCategory',[tag('','LOG'),...(state.categories||[]).map(c=>tag(c.id,c.name))],value||'');
  }
  function openEventEditor(id=null){
    if(logError)return;
    const record=id?M.eventById(state,id):null;
    if(id&&!record)return toast('stale');
    eventDraft={id,newId:M.makeId('event'),original:signature(basicSnapshot(record)),full:signature(record),categoryId:id?(record.categoryId||null):activeCategoryId,image:record?.poster||'',uploading:false,token:++uploadSequence};
    $('seEventTitle').textContent=t(id?'editEventTitle':'newEventTitle');
    $('seEventName').value=record?.name||'';$('seEventDate').max=today();$('seEventDate').value=record?.date||today();
    $('seEventLocation').value=record?.location||'';$('seEventTicket').value=record?.ticket||'';
    $('seEventCategoryField').hidden=!id;eventCategoryOptions(eventDraft.categoryId);
    $('seEventFile').value='';$('seDeleteEvent').hidden=!id;message('Event');photoControls('Event');
    $('seEventDialog').showModal();
  }
  function closeEvent(){++uploadSequence;eventDraft=null;$('seEventDialog').close();}
  function saveEvent(ev){
    ev.preventDefault();const draft=eventDraft;if(!draft)return;
    if(draft.uploading)return message('Event','waitUpload');
    const fields={name:$('seEventName').value,date:$('seEventDate').value,location:$('seEventLocation').value,poster:draft.image,ticket:$('seEventTicket').value,categoryId:draft.id?($('seEventCategory').value||null):draft.categoryId};
    if(!fields.name.trim())return $('seEventName').focus();
    try{
      commit(current=>{
        if(draft.id){
          const existing=M.eventById(current,draft.id);
          if(!existing||signature(basicSnapshot(existing))!==draft.original)throw new Error('stale');
          return M.updateEvent(current,draft.id,fields);
        }
        return M.newEvent(current,fields,draft.newId);
      });
      closeEvent();
      if(draft.id&&fields.categoryId!==draft.categoryId){navigate('log',fields.categoryId);revealRow(draft.id);}
      toast('saved');
    }catch(error){report(error,'Event');}
  }
  function openSummaryEditor(id){
    if(logError)return;
    const record=M.eventById(state,id);if(!record)return toast('stale');
    summaryDraft={id,original:signature(summarySnapshot(record))};
    $('seSummaryTitle').textContent=t('editSummaryTitle');
    $('seEventNote').value=record.note||'';
    $('seEventHappy').value=record.happy.join('\n');$('seEventInteresting').value=record.interesting.join('\n');
    message('Summary');$('seSummaryDialog').showModal();
  }
  function closeSummary(){summaryDraft=null;$('seSummaryDialog').close();}
  function saveSummary(ev){
    ev.preventDefault();const draft=summaryDraft;if(!draft)return;
    const fields={note:$('seEventNote').value,happy:splitLines($('seEventHappy').value),interesting:splitLines($('seEventInteresting').value)};
    try{
      commit(current=>{
        const existing=M.eventById(current,draft.id);
        if(!existing||signature(summarySnapshot(existing))!==draft.original)throw new Error('stale');
        return M.updateEvent(current,draft.id,fields);
      });
      closeSummary();toast('saved');
    }catch(error){report(error,'Summary');}
  }
  function deleteEvent(){
    const draft=eventDraft;if(!draft?.id||!global.confirm(t('deleteEvent')))return;
    try{
      commit(current=>{if(signature(M.eventById(current,draft.id))!==draft.full)throw new Error('stale');return M.removeEvent(current,draft.id);});
      closeEvent();toast('deleted');
    }catch(error){report(error,'Event');}
  }
  function itemOptions(){
    const draft=itemDraft;if(!draft)return;
    const kind=$('seItemKind').value||draft.kind||'consumable',reason=$('seItemReason').value||draft.reason||'other',existing=$('seExisting').value||'';
    renderTags('seItemKind',T.KINDS.map(v=>tag(v,t(v))),kind);
    renderTags('seItemReason',M.REASONS.map(v=>tag(v,t(v))),reason);
    renderTags('seExisting',[tag('',t('newInventory')),...draft.available.map(item=>tag(item.id,[item.name,item.category].filter(Boolean).join(' · ')))],existing);
    $('seExistingField').hidden=draft.type!=='purchase'||!!draft.id||!draft.available.length;
    $('seKindField').hidden=draft.type!=='purchase';$('seReasonField').hidden=draft.type!=='wish';
    const categories=[...new Set([...T.categories(inventory),...state.events.flatMap(event=>[...event.purchases,...event.missed].map(item=>item.category)).filter(Boolean)])].sort();
    renderTags('seItemCategory',categories.map(value=>tag(value,value)),$('seItemCategory').value);
  }
  function openItemEditor(type,ownerId,id=null){
    if(logError||!M.eventById(state,ownerId))return;
    if(type==='purchase'&&!id&&inventoryError)return toast('inventoryError');
    const item=id?(type==='purchase'?M.purchaseById(state,ownerId,id):M.wishById(state,ownerId,id)):null;
    if(id&&!item)return toast('stale');
    const linked=M.linkedInventoryIds(state);
    itemDraft={type,eventId:ownerId,id,newId:M.makeId(type),inventoryId:M.makeId('event_item'),original:signature(item),kind:item?.kind||'consumable',reason:item?.reason||'other',image:item?.image||'',uploading:false,token:++uploadSequence,available:type==='purchase'&&!id?inventory.items.filter(item=>!linked.has(item.id)).map(item=>({...item})):[]};
    $('seItemTitle').textContent=t(type==='purchase'?(id?'editPurchase':'newPurchase'):(id?'editWish':'newWish'));
    $('seItemName').value=item?.name||'';$('seItemCategory').value=item?.category||'';$('seItemPrice').value=item?.price||'';$('seItemNote').value=item?.note||'';
    $('seItemKind').value=itemDraft.kind;$('seItemReason').value=itemDraft.reason;$('seExisting').value='';itemOptions();
    $('seItemFile').value='';$('seDeleteItem').hidden=!id;message('Item');photoControls('Item');$('seItemDialog').showModal();
  }
  function selectExisting(){
    const draft=itemDraft;if(!draft||draft.id)return;
    const existing=draft.available.find(item=>item.id===$('seExisting').value);
    if(!existing)return;
    draft.token=++uploadSequence;draft.uploading=false;draft.image=existing.image;$('seItemFile').value='';
    $('seItemName').value=existing.name;$('seItemCategory').value=existing.category;$('seItemKind').value=existing.kind;$('seItemNote').value=existing.note;itemOptions();
    message('Item');photoControls('Item');
  }
  function closeItem(){++uploadSequence;itemDraft=null;$('seItemDialog').close();}
  function saveItem(ev){
    ev.preventDefault();const draft=itemDraft;if(!draft)return;
    if(draft.uploading)return message('Item','waitUpload');
    const fields={name:$('seItemName').value,category:$('seItemCategory').value,kind:$('seItemKind').value,image:draft.image,price:$('seItemPrice').value,note:$('seItemNote').value,reason:$('seItemReason').value};
    if(!fields.name.trim())return $('seItemName').focus();
    try{
      let resultKey='saved';
      if(draft.type==='purchase'&&!draft.id){
        if(inventoryError)return message('Item','inventoryError');
        const existingItemId=$('seExisting').value||null;
        const result=M.saveNewPurchase(global.localStorage,draft.eventId,fields,{id:draft.newId,inventoryId:draft.inventoryId,existingItemId});
        state=result.state;inventory=result.inventory;inventoryError=false;render();
        resultKey=result.created?'purchased':'linked';
      }else{
        commit(current=>{
          if(draft.id){
            const existing=draft.type==='purchase'?M.purchaseById(current,draft.eventId,draft.id):M.wishById(current,draft.eventId,draft.id);
            if(signature(existing)!==draft.original)throw new Error('stale');
            return draft.type==='purchase'?M.updatePurchase(current,draft.eventId,draft.id,fields):M.updateWish(current,draft.eventId,draft.id,fields);
          }
          resultKey='addedCart';return M.addWish(current,draft.eventId,fields,draft.newId);
        });
      }
      closeItem();toast(resultKey);
    }catch(error){report(error,'Item');}
  }
  function deleteItem(){
    const draft=itemDraft;if(!draft?.id||!global.confirm(t(draft.type==='purchase'?'deletePurchase':'deleteWish')))return;
    try{
      commit(current=>{
        const existing=draft.type==='purchase'?M.purchaseById(current,draft.eventId,draft.id):M.wishById(current,draft.eventId,draft.id);
        if(signature(existing)!==draft.original)throw new Error('stale');
        return draft.type==='purchase'?M.removePurchase(current,draft.eventId,draft.id):M.removeWish(current,draft.eventId,draft.id);
      });
      closeItem();toast('deleted');
    }catch(error){report(error,'Item');}
  }
  function onClick(ev){
    const button=ev.target.closest('[data-action]');if(!button||button.disabled)return;
    const {action,id,event,form,add}=button.dataset;
    if(syncPending&&mutations.has(action))return toast('syncing');
    if(action==='new-category')openCategoryEditor();
    else if(action==='edit-category')openCategoryEditor(activeCategoryId);
    else if(action==='close-category')closeCategory();
    else if(action==='delete-category')deleteCategory();
    else if(action==='category-tab')navigate('log',id);
    else if(action==='new-event')openEventEditor();
    else if(action==='open-event')toggleEvent(id);
    else if(action==='open-source')openSource(id);
    else if(action==='log')navigate('log',null);
    else if(action==='cart')navigate('cart');
    else if(action==='open-inventory'){if(!global.TechoInventoryPage?.openStoredItem(id)){refresh();toast('stale');}}
    else if(action==='edit-event')openEventEditor(event);
    else if(action==='edit-summary')openSummaryEditor(event);
    else if(action==='add-purchase')openItemEditor('purchase',event);
    else if(action==='add-wish')openItemEditor('wish',event);
    else if(action==='edit-purchase')openItemEditor('purchase',event,id);
    else if(action==='edit-wish')openItemEditor('wish',event,id);
    else if(action==='close-event')closeEvent();
    else if(action==='close-summary')closeSummary();
    else if(action==='close-item')closeItem();
    else if(action==='delete-event')deleteEvent();
    else if(action==='delete-item')deleteItem();
    else if(action==='choose-image')$('se'+form+'File').click();
    else if(action==='remove-image')removePhoto(form);
    else if(action==='toggle-cart'){
      try{commit(current=>M.setCartActive(current,event,id,add==='true'));toast(add==='true'?'addedCart':'removedCart');}catch(error){report(error);}
    }
  }
  function onChange(ev){
    if(ev.target.id==='seEventFile')uploadPhoto('Event');
    else if(ev.target.id==='seItemFile')uploadPhoto('Item');
    else if(ev.target.id==='seExisting')selectExisting();
  }
  function languageChange(){
    translate();render();
    if(eventDraft){$('seEventTitle').textContent=t(eventDraft.id?'editEventTitle':'newEventTitle');eventCategoryOptions($('seEventCategory').value);message('Event',$('seEventMessage').dataset.message);}
    if(categoryDraft){$('seCategoryTitle').textContent=t(categoryDraft.id?'editCategoryTitle':'newCategoryTitle');message('Category',$('seCategoryMessage').dataset.message);}
    if(summaryDraft){$('seSummaryTitle').textContent=t('editSummaryTitle');message('Summary',$('seSummaryMessage').dataset.message);}
    if(itemDraft){$('seItemTitle').textContent=t(itemDraft.type==='purchase'?(itemDraft.id?'editPurchase':'newPurchase'):(itemDraft.id?'editWish':'newWish'));itemOptions();message('Item',$('seItemMessage').dataset.message);}
  }
  function mount(){
    root=$('seRoot');if(!root)return;
    root.innerHTML=markup();translate();
    root.addEventListener('click',onClick);root.addEventListener('change',onChange);
    $('seCategoryForm').addEventListener('submit',saveCategory);
    $('seEventForm').addEventListener('submit',saveEvent);$('seSummaryForm').addEventListener('submit',saveSummary);$('seItemForm').addEventListener('submit',saveItem);
    $('seEventDialog').addEventListener('close',()=>{if(!$('seEventDialog').open){++uploadSequence;eventDraft=null;}});
    $('seSummaryDialog').addEventListener('close',()=>{if(!$('seSummaryDialog').open)summaryDraft=null;});
    $('seCategoryDialog').addEventListener('close',()=>{if(!$('seCategoryDialog').open)categoryDraft=null;});
    $('seItemDialog').addEventListener('close',()=>{if(!$('seItemDialog').open){++uploadSequence;itemDraft=null;}});
    global.addEventListener('storage',event=>{if([M.KEY,T.KEY,null].includes(event.key))refresh();});
    const releaseStartup=()=>{syncPending=false;refresh();};
    global.addEventListener('liminal-cloud-ready',releaseStartup);
    if(syncPending)Promise.resolve().then(()=>global.CloudSync.whenReady()).then(releaseStartup,releaseStartup);
    global.addEventListener('omniverse:languagechange',languageChange);
    refresh();
  }
  function back(){
    if(view==='cart'){navigate('log',activeCategoryId);return true;}
    if(cartOrigin){if(!cartOrigin.wasOpen)expandedIds.delete(cartOrigin.id);navigate('cart',cartOrigin.previousCategoryId);return true;}
    const visible=[...expandedIds].filter(id=>(M.eventById(state,id)?.categoryId||null)===(activeCategoryId||null));
    if(visible.length){const id=visible.at(-1);expandedIds.delete(id);render();revealRow(id);return true;}
    if(activeCategoryId){navigate('log',null);return true;}
    return false;
  }
  global.StationeryEventsPage=Object.freeze({refresh,back});
  mount();
})(window);
