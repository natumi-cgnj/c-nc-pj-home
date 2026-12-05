(function(global){
  'use strict';
  const M=global.StationeryEventsModel,T=global.TechoInventoryModel;
  if(!M||!T)return;
  const SIMPLE_ITEMS=T.ARCHIVE==='techo';
  const L={
    home:['← Home','← Home','← Home'],title:['手账活动','手帳・文具イベント','Stationery events'],
    log:['Attended Events','Attended Events','Attended Events'],cart:['暂存购物车','気になるものリスト','Saved for later'],
    newEvent:['+ Event','+ Event','+ Event'],addCartItem:['+ Item','+ Item','+ Item'],
    newCategory:['+ Category','+ Category','+ Category'],categoryName:['分类名','カテゴリ名','Category name'],
    newCategoryTitle:['添加分类','カテゴリを追加','Add category'],editCategoryTitle:['分类签名称','カテゴリ名を編集','Rename category'],
    headingName:['页面标题','ページの見出し','Page title'],editHeadingTitle:['编辑页面标题','見出しを編集','Edit page title'],
    belongsTo:['归属分类','所属カテゴリ','Category'],
    duplicateCategory:['这个分类名已存在','同じカテゴリ名があります','This category name already exists'],
    invalidCategory:['请填写分类名','カテゴリ名を入力してください','Enter a category name'],
    removeCategory:['删除分类','カテゴリを削除','Remove category'],
    deleteCategory:['删除「{name}」？其中的活动记录会移到「{target}」。','「{name}」を削除しますか？記録は「{target}」に移動します。','Remove “{name}”? Its event records will move to “{target}”.'],
    lastCategory:['至少保留一个活动分类','イベントカテゴリは1つ以上必要です','Keep at least one event category'],
    edit:['Edit','Edit','Edit'],back:['← 列表','← 一覧','← List'],
    backCart:['← 暂存','← リスト','← Saved list'],
    eventName:['展会名','イベント名','Event name'],date:['参加日期','参加日','Attended on'],location:['地点','開催場所','Location'],
    poster:['海报','ポスター','Poster'],ticket:['チケット','チケット','チケット'],
    journal:['RECORD&MEMORY','RECORD&MEMORY','RECORD&MEMORY'],
    spend:['物品花销','物品購入額','Item spending'],
    bundle:['合并分组（选填）','まとめるグループ（任意）','Group (optional)'],
    editBundle:['编辑子分组','グループ名を編集','Rename group'],bundleName:['分组名','グループ名','Group name'],
    editBundleGesture:['双击改名','ダブルクリックで名前を変更','Double-click to rename'],
    invalidBundle:['请填写分组名','グループ名を入力してください','Enter a group name'],
    duplicateBundle:['这个分组名已存在','同じグループ名があります','This group name already exists'],
    cartGroup:['CART 分组（选填）','CART グループ（任意）','CART group (optional)'],
    bought:['SHOPPING','SHOPPING','SHOPPING'],missedShort:['WISH LIST','WISH LIST','WISH LIST'],missed:['心动但未入手','気になったもの（未入手）','Liked but not acquired'],
    addBought:['Add shopping item','Add shopping item','Add shopping item'],addMissed:['Add wish list item','Add wish list item','Add wish list item'],
    itemName:['物品名称','アイテム名','Item name'],category:['物品类别','カテゴリ','Category'],kind:['持有方式','保有方法','Management type'],
    stockPage:['库存分页','在庫ページ','Stock page'],stockCollection:['库存栏目','在庫コレクション','Stock collection'],
    consumable:['消耗','消耗','Consume'],counted:['使用','使用','Use'],retained:['留存','保存','Retain'],durable:['持有','保有','Keep'],undecided:['未定','未定','Undecided'],
    existing:['关联已有 Techo 物品','既存の Techo アイテムを関連付ける','Link an existing Techo item'],
    newInventory:['新建 Techo 物品','Techo に新規追加','Create a new Techo item'],
    price:['价格（选填）','価格（任意）','Price (optional)'],reason:['未入手原因','入手しなかった理由','Reason not acquired'],
    expensive:['太贵了','高かった','Too expensive'],'sold-out':['没货了','売り切れ','Sold out'],
    unusable:['用不了','使えない','Cannot use'],hesitated:['犹豫了','迷った','Hesitated'],
    note:['备注','メモ','Notes'],photo:['物品照片（选填）','商品写真（任意）','Item photo (optional)'],
    chooseImage:['选择图片','画像を選ぶ','Choose image'],removeImage:['移除图片','画像を削除','Remove image'],
    addCart:['加入暂存','リストに追加','Save for later'],removeCart:['移出暂存','リストから外す','Remove'],
    saveWish:['种草','気になる','Save'],dropWish:['拔草','リストから外す','Remove'],
    cartDeclined:['不要了','見送り','No longer want'],cartBought:['买到了','購入済み','Bought'],
    noEvents:['暂无活动记录','イベント記録がありません','No attended events yet'],
    noCart:['暂存购物车是空的','気になるものはありません','Nothing saved for later'],
    noMatch:['没有符合条件的记录','該当する記録がありません','No matching records'],
    noBought:['暂无入手记录','入手記録がありません','No acquired items'],
    noMissed:['暂无心动记录','気になったものはありません','No liked items'],
    noSummary:['—','—','—'],
    newEventTitle:['添加展会记录','イベント記録を追加','New event record'],
    editEventTitle:['Edit Event','Edit Event','Edit Event'],
    newPurchase:['记录入手物品','入手品を記録','Record acquired item'],
    editPurchase:['编辑入手记录','入手記録を編集','Edit acquired item'],
    newWish:['记录心动物品','気になったものを記録','Record liked item'],
    editWish:['编辑心动记录','気になったものを編集','Edit liked item'],
    newCartItem:['添加暂存物品','リストに追加','Add item'],editCartItem:['编辑暂存物品','リスト項目を編集','Edit saved item'],
    save:['保存','保存','Save'],cancel:['取消','キャンセル','Cancel'],delete:['删除记录','記録を削除','Delete record'],
    saved:['已保存','保存しました','Saved'],purchased:['已记录并加入 Techo','記録して Techo に追加しました','Recorded and added to Techo'],
    linked:['已关联 Techo 物品','Techo アイテムと関連付けました','Linked to Techo'],addedCart:['已加入暂存','リストに追加しました','Saved for later'],
    removedCart:['已移出暂存','リストから外しました','Removed from saved list'],deleted:['已删除记录','記録を削除しました','Record deleted'],
    uploading:['正在上传图片…','画像をアップロード中…','Uploading image…'],
    uploadFailed:['图片上传失败','画像のアップロードに失敗しました','Image upload failed'],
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
  if(T.ARCHIVE!=='techo'){
    for(const key of Object.keys(L))L[key]=L[key].map(value=>value.replaceAll('Techo',T.TITLE));
    Object.assign(L,{
      title:[T.TITLE+' 活动',T.TITLE+' イベント',T.TITLE+' events'],
      period:['活动期间（选填）','開催期間（任意）','Campaign period (optional)'],
      eventName:['活动名称','イベント名','Event name'],
      newEventTitle:['添加活动记录','イベント記録を追加','New event record'],
      deleteEvent:['删除这个活动记录和对应的暂存条目？'+T.TITLE+' 物品会保留。','イベント記録と対応するリスト項目を削除しますか？'+T.TITLE+' のアイテムは残ります。','Delete this event and its saved-list entries? '+T.TITLE+' items will be kept.'],
      deletePurchase:['删除这条活动入手记录？'+T.TITLE+' 物品会保留。','購入記録を削除しますか？'+T.TITLE+' のアイテムは残ります。','Delete the purchase history? Its '+T.TITLE+' item will be kept.'],
      readError:['无法读取活动记录，请刷新后重试','イベント記録を読み込めません','Could not read the event log']
    });
  }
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
  const imageURL=value=>T.COLLECTION?global.CollectionCatalogModel?.imageURL(value)||'':typeof value==='string'&&(/^https:\/\//i.test(value)||(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)&&value.length<=500000))?value:'';
  const signature=value=>JSON.stringify(value??null);
  const today=()=>{
    const p=new Intl.DateTimeFormat('en',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const get=type=>p.find(part=>part.type===type).value;
    return get('year')+'-'+get('month')+'-'+get('day');
  };
  let root,state=M.empty(),inventory=T.empty(),logError=false,inventoryError=false;
  let syncPending=typeof global.CloudSync?.whenReady==='function';
  const mutations=new Set(['new-category','delete-tab','new-event','edit-event','edit-summary','add-purchase','add-wish','edit-purchase','edit-wish','toggle-cart','add-cart-item','edit-cart-item','resolve-cart']);
  const VIEW_KEY=T.ARCHIVE==='techo'?'stationery_event_view_v2':T.ARCHIVE+'_event_view_v1';
  const viewStores=()=>SIMPLE_ITEMS?[global.sessionStorage,global.localStorage]:[global.sessionStorage];
  const eventVisible=()=>$('viewEvents')?.classList.contains('active');
  function readViewSelection(storage){
    try{
      const saved=JSON.parse(storage?.getItem(VIEW_KEY)||'null');
      if(saved&&['log','cart'].includes(saved.view)&&typeof saved.categoryId==='string')return saved;
    }catch{}
    return null;
  }
  const savedView=viewStores().map(readViewSelection).find(Boolean);
  let restoringView=true;
  let view=savedView?.view||'log',activeCategoryId=savedView?.categoryId||null,cartOrigin=null;
  function rememberView(){
    if(restoringView||syncPending||logError||!M.categoryById(state,activeCategoryId)||SIMPLE_ITEMS&&!eventVisible())return;
    const selection={view,categoryId:activeCategoryId};
    if(SIMPLE_ITEMS){
      if(closedCartGroups.size)selection.closedCartGroups=[...closedCartGroups];
      if(expandedIds.size)selection.expandedEvents=[...expandedIds];
      const eventFolds=[...foldStates].filter(([,folds])=>folds.sections.size||folds.bundles.size);
      if(eventFolds.length)selection.eventFolds=eventFolds.map(([id,folds])=>[id,[...folds.sections],[...folds.bundles]]);
    }
    const value=JSON.stringify(selection);
    for(const storage of viewStores()){
      try{if(storage&&storage.getItem(VIEW_KEY)!==value)storage.setItem(VIEW_KEY,value);}catch{}
    }
  }
  const storedSet=values=>new Set(SIMPLE_ITEMS&&Array.isArray(values)?values.filter(value=>typeof value==='string'):[]);
  const eventFolds=SIMPLE_ITEMS&&Array.isArray(savedView?.eventFolds)?savedView.eventFolds:[];
  const foldStates=new Map(eventFolds
    .filter(entry=>Array.isArray(entry)&&typeof entry[0]==='string')
    .map(([id,sections,bundles])=>[id,{sections:storedSet(sections),bundles:storedSet(bundles)}]));
  const expandedIds=storedSet(savedView?.expandedEvents),closedCartGroups=storedSet(savedView?.closedCartGroups);
  const firstCategory=()=>state.categories[0]?.id;
  const defaultCategory=()=>SIMPLE_ITEMS?state.categories.at(-1)?.id:firstCategory();
  function folds(id){
    if(!foldStates.has(id))foldStates.set(id,{sections:new Set(),bundles:new Set()});
    return foldStates.get(id);
  }
  let arranging=false,tabPress=null,tabOrder=null,lastNameTap=null,suppressTabClick=false,tabsMarkup='';
  let productPress=null,suppressProductClick=false,pendingBundleTap=null;
  let eventDraft=null,summaryDraft=null,itemDraft=null,categoryDraft=null,bundleDraft=null,uploadSequence=0,toastTimer=null;
  const basicSnapshot=record=>record&&({name:record.name,date:record.date,location:record.location,poster:record.poster,ticket:record.ticket||'',categoryId:record.categoryId||null,...(T.COLLECTION?{period:record.period||''}:{})});
  const summarySnapshot=record=>record&&({note:record.note,memory:record.memory});
  const journalText=record=>[record.note,record.memory.join('\n')].filter(Boolean).join('\n\n');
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
        <nav class="se-tabs" id="seTabs" aria-label="Stationery event sections"><button type="button" id="seCartTab" data-action="cart">CART <span class="se-tab-count" id="seCartBadge"></span></button><span id="seCustomTabs" class="se-custom-tabs"></span></nav>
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
            ${SIMPLE_ITEMS?'<div class="se-list-actions"><button class="se-btn primary" type="button" data-action="add-cart-item" data-se-text="addCartItem"></button></div>':''}
          </div>
          <div class="se-item-list${SIMPLE_ITEMS?' se-cart-frames':''}" id="seCartList" data-sort-scope="cart"></div>
        </section>
      </main>
      <div class="se-toast" id="seToast" role="status" hidden></div>
      <dialog class="se-dialog" id="seEventDialog" data-app-back-layer aria-labelledby="seEventTitle">
        <form class="se-form" id="seEventForm" autocomplete="off">
          <div class="se-dialog-header"><h2 id="seEventTitle"></h2><button type="button" class="se-close" data-action="close-event" data-close data-se-aria="cancel">×</button></div>
          <label class="se-label" for="seEventName">${mark('eventName')}</label>
          <input id="seEventName" type="text" maxlength="150" required autofocus>
          <div class="se-fields"><div><label class="se-label" for="seEventDate">${mark('date')}</label><input type="date" id="seEventDate"${T.COLLECTION?'':' required'}></div><div><label class="se-label" for="seEventLocation">${mark('location')}</label><input type="text" id="seEventLocation" maxlength="120"></div></div>
          ${T.COLLECTION?'<label class="se-label" for="seEventPeriod">'+h('period')+'</label><input id="seEventPeriod" type="text" maxlength="100">':''}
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
      ${SIMPLE_ITEMS?`
      <dialog class="se-dialog" id="seBundleDialog" data-app-back-layer aria-labelledby="seBundleTitle">
        <form class="se-form" id="seBundleForm" autocomplete="off">
          <div class="se-dialog-header"><h2 id="seBundleTitle" data-se-text="editBundle"></h2><button type="button" class="se-close" data-action="close-bundle" data-close data-se-aria="cancel">×</button></div>
          <label class="se-label" for="seBundleName">${mark('bundleName')}</label><input id="seBundleName" type="text" maxlength="80" required autofocus>
          <p class="se-msg" id="seBundleMessage" role="alert"></p>
          <div class="se-form-actions"><button type="button" class="se-btn" data-action="close-bundle" data-close data-se-text="cancel"></button><button type="submit" class="se-btn primary" data-se-text="save"></button></div>
        </form>
      </dialog>`:''}
      <dialog class="se-dialog" id="seSummaryDialog" data-app-back-layer aria-labelledby="seSummaryTitle">
        <form class="se-form" id="seSummaryForm" autocomplete="off">
          <div class="se-dialog-header"><h2 id="seSummaryTitle"></h2><button type="button" class="se-close" data-action="close-summary" data-close data-se-aria="cancel">×</button></div>
          <textarea id="seEventNote" rows="8" aria-labelledby="seSummaryTitle"></textarea>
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
          ${SIMPLE_ITEMS?'':`<label class="se-label" for="seItemCategory">${mark('category')}</label><input id="seItemCategory" type="text" maxlength="60"><div class="techo-tags" id="seItemCategoryTags" role="group"></div>`}
          <div id="seKindField"><div class="se-label">${mark('kind')}</div>${fieldTags('seItemKind')}</div>
          ${SIMPLE_ITEMS?`<div id="seStockPlacementField" hidden><div class="se-label">${mark('stockPage')}</div>${fieldTags('seItemStockPage',true)}<div class="se-label">${mark('stockCollection')}</div>${fieldTags('seItemStockGroup',true)}</div>`:''}
          <div id="sePurchaseFields" hidden><label class="se-label" for="seItemBundle">${mark('bundle')}</label><input id="seItemBundle" type="text" maxlength="80"><div class="techo-tags" id="seItemBundleTags" role="group"></div></div>
          <div id="seCartGroupField" hidden><label class="se-label" for="seItemCartGroup">${mark('cartGroup')}</label><input id="seItemCartGroup" type="text" maxlength="80"><div class="techo-tags" id="seItemCartGroupTags" role="group"></div></div>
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
    const date=T.COLLECTION?(event.period?e(event.period):formatDate(event.date)):formatDate(event.date);
    return `<span class="se-event-info">${date?'<span class="se-event-date">'+date+'</span>':''}<strong class="se-event-name">${e(event.name)}</strong>${event.location?'<span class="se-event-location">'+e(event.location)+'</span>':''}${!T.COLLECTION||event.ticket?'<span class="se-event-ticket"><span>'+h('ticket')+'</span><span class="se-ticket-amount">'+e(ticketAmount(event.ticket))+'</span></span>':''}</span>`;
  }
  function totalAmount(total){
    return total.unknown&&!total.known?'—':'¥'+total.amount.toLocaleString('ja-JP')+(total.unknown?'+':'');
  }
  function eventSpend(event){
    const spending=M.eventSpending(event);if(T.COLLECTION&&!spending.known)return '';
    const amount=totalAmount(spending);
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
    return '<span class="se-item-media" aria-hidden="true">'+(url?'<img loading="lazy" draggable="false" alt="" src="'+e(url)+'">':e(Array.from(item.name)[0]))+'</span>';
  }
  function itemMeta(item,includeKind=false){return [SIMPLE_ITEMS?'':item.category,includeKind?t(item.kind):'',item.note].filter(Boolean).map(e).join(' · ');}
  const sortAttrs=(scope,eventId='',group='')=>` data-sort-scope="${e(scope)}" data-sort-event="${e(eventId)}" data-sort-group="${e(group)}"`;
  const sortKeyAttr=key=>' data-sort-key="'+e(key)+'"';
  function purchasedRow(record,event){
    const item=SIMPLE_ITEMS?M.currentPurchase(record,inventoryError?null:inventory):record;
    return `<div class="se-item-row"${sortKeyAttr(M.itemSortKey(item.id))}><button class="se-row-main" type="button" data-sort-handle data-action="edit-purchase" data-event="${e(event.id)}" data-id="${e(item.id)}">${media(item)}<span class="se-row-text"><strong class="se-row-name">${e(item.name)}</strong><span class="se-row-meta">${itemMeta(item,true)}</span></span></button><span class="se-row-price" data-sort-handle>${e(ticketAmount(item.price))}</span></div>`;
  }
  function cartButton(item,event,inCart){
    const saved=M.isInCart(state,event.id,item.id);
    if(saved&&!inCart&&!SIMPLE_ITEMS)return '';
    const style=SIMPLE_ITEMS?'techo-tag iv-state-tag':`se-mini ${saved?'remove':'saved'}`;
    const label=SIMPLE_ITEMS?(saved?'dropWish':'saveWish'):(saved?'removeCart':'addCart');
    return `<button class="${style}" type="button" data-action="toggle-cart" data-event="${e(event.id)}" data-id="${e(item.id)}" data-add="${!saved}" aria-pressed="${saved}">${h(label)}</button>`;
  }
  const outcomeLabel=outcome=>outcome==='bought'?'cartBought':'cartDeclined';
  function cartActions(eventId,item){
    const attrs=`data-event="${e(eventId)}" data-id="${e(item.id)}"`;
    return M.CART_OUTCOMES.map(outcome=>`<button class="se-mini ${outcome==='bought'?'saved':'remove'}" type="button" data-action="resolve-cart" ${attrs} data-outcome="${outcome}">${h(outcomeLabel(outcome))}</button>`).join('');
  }
  function wishRow(item,event,inCart=false){
    const eventId=event?.id||'',inlineToggle=SIMPLE_ITEMS&&!inCart;
    const meta=itemMeta(item),reason=M.REASONS.includes(item.reason)?'<span class="se-reason">'+h(item.reason)+'</span>':'';
    const outcome=!inCart&&item.cartOutcome?'<span class="se-cart-outcome">'+h(outcomeLabel(item.cartOutcome))+'</span>':'';
    const contents=`${media(item)}<span class="se-row-text"><strong class="se-row-name">${e(item.name)}</strong><span class="se-row-meta">${[reason,meta,outcome].filter(Boolean).join(' · ')}</span></span>`;
    const source=inCart&&event?`<button class="se-cart-source" type="button" data-action="open-source" data-id="${e(eventId)}">${formatDate(event.date)} · ${e(event.name)}</button>`:'';
    const links=inlineToggle?'':source+(SIMPLE_ITEMS?cartActions(eventId,item):cartButton(item,event,inCart));
    const price=`<span class="se-row-price${inlineToggle?' iv-stock-item-price':''}" data-sort-handle>${e(ticketAmount(item.price))}</span>`;
    const right=inlineToggle?'<div class="iv-row-actions iv-stock-row-actions">'+cartButton(item,event,inCart)+price+'</div>':price;
    return `<div class="se-item-row${inCart?' se-cart-row':''}"${sortKeyAttr(inCart?M.cartSortKey(eventId,item.id):M.itemSortKey(item.id))}><div class="se-wish-content"><button type="button" class="se-row-main" data-sort-handle data-action="${event?'edit-wish':'edit-cart-item'}" data-event="${e(eventId)}" data-id="${e(item.id)}">${contents}</button>${links?'<div class="se-wish-links">'+links+'</div>':''}</div>${right}</div>`;
  }
  const foldId=(...parts)=>'seFold-'+encodeURIComponent(JSON.stringify(parts));
  function acquisitionRows(event){
    return M.purchaseGroups(event).map(block=>{
      if(!block.group)return purchasedRow(block.rows[0],event);
      const group=block.group,items=block.rows,open=folds(event.id).bundles.has(group),id=foldId('bundle',event.id,group);
      const editAttrs=SIMPLE_ITEMS?` title="${h('editBundleGesture')}" aria-keyshortcuts="F2"`:'';
      return `<div class="se-purchase-bundle"${sortKeyAttr(block.key)}><button type="button" class="se-bundle-toggle" data-sort-handle data-action="toggle-bundle" data-event="${e(event.id)}" data-bundle="${e(group)}" aria-expanded="${open}" aria-controls="${e(id)}"${editAttrs}><span>${e(group)}</span><span class="se-row-price">${e(totalAmount(M.spending(items)))}</span></button><div class="se-bundle-items" id="${e(id)}"${sortAttrs('purchase-group',event.id,group)}${open?'':' hidden'}>${open?items.map(item=>purchasedRow(item,event)).join(''):''}</div></div>`;
    }).join('');
  }
  function acquisitions(event){
    return '<div class="se-item-list"'+sortAttrs('purchase',event.id)+'>'+(event.purchases.length?acquisitionRows(event):empty('noBought',true))+'</div>';
  }
  function foldSection(event,key,title,action,actionLabel,body,add=true){
    const open=folds(event.id).sections.has(key),id=foldId('section',event.id,key);
    const control=add?`<button class="se-btn se-section-add" type="button" data-action="${action}" data-event="${e(event.id)}" aria-label="${h(actionLabel)}">+</button>`:`<button class="se-btn se-section-edit" type="button" data-action="${action}" data-event="${e(event.id)}">${h(actionLabel)}</button>`;
    return `<section class="se-section se-fold-section"><div class="se-section-head"><h3 class="se-section-title"><button type="button" class="se-fold-toggle" data-action="toggle-section" data-event="${e(event.id)}" data-section="${e(key)}" aria-expanded="${open}" aria-controls="${e(id)}">${h(title)}</button></h3>${control}</div><div class="se-section-body" id="${e(id)}"${open?'':' hidden'}>${open?body():''}</div></section>`;
  }
  function renderLog(){
    if(logError){$('seLogCount').textContent='';$('seLogList').innerHTML=empty('readError');return;}
    const events=M.eventsInCategory(state,activeCategoryId);
    $('seLogCount').textContent=t('eventCount',{n:events.length});
    $('seLogList').innerHTML=events.length?events.map(listCard).join(''):empty('noEvents');
  }
  function renderCart(){
    if(logError){$('seCartCount').textContent='';$('seCartList').innerHTML=empty('readError');return;}
    const blocks=M.cartGroups(state);
    $('seCartCount').textContent=t('itemCount',{n:state.cart.length});
    $('seCartList').innerHTML=blocks.length?blocks.map(block=>{
      if(!block.group){const {event,wish}=block.rows[0];return wishRow(wish,event,true);}
      const group=block.group,open=!closedCartGroups.has(group),id=foldId('cart-group',group);
      return `<div class="se-purchase-bundle se-cart-group"${sortKeyAttr(block.key)}><button type="button" class="se-bundle-toggle" data-sort-handle data-action="toggle-cart-group" data-bundle="${e(group)}" aria-expanded="${open}" aria-controls="${e(id)}"><span>${e(group)}</span></button><div class="se-bundle-items" id="${e(id)}"${sortAttrs('cart-group','',group)}${open?'':' hidden'}>${open?block.rows.map(({event,wish})=>wishRow(wish,event,true)).join(''):''}</div></div>`;
    }).join(''):empty('noCart');
  }
  function renderJournal(event){
    const text=journalText(event);
    return text?'<p class="se-event-note">'+e(text)+'</p>':empty('noSummary',true);
  }
  function renderExpanded(event){
    return `
      <div class="se-expanded-tools"><button type="button" class="se-btn" data-action="edit-event" data-event="${e(event.id)}">${h('editEventTitle')}</button></div>
      ${T.COLLECTION&&global.CollectionCatalogPage?global.CollectionCatalogPage.render('event',event.id,event.catalogGroups,inventoryError?null:inventory):''}
      ${foldSection(event,'bought','bought','add-purchase','addBought',()=>acquisitions(event))}
      ${foldSection(event,'missed','missedShort','add-wish','addMissed',()=>'<div class="se-item-list"'+sortAttrs('wish',event.id)+'>'+(event.missed.length?event.missed.map(item=>wishRow(item,event)).join(''):empty('noMissed',true))+'</div>')}
      ${foldSection(event,'journal','journal','edit-summary','edit',()=>renderJournal(event),false)}`;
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
    clearBundleTap();
    if(productPress)clearProductPress();
    if(!M.categoryById(state,activeCategoryId))activeCategoryId=defaultCategory();
    const activeCategory=M.categoryById(state,activeCategoryId);
    if(!SIMPLE_ITEMS||!syncPending&&!logError){
      for(const id of expandedIds)if(!M.eventById(state,id))expandedIds.delete(id);
      for(const id of foldStates.keys())if(!M.eventById(state,id))foldStates.delete(id);
    }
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
    rememberView();global.CollectionCatalogPage?.restoreScroll();
  }
  function navigate(next,categoryId=activeCategoryId){
    restoringView=false;view=next;activeCategoryId=categoryId||defaultCategory();cartOrigin=null;arranging=false;render();
    if(next==='cart')$('seTabs').scrollLeft=0;
    else if(SIMPLE_ITEMS)global.revealTechoSubpage?.($('seTabs'));
    global.scrollTo(0,0);
  }
  function openCart(){
    if(view==='cart')return false;
    navigate('cart');return true;
  }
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
    restoringView=false;activeCategoryId=record.categoryId;expandedIds.add(id);folds(id).sections.add('missed');view='log';render();revealRow(id);
  }
  function refresh(){
    try{state=M.read(global.localStorage);logError=false;}catch(error){logError=true;console.warn('Stationery event log read failed',error);}
    try{inventory=T.read(global.localStorage);inventoryError=false;}catch(error){inventoryError=true;console.warn('Techo read failed',error);}
    const restore=!logError&&restoringView,previousCategory=activeCategoryId;
    if(restore){
      activeCategoryId=M.categoryById(state,savedView?.categoryId)?savedView.categoryId:defaultCategory();
      view=savedView?.view||'log';
      if(!syncPending&&(!SIMPLE_ITEMS||eventVisible()))restoringView=false;
    }
    render();
    if(SIMPLE_ITEMS&&eventVisible()&&(restore||previousCategory!==activeCategoryId))global.revealTechoSubpage?.($('seTabs'));
  }
  function commit(change,afterSave){
    const current=M.read(global.localStorage),next=change(current);
    global.localStorage.setItem(M.KEY,JSON.stringify(next));state=next;logError=false;
    afterSave?.();render();return next;
  }
  function toast(key){
    const node=$('seToast');node.textContent=t(key);node.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{node.hidden=true;},2200);
  }
  function message(prefix,key='',detail=''){const node=$('se'+prefix+'Message');node.textContent=key?t(key)+(detail?' · '+detail:''):'';node.dataset.message=key;node.dataset.detail=detail;}
  function uploadDetail(error){return global.CloudinaryAssets?.describeError?.(error,global.AppLanguage?.uiLanguage||'zh')||String(error?.message||error||'').slice(0,300);}
  function errorKey(error){
    if(error?.message==='duplicate-inventory-link')return 'duplicateLink';
    if(error?.message==='invalid-date')return 'invalidDate';
    if(error?.message==='duplicate-category')return 'duplicateCategory';
    if(error?.message==='invalid-category')return 'invalidCategory';
    if(error?.message==='duplicate-bundle')return 'duplicateBundle';
    if(error?.message==='invalid-bundle')return 'invalidBundle';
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
      message(prefix,'uploadFailed',uploadDetail(error));console.warn('Stationery image upload failed',error);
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
      if(wasActive)navigate('log',defaultCategory());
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
    const node=ev.target.closest?.('[data-action="category-tab"],#seLogHeading,[data-action="toggle-bundle"]');
    if(!node||(ev.type==='keydown'&&ev.key!=='F2'))return;
    if(node.dataset.action==='toggle-bundle'){
      if(!SIMPLE_ITEMS||suppressProductClick||productPress?.held)return;
      ev.preventDefault();clearBundleTap();openBundleEditor(node.dataset.event,node.dataset.bundle);return;
    }
    if(suppressTabClick)return;
    ev.preventDefault();lastNameTap=null;
    openCategoryEditor(node.dataset.action==='category-tab'?node.dataset.id:activeCategoryId,node.dataset.action==='category-tab'?'tab':'heading');
  }
  function startTabPress(ev){
    if(!tabPress)suppressTabClick=false;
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
    $('seEventName').value=record?.name||'';$('seEventDate').max=today();$('seEventDate').value=T.COLLECTION&&record?record.date:record?.date||today();
    if(T.COLLECTION)$('seEventPeriod').value=record?.period||'';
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
    if(T.COLLECTION)fields.period=$('seEventPeriod').value;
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
    $('seSummaryTitle').textContent=t('journal');
    $('seEventNote').value=journalText(record);
    message('Summary');$('seSummaryDialog').showModal();
  }
  function closeSummary(){summaryDraft=null;$('seSummaryDialog').close();}
  function saveSummary(ev){
    ev.preventDefault();const draft=summaryDraft;if(!draft)return;
    // Consolidate the previous RECORD and MEMORY into the same multiline note.
    const fields={note:$('seEventNote').value,memory:[]};
    try{
      commit(current=>{
        const existing=M.eventById(current,draft.id);
        if(!existing||signature(summarySnapshot(existing))!==draft.original)throw new Error('stale');
        return M.updateEvent(current,draft.id,fields);
      });
      folds(draft.id).sections.add('journal');render();closeSummary();toast('saved');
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
    const groups=[...new Set((event?.purchases||[]).map(item=>item.bundle).filter(Boolean))];
    renderTags('seItemBundle',groups.map(value=>tag(value,value)),$('seItemBundle').value);
  }
  function stockPlacementOptions(){
    if(!SIMPLE_ITEMS||!itemDraft)return;
    const show=itemDraft.type==='purchase'&&!itemDraft.id&&!$('seExisting').value;
    $('seStockPlacementField').hidden=!show;
    if(!show)return;
    let storedPage='';try{storedPage=global.sessionStorage?.getItem('techo_stock_page_v1')||global.localStorage.getItem('techo_stock_page_v1')||'';}catch{}
    const page=T.pageById(inventory,'stock',$('seItemStockPage').value)||T.pageById(inventory,'stock',storedPage)||T.pages(inventory,'stock')[0];
    renderTags('seItemStockPage',T.pages(inventory,'stock').map(entry=>tag(entry.id,entry.name)),page.id);
    const groups=T.stockGroupsInPage(inventory,page.id),selected=$('seItemStockGroup').value,fallback=groups.find(group=>group.name==='Uncategorized');
    renderTags('seItemStockGroup',[...(fallback?[]:[tag('','Uncategorized')]),...groups.map(group=>tag(group.id,group.name))],groups.some(group=>group.id===selected)?selected:fallback?.id||'');
  }
  function itemOptions(){
    const draft=itemDraft;if(!draft)return;
    const kind=$('seItemKind').value||draft.kind,reason=$('seItemReason').value||draft.reason||'other',existing=$('seExisting').value||'';
    renderTags('seItemKind',T.KINDS.map(v=>tag(v,t(v))),kind);
    renderTags('seItemReason',M.REASONS.map(v=>tag(v,t(v))),reason);
    renderTags('seExisting',[tag('',t('newInventory')),...draft.available.map(item=>tag(item.id,[item.name,SIMPLE_ITEMS?T.stockGroupById(inventory,item.stockGroupId)?.name:item.category].filter(Boolean).join(' · ')))],existing);
    $('seExistingField').hidden=draft.type!=='purchase'||!!draft.id||!draft.available.length;
    $('seKindField').hidden=draft.type!=='purchase';$('seReasonField').hidden=draft.type!=='wish';
    $('sePurchaseFields').hidden=draft.type!=='purchase';$('seCartGroupField').hidden=draft.type==='purchase';
    groupOptions();stockPlacementOptions();
    if(draft.type!=='purchase'){
      const items=[...state.events.flatMap(event=>event.missed),...(state.directCartItems||[])];
      const groups=[...new Set(items.map(M.cartGroupName).filter(Boolean))];
      renderTags('seItemCartGroup',groups.map(value=>tag(value,value)),$('seItemCartGroup').value);
    }
    if(!SIMPLE_ITEMS){
      const categories=[...new Set([...T.categories(inventory),...state.events.flatMap(event=>[...event.purchases,...event.missed].map(item=>item.category)).filter(Boolean)])].sort();
      renderTags('seItemCategory',categories.map(value=>tag(value,value)),$('seItemCategory').value);
    }
  }
  const itemTitles={purchase:['newPurchase','editPurchase'],wish:['newWish','editWish'],cart:['newCartItem','editCartItem']};
  const itemTitle=draft=>t(itemTitles[draft.type][draft.id?1:0]);
  function openItemEditor(type,ownerId,id=null){
    if(logError)return;
    if(type==='cart'){
      if(!SIMPLE_ITEMS)return;
      if(id&&!M.isInCart(state,'',id))return toast('stale');
    }else if(!M.eventById(state,ownerId))return;
    if(type==='purchase'&&(!id||SIMPLE_ITEMS)&&inventoryError)return toast('inventoryError');
    const record=id?(type==='purchase'?M.purchaseById(state,ownerId,id):M.cartItemById(state,ownerId,id)):null;
    const item=SIMPLE_ITEMS&&type==='purchase'?M.currentPurchase(record,inventory):record;
    if(id&&!item)return toast('stale');
    const linked=M.linkedInventoryIds(state);
    if(T.COLLECTION)for(const group of inventory.groups)for(const record of global.CollectionCatalogModel.links(group.catalogGroups))linked.add(record.inventoryId);
    itemDraft={type,eventId:ownerId,id,newId:M.makeId(type),inventoryId:M.makeId('event_item'),original:signature(record),category:item?.category||'',kind:item?.kind||T.DEFAULT_KIND,reason:item?.reason||'other',image:item?.image||'',uploading:false,token:++uploadSequence,available:type==='purchase'&&!id?inventory.items.filter(item=>!linked.has(item.id)).map(item=>({...item})):[]};
    if(SIMPLE_ITEMS&&type==='purchase'&&id)itemDraft.originalPurchase=signature(item);
    $('seItemTitle').textContent=itemTitle(itemDraft);
    $('seItemName').value=item?.name||'';if(!SIMPLE_ITEMS)$('seItemCategory').value=item?.category||'';$('seItemPrice').value=item?.price||'';$('seItemNote').value=item?.note||'';
    $('seItemKind').value=itemDraft.kind;$('seItemReason').value=itemDraft.reason;$('seExisting').value='';$('seItemBundle').value=item?.bundle||'';$('seItemCartGroup').value=(SIMPLE_ITEMS?M.cartGroupName(item):item?.cartGroup)||'';
    if(SIMPLE_ITEMS){$('seItemStockPage').value='';$('seItemStockGroup').value='';}
    itemOptions();
    $('seItemFile').value='';$('seDeleteItem').hidden=!id||type==='cart';message('Item');photoControls('Item');$('seItemDialog').showModal();
  }
  function selectExisting(){
    const draft=itemDraft;if(!draft||draft.id)return;
    const existing=draft.available.find(item=>item.id===$('seExisting').value);
    if(!existing){itemOptions();return;}
    draft.token=++uploadSequence;draft.uploading=false;draft.image=existing.image;$('seItemFile').value='';
    $('seItemName').value=existing.name;draft.category=existing.category||'';if(!SIMPLE_ITEMS)$('seItemCategory').value=existing.category;$('seItemKind').value=existing.kind;$('seItemNote').value=existing.note;itemOptions();
    message('Item');photoControls('Item');
  }
  function closeItem(){++uploadSequence;itemDraft=null;$('seItemDialog').close();}
  function saveItem(ev){
    ev.preventDefault();const draft=itemDraft;if(!draft)return;
    if(draft.uploading)return message('Item','waitUpload');
    const fields={name:$('seItemName').value,category:SIMPLE_ITEMS?draft.category:$('seItemCategory').value,kind:$('seItemKind').value,image:draft.image,price:$('seItemPrice').value,note:$('seItemNote').value,reason:$('seItemReason').value,bundle:$('seItemBundle').value.trim(),cartGroup:$('seItemCartGroup').value.trim()};
    if(SIMPLE_ITEMS&&draft.type==='wish')fields.cartGroupExplicit=true;
    if(SIMPLE_ITEMS&&draft.type==='purchase'&&!draft.id&&!$('seExisting').value){
      fields.stockPageId=$('seItemStockPage').value;fields.stockGroupId=$('seItemStockGroup').value||null;
    }
    if(!fields.name.trim())return $('seItemName').focus();
    try{
      if(draft.type==='cart'){
        commit(current=>{
          if(!draft.id)return M.addCartItem(current,fields,draft.newId);
          if(signature(M.cartItemById(current,'',draft.id))!==draft.original)throw new Error('stale');
          return M.updateCartItem(current,draft.id,fields);
        });
        closedCartGroups.delete(fields.cartGroup);render();closeItem();toast(draft.id?'saved':'addedCart');return;
      }
      let resultKey='saved';
      if(draft.type==='purchase'&&!draft.id){
        if(inventoryError)return message('Item','inventoryError');
        const existingItemId=$('seExisting').value||null;
        const expectedItem=SIMPLE_ITEMS&&existingItemId?signature(draft.available.find(item=>item.id===existingItemId)):undefined;
        const result=M.saveNewPurchase(global.localStorage,draft.eventId,fields,{id:draft.newId,inventoryId:draft.inventoryId,existingItemId,expectedItem});
        state=result.state;inventory=result.inventory;inventoryError=false;render();
        resultKey=result.created?'purchased':'linked';
      }else if(SIMPLE_ITEMS&&draft.type==='purchase'){
        const result=M.savePurchaseEdit(global.localStorage,draft.eventId,draft.id,fields,draft.originalPurchase);
        state=result.state;inventory=result.inventory;inventoryError=false;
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
      if(draft.type==='purchase'&&fields.bundle)f.bundles.add(fields.bundle);
      if(draft.type==='wish')closedCartGroups.delete(M.cartGroupName(fields));
      render();closeItem();toast(resultKey);
    }catch(error){report(error,'Item');}
  }
  function deleteItem(){
    const draft=itemDraft;if(!draft?.id||draft.type==='cart'||!global.confirm(t(draft.type==='purchase'?'deletePurchase':'deleteWish')))return;
    try{
      commit(current=>{
        const existing=draft.type==='purchase'?M.purchaseById(current,draft.eventId,draft.id):M.wishById(current,draft.eventId,draft.id);
        if(signature(existing)!==draft.original)throw new Error('stale');
        return draft.type==='purchase'?M.removePurchase(current,draft.eventId,draft.id):M.removeWish(current,draft.eventId,draft.id);
      });
      closeItem();toast('deleted');
    }catch(error){report(error,'Item');}
  }
  const bundleMemberIds=(log,eventId,group)=>(M.eventById(log,eventId)?.purchases||[]).filter(item=>item.bundle===group).map(item=>item.id).sort();
  function openBundleEditor(eventId,group){
    if(syncPending)return toast('syncing');
    if(logError||bundleDraft)return;
    const members=bundleMemberIds(state,eventId,group);
    if(!group||!members.length)return toast('stale');
    bundleDraft={eventId,group,original:signature(members)};
    const input=$('seBundleName');
    input.value=group;message('Bundle');$('seBundleDialog').showModal();input.select?.();
  }
  function closeBundleEditor(){bundleDraft=null;$('seBundleDialog').close();}
  function saveBundleEditor(ev){
    ev.preventDefault();
    const draft=bundleDraft;if(!draft)return;
    const name=$('seBundleName').value.trim();
    if(!name)return message('Bundle','invalidBundle');
    const {eventId,group,original}=draft;
    try{
      commit(current=>{
        if(signature(bundleMemberIds(current,eventId,group))!==original)throw new Error('stale');
        return M.renamePurchaseBundle(current,eventId,group,name);
      },()=>{
        const bundles=folds(eventId).bundles;
        if(bundles.delete(group))bundles.add(name);
      });
      closeBundleEditor();focusFold(eventId,'toggle-bundle',name);toast('saved');
    }catch(error){report(error,'Bundle');}
  }
  function clearBundleTap(){
    const previous=pendingBundleTap;
    if(previous)clearTimeout(previous.timer);
    pendingBundleTap=null;
    return previous;
  }
  function tapBundle(eventId,group,pointerClick){
    const previous=clearBundleTap();
    if(pointerClick&&previous?.eventId===eventId&&previous.group===group){
      openBundleEditor(eventId,group);return;
    }
    if(previous)toggleFold(previous.eventId,'toggle-bundle',previous.group);
    if(!pointerClick){toggleFold(eventId,'toggle-bundle',group);return;}
    // Keep the title in place between the two clicks or taps.
    pendingBundleTap={eventId,group,timer:setTimeout(()=>toggleFold(eventId,'toggle-bundle',group),400)};
  }
  function focusFold(eventId,type,key){
    const button=Array.from($(panelId(eventId))?.querySelectorAll('[data-action]')||[]).find(node=>node.dataset.action===type&&(type==='toggle-section'?node.dataset.section===key:node.dataset.bundle===key));
    button?.focus({preventScroll:true});
  }
  function toggleFold(eventId,type,key){
    if(!M.eventById(state,eventId))return;
    const f=folds(eventId),set=type==='toggle-section'?f.sections:f.bundles;
    if(set.has(key))set.delete(key);else set.add(key);
    render();
    focusFold(eventId,type,key);
  }
  const sortChildren=list=>Array.from(list.children||[]).filter(node=>typeof node.dataset?.sortKey==='string');
  const displayedSortKeys=list=>sortChildren(list).map(node=>node.dataset.sortKey);
  function reorderProductAt(press,y){
    const others=sortChildren(press.list).filter(node=>node!==press.row);
    const before=others.find(node=>{const rect=node.getBoundingClientRect();return y<rect.top+rect.height/2;})||null;
    const order=others.map(node=>node.dataset.sortKey);
    order.splice(before?order.indexOf(before.dataset.sortKey):order.length,0,press.row.dataset.sortKey);
    if(signature(order)!==signature(displayedSortKeys(press.list)))press.list.insertBefore(press.row,before);
  }
  function productAutoScroll(press){
    if(productPress!==press||!press.held)return;
    const height=global.innerHeight||0,y=press.lastY,edge=64;
    if(press.moved&&height&&global.scrollBy){
      const navBottom=root.querySelector?.('.se-subnav')?.getBoundingClientRect?.()?.bottom||0;
      const topEdge=Math.max(edge,Math.min(height/3,navBottom+24));
      const delta=y<topEdge?-Math.ceil((topEdge-y)/5):y>height-edge?Math.ceil((y-height+edge)/5):0;
      if(delta){global.scrollBy(0,Math.max(-18,Math.min(18,delta)));reorderProductAt(press,y);}
    }
    if(global.requestAnimationFrame)press.frame=global.requestAnimationFrame(()=>productAutoScroll(press));
  }
  function beginProductPress(target,kind,id,x,y){
    if(productPress||syncPending||logError)return;
    const handle=target.closest?.('[data-sort-handle]'),row=handle?.closest?.('[data-sort-key]'),list=row?.parentElement;
    if(!row||!list?.dataset?.sortScope)return;
    const spec={scope:list.dataset.sortScope,eventId:list.dataset.sortEvent||'',group:list.dataset.sortGroup||''};
    let expected;
    try{expected=M.sortKeys(state,spec);}catch{return;}
    if(expected.length<2||signature(displayedSortKeys(list))!==signature(expected))return;
    const press=productPress={kind,id,row,list,spec,expected,startX:x,startY:y,lastY:y,held:false,moved:false};
    press.timer=setTimeout(()=>{
      if(productPress!==press||list.isConnected===false)return;
      press.held=true;row.classList.toggle('se-sort-dragging',true);root.classList.toggle('se-sorting-products',true);
      if(kind==='pointer'){try{root.setPointerCapture?.(id);}catch{}}
      productAutoScroll(press);
    },460);
  }
  function clearProductPress(){
    const press=productPress;if(!press)return null;
    productPress=null;clearTimeout(press.timer);
    if(press.frame!==undefined)global.cancelAnimationFrame?.(press.frame);
    if(press.held){
      suppressProductClick=true;press.row.classList.toggle('se-sort-dragging',false);root.classList.toggle('se-sorting-products',false);
      if(press.kind==='pointer'){try{if(root.hasPointerCapture?.(press.id))root.releasePointerCapture(press.id);}catch{}}
    }
    return press;
  }
  function moveProductPress(kind,id,x,y,ev){
    const press=productPress;if(!press||press.kind!==kind||press.id!==id)return;
    const distance=Math.hypot(x-press.startX,y-press.startY);
    if(!press.held){if(distance>8)clearProductPress();return;}
    if(kind==='touch'&&ev.cancelable===false){finishProductPress(kind,id,true);return;}
    ev.preventDefault();press.lastY=y;
    if(distance>4)press.moved=true;
    if(press.moved)reorderProductAt(press,y);
  }
  function finishProductPress(kind,id,cancelled=false){
    const press=productPress;if(!press||press.kind!==kind||press.id!==id)return;
    const order=displayedSortKeys(press.list),changed=signature(order)!==signature(press.expected);
    clearProductPress();
    if(!press.held||!changed)return;
    if(cancelled||press.list.isConnected===false){render();return;}
    try{commit(current=>M.reorderItems(current,press.spec,order,press.expected));}catch(error){report(error);}
  }
  function startProductPointer(ev){
    if(!productPress)suppressProductClick=false;
    if(ev.pointerType==='touch'||ev.button!==0)return;
    beginProductPress(ev.target,'pointer',ev.pointerId,ev.clientX,ev.clientY);
  }
  function startProductTouch(ev){
    if(!productPress)suppressProductClick=false;
    if(ev.touches.length!==1){if(productPress?.kind==='touch')finishProductPress('touch',productPress.id,true);return;}
    const point=ev.touches[0];
    beginProductPress(ev.target,'touch',point.identifier,point.clientX,point.clientY);
  }
  function moveProductTouch(ev){
    const press=productPress;if(press?.kind!=='touch')return;
    if(ev.touches.length!==1){finishProductPress('touch',press.id,true);return;}
    const point=Array.from(ev.touches).find(t=>t.identifier===press.id);
    if(point)moveProductPress('touch',point.identifier,point.clientX,point.clientY,ev);
  }
  function finishProductTouch(ev,cancelled=false){
    const press=productPress;if(press?.kind!=='touch')return;
    if(!cancelled&&!Array.from(ev.changedTouches||[]).some(t=>t.identifier===press.id))return;
    if(press.held&&ev.cancelable)ev.preventDefault();
    finishProductPress('touch',press.id,cancelled);
  }
  function settleTabArrangement(ev){
    if(!arranging||tabPress||suppressTabClick)return;
    const action=ev.target?.closest?.('[data-action]')?.dataset?.action;
    if(action==='category-tab'||action==='delete-tab')return;
    arranging=false;lastNameTap=null;renderTabs();
  }
  function onClick(ev){
    if(suppressProductClick){suppressProductClick=false;ev.preventDefault();return;}
    settleTabArrangement(ev);
    const button=ev.target.closest('[data-action]');
    if(!button||button.disabled)return;
    const {action,id,event,form,add,section,bundle,outcome}=button.dataset;
    if(action!=='category-tab'&&action!=='heading-tap')lastNameTap=null;
    if(action!=='toggle-bundle')clearBundleTap();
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
    else if(action==='cart')openCart();
    else if(action==='toggle-section')toggleFold(event,action,section);
    else if(action==='toggle-bundle'){
      if(SIMPLE_ITEMS)tapBundle(event,bundle,ev.detail>0);else toggleFold(event,action,bundle);
    }
    else if(action==='toggle-cart-group'){
      if(closedCartGroups.has(bundle))closedCartGroups.delete(bundle);else closedCartGroups.add(bundle);
      render();
      const toggles=$('seCartList').querySelectorAll('[data-action="toggle-cart-group"]');
      Array.from(toggles).find(node=>node.dataset.bundle===bundle)?.focus({preventScroll:true});
    }
    else if(action==='edit-event')openEventEditor(event);
    else if(action==='edit-summary')openSummaryEditor(event);
    else if(action==='add-purchase')openItemEditor('purchase',event);
    else if(action==='add-wish')openItemEditor('wish',event);
    else if(action==='add-cart-item')openItemEditor('cart','');
    else if(action==='edit-cart-item')openItemEditor('cart','',id);
    else if(action==='edit-purchase')openItemEditor('purchase',event,id);
    else if(action==='edit-wish')openItemEditor('wish',event,id);
    else if(action==='close-event')closeEvent();
    else if(action==='close-bundle')closeBundleEditor();
    else if(action==='close-summary')closeSummary();
    else if(action==='close-item')closeItem();
    else if(action==='delete-event')deleteEvent();
    else if(action==='delete-item')deleteItem();
    else if(action==='choose-image')$('se'+form+'File').click();
    else if(action==='remove-image')removePhoto(form);
    else if(action==='resolve-cart'&&SIMPLE_ITEMS){
      try{commit(current=>M.resolveCartItem(current,event||'',id,outcome));toast(outcomeLabel(outcome));}catch(error){report(error);}
    }
    else if(action==='toggle-cart'){
      try{
        commit(current=>M.setCartActive(current,event,id,add==='true'));
        if(SIMPLE_ITEMS){
          const toggles=$('seLogList').querySelectorAll('[data-action="toggle-cart"]');
          Array.from(toggles).find(node=>node.dataset.event===event&&node.dataset.id===id)?.focus({preventScroll:true});
        }
        toast(add==='true'?'addedCart':'removedCart');
      }catch(error){report(error);}
    }
  }
  function onChange(ev){
    if(ev.target.id==='seEventFile')uploadPhoto('Event');
    else if(ev.target.id==='seItemFile')uploadPhoto('Item');
    else if(ev.target.id==='seExisting')selectExisting();
    else if(SIMPLE_ITEMS&&ev.target.id==='seItemStockPage')stockPlacementOptions();
  }
  function languageChange(){
    translate();render();
    if(eventDraft){$('seEventTitle').textContent=t(eventDraft.id?'editEventTitle':'newEventTitle');eventCategoryOptions($('seEventCategory').value);message('Event',$('seEventMessage').dataset.message,$('seEventMessage').dataset.detail);}
    if(categoryDraft){categoryEditorLabels(categoryDraft);message('Category',$('seCategoryMessage').dataset.message);}
    if(bundleDraft)message('Bundle',$('seBundleMessage').dataset.message);
    if(summaryDraft){$('seSummaryTitle').textContent=t('journal');message('Summary',$('seSummaryMessage').dataset.message);}
    if(itemDraft){$('seItemTitle').textContent=itemTitle(itemDraft);itemOptions();message('Item',$('seItemMessage').dataset.message,$('seItemMessage').dataset.detail);}
  }
  function initStickySubnav(){
    const bar=document.querySelector?.('.top-bar');if(!bar)return;
    const update=()=>{
      const height=bar.getBoundingClientRect().height;
      if(Number.isFinite(height)&&height>0)root.style.setProperty('--se-sticky-top',height+'px');
    };
    update();
    if(typeof global.ResizeObserver==='function')new global.ResizeObserver(update).observe(bar);
    global.addEventListener('resize',update);
  }
  function mount(){
    root=$('seRoot');if(!root)return;
    root.innerHTML=markup();translate();initStickySubnav();
    root.addEventListener('click',onClick);root.addEventListener('change',onChange);
    root.addEventListener('dblclick',onNameEdit);root.addEventListener('keydown',onNameEdit);
    root.addEventListener('contextmenu',event=>{if(event.target.closest?.('[data-action="category-tab"],[data-sort-handle]'))event.preventDefault();});
    global.addEventListener('pointerdown',event=>{
      if(tabPress||event.button!==0)return;
      suppressTabClick=false;settleTabArrangement(event);
    },true);
    global.addEventListener('click',settleTabArrangement,true);
    root.addEventListener('pointerdown',event=>{startTabPress(event);startProductPointer(event);});
    global.addEventListener('pointermove',event=>{moveTabPress(event);moveProductPress('pointer',event.pointerId,event.clientX,event.clientY,event);},{passive:false});
    global.addEventListener('pointerup',event=>{finishTabPress(event);finishProductPress('pointer',event.pointerId);});
    global.addEventListener('pointercancel',event=>{finishTabPress(event,true);finishProductPress('pointer',event.pointerId,true);});
    root.addEventListener('touchstart',startProductTouch,{passive:true});
    root.addEventListener('touchmove',moveProductTouch,{passive:false});
    root.addEventListener('touchend',event=>finishProductTouch(event),{passive:false});
    root.addEventListener('touchcancel',event=>finishProductTouch(event,true),{passive:false});
    global.addEventListener('blur',()=>{if(tabPress)finishTabPress({pointerId:tabPress.pointerId},true);if(productPress)finishProductPress(productPress.kind,productPress.id,true);});
    $('seCategoryForm').addEventListener('submit',saveCategory);
    if(SIMPLE_ITEMS){
      $('seBundleForm').addEventListener('submit',saveBundleEditor);
      $('seBundleDialog').addEventListener('close',()=>{if(!$('seBundleDialog').open)bundleDraft=null;});
    }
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
    if(productPress?.held){finishProductPress(productPress.kind,productPress.id,true);return true;}
    if(arranging){arranging=false;renderTabs();return true;}
    if(view==='cart'){navigate('log',activeCategoryId);return true;}
    if(cartOrigin){if(!cartOrigin.wasOpen)expandedIds.delete(cartOrigin.id);if(!cartOrigin.wasWishOpen)folds(cartOrigin.id).sections.delete('missed');navigate('cart',cartOrigin.previousCategoryId);return true;}
    const visible=[...expandedIds].filter(id=>M.eventById(state,id)?.categoryId===activeCategoryId);
    if(visible.length){const id=visible.at(-1);expandedIds.delete(id);render();revealRow(id);return true;}
    if(!SIMPLE_ITEMS&&activeCategoryId!==defaultCategory()){navigate('log',defaultCategory());return true;}
    return false;
  }
  global.StationeryEventsPage=Object.freeze({refresh,back,openCart});
  mount();
})(window);
