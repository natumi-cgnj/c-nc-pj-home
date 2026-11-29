(function(global){
  'use strict';
  const M=global.StationeryEventsModel,T=global.TechoInventoryModel;
  if(!M||!T)return;
  const L={
    home:['← Home','← Home','← Home'],title:['手账活动','手帳・文具イベント','Stationery events'],
    log:['Attended Events','Attended Events','Attended Events'],cart:['暂存购物车','気になるものリスト','Saved for later'],
    newEvent:['+ Event','+ Event','+ Event'],
    newCategory:['+ Category','+ Category','+ Category'],categoryName:['分类名','カテゴリ名','Category name'],
    newCategoryTitle:['添加分类','カテゴリを追加','Add category'],editCategoryTitle:['分类签名称','カテゴリ名を編集','Rename category'],
    headingName:['页面标题','ページの見出し','Page title'],editHeadingTitle:['编辑页面标题','見出しを編集','Edit page title'],
    belongsTo:['归属分类','所属カテゴリ','Category'],
    duplicateCategory:['这个分类名已存在','同じカテゴリ名があります','This category name already exists'],
    invalidCategory:['请填写分类名','カテゴリ名を入力してください','Enter a category name'],
    removeCategory:['删除分类','カテゴリを削除','Remove category'],
    deleteCategory:['删除「{name}」？其中的活动记录会移到「{target}」。','「{name}」を削除しますか？記録は「{target}」に移動します。','Remove “{name}”? Its event records will move to “{target}”.'],
    lastCategory:['至少保留一个活动分类','イベントカテゴリは1つ以上必要です','Keep at least one event category'],
    edit:['编辑','編集','Edit'],back:['← 列表','← 一覧','← List'],
    backCart:['← 暂存','← リスト','← Saved list'],
    eventName:['展会名','イベント名','Event name'],date:['参加日期','参加日','Attended on'],location:['地点','開催場所','Location'],
    poster:['海报','ポスター','Poster'],ticket:['チケット','チケット','チケット'],
    record:['RECORD','RECORD','RECORD'],memory:['MEMORY','MEMORY','MEMORY'],eachLine:['每行一点','1行に1つ','One per line'],
    spend:['物品花销','物品購入額','Item spending'],
    acquiredSource:['取得方式','入手方法','Acquired through'],
    selfBought:['自购','購入','Purchased'],bonus:['特典','特典','Bonus'],
    bundle:['合并分组（选填）','まとめるグループ（任意）','Group (optional)'],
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
    editSummaryTitle:['RECORD / MEMORY','RECORD / MEMORY','RECORD / MEMORY'],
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
  const imageURL=value=>typeof value==='string'&&(/^https:\/\//i.test(value)||(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)&&value.length<=500000))?value:'';
  const signature=value=>JSON.stringify(value??null);
  const today=()=>{
    const p=new Intl.DateTimeFormat('en',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const get=type=>p.find(part=>part.type===type).value;
    return get('year')+'-'+get('month')+'-'+get('day');
  };
  const splitLines=v=>v.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  let root,state=M.empty(),inventory=T.empty(),logError=false,inventoryError=false;
  let syncPending=typeof global.CloudSync?.whenReady==='function';
  const mutations=new Set(['new-category','delete-tab','new-event','edit-event','edit-summary','add-purchase','add-wish','edit-purchase','edit-wish','toggle-cart']);
  let view='log',activeCategoryId=null,cartOrigin=null;
  const expandedIds=new Set(),foldStates=new Map();
  const firstCategory=()=>state.categories[0]?.id;
  function folds(id){
    if(!foldStates.has(id))foldStates.set(id,{sections:new Set(),closedSources:new Set(),bundles:new Set()});
    return foldStates.get(id);
  }
  let arranging=false,tabPress=null,tabOrder=null,lastNameTap=null,suppressTabClick=false,tabsMarkup='';
  let eventDraft=null,summaryDraft=null,itemDraft=null,categoryDraft=null,uploadSequence=0,toastTimer=null;
  const basicSnapshot=record=>record&&({name:record.name,date:record.date,location:record.location,poster:record.poster,ticket:record.ticket||'',categoryId:record.categoryId||null});
  const summarySnapshot=record=>record&&({note:record.note,memory:record.memory});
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
        <nav class="se-tabs" id="seTabs" aria-label="Stationery event sections"><span id="seCustomTabs" class="se-custom-tabs"></span><button type="button" id="seCartTab" data-action="cart">CART <span class="se-tab-count" id="seCartBadge"></span></button></nav>
        <button class="se-btn primary se-add-category" type="button" id="seNewCategory" data-action="new-category" data-se-text="newCategory"></button>
      </div>
      <main class="se-shell">
        <section class="se-view active" id="seLogView">
          <div class="se-list-toolbar">
            <div class="se-heading"><h2 id="seLogHeading" data-action="heading-tap" tabindex="0"></h2><span class="se-count" id="seLogCount"></span></div>
            <div class="se-list-actions"><button class="se-btn primary" type="button" id="seNewEvent" data-action="new-event" data-se-text="newEvent"></button></div>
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
          <label class="se-label" for="seCategoryName" id="seCategoryLabel"></label><input id="seCategoryName" type="text" maxlength="40" required autofocus>
          <p class="se-msg" id="seCategoryMessage" role="alert"></p>
          <div class="se-form-actions"><button type="button" class="se-btn" data-action="close-category" data-close data-se-text="cancel"></button><button type="submit" class="se-btn primary" data-se-text="save"></button></div>
        </form>
      </dialog>
      <dialog class="se-dialog" id="seSummaryDialog" data-app-back-layer aria-labelledby="seSummaryTitle">
        <form class="se-form" id="seSummaryForm" autocomplete="off">
          <div class="se-dialog-header"><h2 id="seSummaryTitle"></h2><button type="button" class="se-close" data-action="close-summary" data-close data-se-aria="cancel">×</button></div>
          <label class="se-label" for="seEventNote">${mark('record')}</label><textarea id="seEventNote" rows="3"></textarea>
          <label class="se-label" for="seEventMemory">${mark('memory')}</label><textarea id="seEventMemory" rows="4" data-se-placeholder="eachLine"></textarea>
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
          <div id="sePurchaseFields" hidden><div class="se-label">${mark('acquiredSource')}</div>${fieldTags('seItemSource')}<label class="se-label" for="seItemBundle">${mark('bundle')}</label><input id="seItemBundle" type="text" maxlength="80"><div class="techo-tags" id="seItemBundleTags" role="group"></div></div>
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
  function totalAmount(total){
    return total.unknown&&!total.known?'—':'¥'+total.amount.toLocaleString('ja-JP')+(total.unknown?'+':'');
  }
  function eventSpend(event){
    const amount=totalAmount(M.eventSpending(event));
    return `<span class="se-event-spend" aria-label="${h('spend')} ${e(amount)}" title="${h('spend')}">${e(amount)}</span>`;
  }
  const rowId=id=>'seEventRow-'+encodeURIComponent(id);
  const panelId=id=>'seExpanded-'+encodeURIComponent(id);
  function listCard(event){
    const open=expandedIds.has(event.id);
    return `<article class="se-event-entry" id="${e(rowId(event.id))}"><button type="button" class="se-event-card" data-action="open-event" data-id="${e(event.id)}" aria-expanded="${open}" aria-controls="${e(panelId(event.id))}">${poster(event)}${eventInfo(event)}${eventSpend(event)}</button><div class="se-event-expanded" id="${e(panelId(event.id))}"${open?'':' hidden'}>${open?renderExpanded(event):''}</div></article>`;
  }
  function media(item){
    const url=imageURL(item.image);
    return '<span class="se-item-media" aria-hidden="true">'+(url?'<img loading="lazy" alt="" src="'+e(url)+'">':e(Array.from(item.name)[0]))+'</span>';
  }
  function itemMeta(item,includeKind=false){return [item.category,includeKind?t(item.kind):'',item.note].filter(Boolean).map(e).join(' · ');}
  function purchasedRow(item,event){
    return `<div class="se-item-row"><button class="se-row-main" type="button" data-action="edit-purchase" data-event="${e(event.id)}" data-id="${e(item.id)}">${media(item)}<span class="se-row-text"><strong class="se-row-name">${e(item.name)}</strong><span class="se-row-meta">${itemMeta(item,true)}</span></span></button><span class="se-row-price">${e(ticketAmount(item.price))}</span></div>`;
  }
  function cartButton(item,event){
    const saved=M.isInCart(state,event.id,item.id);
    return `<button class="se-mini ${saved?'remove':'saved'}" type="button" data-action="toggle-cart" data-event="${e(event.id)}" data-id="${e(item.id)}" data-add="${!saved}" aria-pressed="${saved}">${h(saved?'removeCart':'addCart')}</button>`;
  }
  function wishRow(item,event,inCart=false){
    const meta=itemMeta(item);
    const contents=`${media(item)}<span class="se-row-text"><strong class="se-row-name">${e(item.name)}</strong><span class="se-row-meta"><span class="se-reason">${h(item.reason)}</span>${meta?' · '+meta:''}</span></span>`;
    const source=inCart?`<button class="se-cart-source" type="button" data-action="open-source" data-id="${e(event.id)}">${formatDate(event.date)} · ${e(event.name)}</button>`:'';
    return `<div class="se-item-row${inCart?' se-cart-row':''}"><div class="se-wish-content"><button type="button" class="se-row-main" data-action="edit-wish" data-event="${e(event.id)}" data-id="${e(item.id)}">${contents}</button><div class="se-wish-links">${source}${cartButton(item,event)}</div></div><span class="se-row-price">${e(ticketAmount(item.price))}</span></div>`;
  }
  const foldId=(...parts)=>'seFold-'+encodeURIComponent(JSON.stringify(parts));
  const bundleKey=(source,name)=>JSON.stringify([source,name]);
  const sourceLabel=source=>source==='bonus'?'bonus':'selfBought';
  function acquisitionRows(items,event,source){
    const groups=new Map(),rows=[];
    for(const item of items){
      if(!item.bundle){rows.push({item});continue;}
      if(!groups.has(item.bundle)){groups.set(item.bundle,[]);rows.push({bundle:item.bundle});}
      groups.get(item.bundle).push(item);
    }
    return rows.map(row=>{
      if(row.item)return purchasedRow(row.item,event);
      const items=groups.get(row.bundle),open=folds(event.id).bundles.has(bundleKey(source,row.bundle)),id=foldId('bundle',event.id,source,row.bundle);
      return `<div class="se-purchase-bundle"><button type="button" class="se-bundle-toggle" data-action="toggle-bundle" data-event="${e(event.id)}" data-source="${e(source)}" data-bundle="${e(row.bundle)}" aria-expanded="${open}" aria-controls="${e(id)}"><span>${e(row.bundle)}</span><span class="se-row-price">${e(totalAmount(M.spending(items)))}</span></button><div class="se-bundle-items" id="${e(id)}"${open?'':' hidden'}>${open?items.map(item=>purchasedRow(item,event)).join(''):''}</div></div>`;
    }).join('');
  }
  function acquisitions(event){
    return M.SOURCES.map(source=>{
      const items=event.purchases.filter(item=>item.source===source),open=!folds(event.id).closedSources.has(source),id=foldId('source',event.id,source);
      return `<div class="se-acquisition-source"><button class="se-source-toggle" type="button" data-action="toggle-source" data-event="${e(event.id)}" data-source="${e(source)}" aria-expanded="${open}" aria-controls="${e(id)}">${h(sourceLabel(source))}</button><div class="se-item-list" id="${e(id)}"${open?'':' hidden'}>${open?(items.length?acquisitionRows(items,event,source):empty('noSummary',true)):''}</div></div>`;
    }).join('');
  }
  function foldSection(event,key,action,addLabel,body){
    const open=folds(event.id).sections.has(key),id=foldId('section',event.id,key);
    return `<section class="se-section se-fold-section"><div class="se-section-head"><h3 class="se-section-title"><button type="button" class="se-fold-toggle" data-action="toggle-section" data-event="${e(event.id)}" data-section="${e(key)}" aria-expanded="${open}" aria-controls="${e(id)}">${h(key==='bought'?'bought':'missedShort')}</button></h3><button class="se-btn" type="button" data-action="${action}" data-event="${e(event.id)}">${h(addLabel)}</button></div><div class="se-section-body" id="${e(id)}"${open?'':' hidden'}>${open?body():''}</div></section>`;
  }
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
    const memory=event.memory.length?'<ul>'+event.memory.map(v=>'<li>'+e(v)+'</li>').join('')+'</ul>':'<span class="se-summary-empty">'+h('noSummary')+'</span>';
    return `
      <div class="se-expanded-tools"><button type="button" class="se-btn" data-action="edit-event" data-event="${e(event.id)}">${h('editEventTitle')}</button></div>
      ${foldSection(event,'bought','add-purchase','addBought',()=>acquisitions(event))}
      ${foldSection(event,'missed','add-wish','addMissed',()=>'<div class="se-item-list">'+(event.missed.length?event.missed.map(item=>wishRow(item,event)).join(''):empty('noMissed',true))+'</div>')}
      <section class="se-section se-summary-section"><div class="se-summary"><div class="se-summary-card"><div class="se-summary-title"><h4>${h('record')}</h4></div>${note}</div><div class="se-summary-card"><div class="se-summary-title"><h4>${h('memory')}</h4><button type="button" class="se-btn" data-action="edit-summary" data-event="${e(event.id)}">${h('edit')}</button></div>${memory}</div></div></section>`;
  }
  function categoryIds(){return state.categories.map(category=>category.id);}
  function renderTabs(){
    const order=tabOrder||categoryIds();
    const markup=order.map(id=>{
      const category=M.categoryById(state,id);if(!category)return '';
      const selected=view==='log'&&id===activeCategoryId;
      const locked=syncPending||logError;
      return `<span class="se-tab-wrap${tabPress?.held&&tabPress.id===id?' dragging':''}" data-category="${e(id)}"><button type="button" class="se-custom-tab${selected?' active':''}" data-action="category-tab" data-id="${e(id)}" aria-current="${selected?'page':'false'}">${e(category.name)}</button>${state.categories.length>1?`<button type="button" class="se-tab-delete" data-action="delete-tab" data-id="${e(id)}" aria-label="${h('removeCategory')} ${e(category.name)}"${locked?' disabled':''}>×</button>`:''}</span>`;
    }).join('');
    if(markup!==tabsMarkup){$('seCustomTabs').innerHTML=markup;tabsMarkup=markup;}
    $('seTabs').classList.toggle('arranging',arranging);
    $('seCartTab').classList.toggle('active',view==='cart');
    $('seCartTab').setAttribute('aria-current',view==='cart'?'page':'false');
    $('seCartBadge').textContent=state.cart.length?String(state.cart.length):'';
  }
  function render(){
    if(!M.categoryById(state,activeCategoryId))activeCategoryId=firstCategory();
    const activeCategory=M.categoryById(state,activeCategoryId);
    for(const id of expandedIds)if(!M.eventById(state,id))expandedIds.delete(id);
    for(const id of foldStates.keys())if(!M.eventById(state,id))foldStates.delete(id);
    if(cartOrigin&&!M.eventById(state,cartOrigin.id))cartOrigin=null;
    const ids={log:'seLogView',cart:'seCartView'};
    Object.entries(ids).forEach(([key,id])=>$(id).classList.toggle('active',key===view));
    $('seLogHeading').textContent=activeCategory?.heading||t('log');
    $('seNewEvent').hidden=view!=='log';
    $('seNewEvent').disabled=logError||syncPending;
    $('seNewCategory').disabled=logError||syncPending;
    renderTabs();renderLog();renderCart();
    if(syncPending||logError){
      root.querySelectorAll('[data-action]').forEach(node=>{if(mutations.has(node.dataset.action))node.disabled=true;});
      if(syncPending){$('seLogCount').textContent=t('syncing');$('seCartCount').textContent=t('syncing');}
    }
  }
  function navigate(next,categoryId=activeCategoryId){view=next;activeCategoryId=categoryId||firstCategory();cartOrigin=null;arranging=false;render();global.scrollTo(0,0);}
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
    const record=M.eventById(state,id);cartOrigin={id,wasOpen:expandedIds.has(id),wasWishOpen:folds(id).sections.has('missed'),previousCategoryId:activeCategoryId};
    activeCategoryId=record.categoryId;expandedIds.add(id);folds(id).sections.add('missed');view='log';render();revealRow(id);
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
    if(error?.message==='last-category')return 'lastCategory';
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
  function categoryEditorLabels(draft){
    $('seCategoryTitle').textContent=t(draft.mode==='heading'?'editHeadingTitle':draft.id?'editCategoryTitle':'newCategoryTitle');
    $('seCategoryLabel').textContent=t(draft.mode==='heading'?'headingName':'categoryName');
    $('seCategoryName').maxLength=draft.mode==='heading'?100:40;
  }
  function openCategoryEditor(id=null,mode='tab'){
    if(syncPending)return toast('syncing');
    if(logError||$('seCategoryDialog').open)return;
    const record=id?M.categoryById(state,id):null;if(id&&!record)return toast('stale');
    categoryDraft={id,mode,newId:M.makeId('category'),original:signature(record?.[mode==='heading'?'heading':'name'])};
    arranging=false;lastNameTap=null;renderTabs();categoryEditorLabels(categoryDraft);
    $('seCategoryName').value=record?.[mode==='heading'?'heading':'name']||'';message('Category');$('seCategoryDialog').showModal();
  }
  function closeCategory(){categoryDraft=null;$('seCategoryDialog').close();}
  function saveCategory(ev){
    ev.preventDefault();const draft=categoryDraft;if(!draft)return;
    const name=$('seCategoryName').value.trim();if(!name)return $('seCategoryName').focus();
    try{
      commit(current=>{
        if(draft.id){
          const record=M.categoryById(current,draft.id);
          if(!record||signature(record[draft.mode==='heading'?'heading':'name'])!==draft.original)throw new Error('stale');
          return draft.mode==='heading'?M.setCategoryHeading(current,draft.id,name):M.renameCategory(current,draft.id,name);
        }
        return M.addCategory(current,name,draft.newId);
      });
      closeCategory();
      if(!draft.id)navigate('log',draft.newId);
      toast('saved');
    }catch(error){report(error,'Category');}
  }
  function deleteCategory(id){
    if(!arranging||logError||syncPending)return;
    const record=M.categoryById(state,id),target=state.categories.find(c=>c.id!==id);
    if(!record)return toast('stale');
    if(!target)return toast('lastCategory');
    if(!global.confirm(t('deleteCategory',{name:record.name,target:target.name})))return;
    const wasActive=activeCategoryId===id,order=categoryIds();
    try{
      commit(current=>{
        if(signature(current.categories.map(c=>c.id))!==signature(order))throw new Error('stale');
        return M.removeCategory(current,id);
      });
      if(wasActive)navigate('log',firstCategory());
      toast('deleted');
    }catch(error){report(error);}
  }
  function nameTap(mode,id){
    if(!id)return;
    const now=Date.now(),previous=lastNameTap;
    if(previous?.id===id&&previous.mode===mode&&now-previous.at<=450){
      lastNameTap=null;openCategoryEditor(id,mode);return;
    }
    lastNameTap={mode,id,at:now};
    if(mode==='tab')navigate('log',id);
  }
  function onNameEdit(ev){
    const node=ev.target.closest?.('[data-action="category-tab"],#seLogHeading');
    if(!node||(ev.type==='keydown'&&ev.key!=='F2')||suppressTabClick)return;
    ev.preventDefault();lastNameTap=null;
    openCategoryEditor(node.dataset.action==='category-tab'?node.dataset.id:activeCategoryId,node.dataset.action==='category-tab'?'tab':'heading');
  }
  function startTabPress(ev){
    suppressTabClick=false;
    const node=ev.target.closest?.('[data-action="category-tab"]');
    if(!node||tabPress||ev.button!==0||syncPending||logError)return;
    const press=tabPress={id:node.dataset.id,pointerId:ev.pointerId,startX:ev.clientX,startY:ev.clientY,scroll:$('seTabs').scrollLeft,order:categoryIds(),held:false,moved:false};
    press.timer=setTimeout(()=>{
      if(tabPress!==press||press.moved)return;
      press.held=true;lastNameTap=null;arranging=true;tabOrder=press.order.slice();
      try{$('seTabs').setPointerCapture?.(press.pointerId);}catch{}
      renderTabs();
    },460);
  }
  function moveTabPress(ev){
    const press=tabPress;if(!press||press.pointerId!==ev.pointerId)return;
    const dx=ev.clientX-press.startX,dy=ev.clientY-press.startY,nav=$('seTabs');
    if(!press.held){
      if(Math.hypot(dx,dy)>8){press.moved=true;clearTimeout(press.timer);lastNameTap=null;}
      if(press.moved&&Math.abs(dx)>Math.abs(dy)){nav.scrollLeft=press.scroll-dx;ev.preventDefault();}
      return;
    }
    if(Math.abs(dx)>4||Math.abs(dy)>4)press.moved=true;
    if(!press.moved)return;
    ev.preventDefault();
    const bounds=nav.getBoundingClientRect();
    if(ev.clientX>bounds.right-20)nav.scrollLeft+=16;
    else if(ev.clientX<bounds.left+20)nav.scrollLeft-=16;
    const others=Array.from($('seCustomTabs').querySelectorAll('[data-category]')).filter(node=>node.dataset.category!==press.id);
    const before=others.find(node=>{const rect=node.getBoundingClientRect();return ev.clientX<rect.left+rect.width/2;});
    const order=others.map(node=>node.dataset.category);
    order.splice(before?order.indexOf(before.dataset.category):order.length,0,press.id);
    if(order.length===press.order.length&&signature(tabOrder)!==signature(order)){tabOrder=order;renderTabs();}
  }
  function finishTabPress(ev,cancelled=false){
    const press=tabPress;if(!press||press.pointerId!==ev.pointerId)return;
    clearTimeout(press.timer);
    const order=tabOrder;tabPress=null;tabOrder=null;
    if(press.held||press.moved){suppressTabClick=true;lastNameTap=null;}
    const nav=$('seTabs');
    try{if(nav.hasPointerCapture?.(press.pointerId))nav.releasePointerCapture(press.pointerId);}catch{}
    if(press.held&&!cancelled&&order&&signature(order)!==signature(press.order)){
      try{
        commit(current=>{
          if(signature(current.categories.map(c=>c.id))!==signature(press.order))throw new Error('stale');
          return M.reorderCategories(current,order);
        });
      }catch(error){report(error);}
    }else if(press.held)renderTabs();
  }
  function eventCategoryOptions(value){
    renderTags('seEventCategory',state.categories.map(c=>tag(c.id,c.name)),value||firstCategory()||'');
  }
  function openEventEditor(id=null){
    if(logError)return;
    const record=id?M.eventById(state,id):null;
    if(id&&!record)return toast('stale');
    eventDraft={id,newId:M.makeId('event'),original:signature(basicSnapshot(record)),full:signature(record),categoryId:id?record.categoryId:activeCategoryId,image:record?.poster||'',uploading:false,token:++uploadSequence};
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
    const fields={name:$('seEventName').value,date:$('seEventDate').value,location:$('seEventLocation').value,poster:draft.image,ticket:$('seEventTicket').value,categoryId:draft.id?$('seEventCategory').value:draft.categoryId};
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
    $('seEventMemory').value=record.memory.join('\n');
    message('Summary');$('seSummaryDialog').showModal();
  }
  function closeSummary(){summaryDraft=null;$('seSummaryDialog').close();}
  function saveSummary(ev){
    ev.preventDefault();const draft=summaryDraft;if(!draft)return;
    const fields={note:$('seEventNote').value,memory:splitLines($('seEventMemory').value)};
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
  function groupOptions(){
    if(itemDraft?.type!=='purchase')return;
    const event=M.eventById(state,itemDraft.eventId);
    const source=$('seItemSource').value;
    const groups=[...new Set((event?.purchases||[]).filter(item=>item.source===source&&item.bundle).map(item=>item.bundle))];
    renderTags('seItemBundle',groups.map(value=>tag(value,value)),$('seItemBundle').value);
  }
  function itemOptions(){
    const draft=itemDraft;if(!draft)return;
    const kind=$('seItemKind').value||draft.kind||'consumable',reason=$('seItemReason').value||draft.reason||'other',existing=$('seExisting').value||'';
    renderTags('seItemKind',T.KINDS.map(v=>tag(v,t(v))),kind);
    renderTags('seItemReason',M.REASONS.map(v=>tag(v,t(v))),reason);
    renderTags('seExisting',[tag('',t('newInventory')),...draft.available.map(item=>tag(item.id,[item.name,item.category].filter(Boolean).join(' · ')))],existing);
    $('seExistingField').hidden=draft.type!=='purchase'||!!draft.id||!draft.available.length;
    $('seKindField').hidden=draft.type!=='purchase';$('seReasonField').hidden=draft.type!=='wish';
    $('sePurchaseFields').hidden=draft.type!=='purchase';
    renderTags('seItemSource',M.SOURCES.map(value=>tag(value,t(sourceLabel(value)))),$('seItemSource').value||'bought');groupOptions();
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
    $('seItemKind').value=itemDraft.kind;$('seItemReason').value=itemDraft.reason;$('seExisting').value='';$('seItemSource').value=item?.source||'bought';$('seItemBundle').value=item?.bundle||'';itemOptions();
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
    const fields={name:$('seItemName').value,category:$('seItemCategory').value,kind:$('seItemKind').value,image:draft.image,price:$('seItemPrice').value,note:$('seItemNote').value,reason:$('seItemReason').value,source:$('seItemSource').value,bundle:$('seItemBundle').value.trim()};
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
      const f=folds(draft.eventId);
      f.sections.add(draft.type==='purchase'?'bought':'missed');
      if(draft.type==='purchase'){
        f.closedSources.delete(fields.source);
        if(fields.bundle)f.bundles.add(bundleKey(fields.source,fields.bundle));
      }
      render();closeItem();toast(resultKey);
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
  function toggleFold(eventId,type,key,source){
    if(!M.eventById(state,eventId))return;
    const f=folds(eventId),set=type==='toggle-section'?f.sections:type==='toggle-source'?f.closedSources:f.bundles;
    const value=type==='toggle-bundle'?bundleKey(source,key):key;
    if(set.has(value))set.delete(value);else set.add(value);
    render();
    const focusAction=type==='toggle-section'?'toggle-section':type==='toggle-source'?'toggle-source':'toggle-bundle';
    const button=Array.from($(panelId(eventId))?.querySelectorAll('[data-action]')||[]).find(node=>node.dataset.action===focusAction&&(type==='toggle-section'?node.dataset.section===key:type==='toggle-source'?node.dataset.source===key:node.dataset.source===source&&node.dataset.bundle===key));
    button?.focus({preventScroll:true});
  }
  function onClick(ev){
    const button=ev.target.closest('[data-action]');
    if(arranging&&!ev.target.closest('.se-tabs')){arranging=false;renderTabs();}
    if(!button||button.disabled)return;
    const {action,id,event,form,add,section,source,bundle}=button.dataset;
    if(action!=='category-tab'&&action!=='heading-tap')lastNameTap=null;
    if(syncPending&&mutations.has(action))return toast('syncing');
    if(action==='new-category')openCategoryEditor();
    else if(action==='close-category')closeCategory();
    else if(action==='delete-tab')deleteCategory(id);
    else if(action==='category-tab'){if(!suppressTabClick)nameTap('tab',id);}
    else if(action==='heading-tap')nameTap('heading',activeCategoryId);
    else if(action==='new-event')openEventEditor();
    else if(action==='open-event')toggleEvent(id);
    else if(action==='open-source')openSource(id);
    else if(action==='log')navigate('log',null);
    else if(action==='cart')navigate('cart');
    else if(action==='toggle-section')toggleFold(event,action,section);
    else if(action==='toggle-source')toggleFold(event,action,source);
    else if(action==='toggle-bundle')toggleFold(event,action,bundle,source);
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
    else if(ev.target.id==='seItemSource')groupOptions();
  }
  function languageChange(){
    translate();render();
    if(eventDraft){$('seEventTitle').textContent=t(eventDraft.id?'editEventTitle':'newEventTitle');eventCategoryOptions($('seEventCategory').value);message('Event',$('seEventMessage').dataset.message);}
    if(categoryDraft){categoryEditorLabels(categoryDraft);message('Category',$('seCategoryMessage').dataset.message);}
    if(summaryDraft){$('seSummaryTitle').textContent=t('editSummaryTitle');message('Summary',$('seSummaryMessage').dataset.message);}
    if(itemDraft){$('seItemTitle').textContent=t(itemDraft.type==='purchase'?(itemDraft.id?'editPurchase':'newPurchase'):(itemDraft.id?'editWish':'newWish'));itemOptions();message('Item',$('seItemMessage').dataset.message);}
  }
  function mount(){
    root=$('seRoot');if(!root)return;
    root.innerHTML=markup();translate();
    root.addEventListener('click',onClick);root.addEventListener('change',onChange);
    root.addEventListener('dblclick',onNameEdit);root.addEventListener('keydown',onNameEdit);
    root.addEventListener('contextmenu',event=>{if(event.target.closest?.('[data-action="category-tab"]'))event.preventDefault();});
    root.addEventListener('pointerdown',startTabPress);
    global.addEventListener('pointermove',moveTabPress,{passive:false});
    global.addEventListener('pointerup',finishTabPress);
    global.addEventListener('pointercancel',event=>finishTabPress(event,true));
    global.addEventListener('blur',()=>{if(tabPress)finishTabPress({pointerId:tabPress.pointerId},true);});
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
    if(arranging){arranging=false;renderTabs();return true;}
    if(view==='cart'){navigate('log',activeCategoryId);return true;}
    if(cartOrigin){if(!cartOrigin.wasOpen)expandedIds.delete(cartOrigin.id);if(!cartOrigin.wasWishOpen)folds(cartOrigin.id).sections.delete('missed');navigate('cart',cartOrigin.previousCategoryId);return true;}
    const visible=[...expandedIds].filter(id=>M.eventById(state,id)?.categoryId===activeCategoryId);
    if(visible.length){const id=visible.at(-1);expandedIds.delete(id);render();revealRow(id);return true;}
    if(activeCategoryId!==firstCategory()){navigate('log',firstCategory());return true;}
    return false;
  }
  global.StationeryEventsPage=Object.freeze({refresh,back});
  mount();
})(window);
