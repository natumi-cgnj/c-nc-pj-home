/* STOCK and SYSTEM are two views of one physical inventory. */
(function (global) {
  'use strict';
  const M = global.TechoInventoryModel;
  if (!M) return;
  const SIMPLE_ITEMS=M.ARCHIVE==='techo';
  const historyPlace=SIMPLE_ITEMS?'stock':'system';
  const metadataOnly=place=>SIMPLE_ITEMS||place==='stock';
  const mirroredStockMember=item=>Boolean(M.MIRROR_STOCK_SYSTEM&&M.isMirroredStockMember(item));
  const labels = {
    title: ['持有', '持ち物', 'Inventory'],
    all: ['全部', 'すべて', 'All'],
    consumable: ['消耗', '消耗', 'Consume'],
    counted: ['使用', '使用', 'Use'],
    retained: ['留存', '保存', 'Retain'],
    durable: ['持有', '保有', 'Keep'],
    undecided: ['未定', '未定', 'Undecided'],
    groups: ['组合', 'セット', 'Sets'],
    addItem: ['+ Item', '+ Item', '+ Item'],
    addGroup: ['+ System', '+ System', '+ System'],
    using: ['在用', '使用中', 'In use'],
    idle: ['闲置', '保管中', 'Stored'],
    unfinished: ['待消耗', '使い切り待ち', 'To use up'],
    new: ['全新', '新品', 'New'],
    light: ['稍微使用', '少し使用', 'Lightly used'],
    half: ['用了一半', '半分程度', 'Half used'],
    low: ['余量很少', '残りわずか', 'Almost empty'],
    finished: ['已用完', '使い切り', 'Used up'],
    restoreCompletion: ['撤销用完，恢复全新','使い切りを取り消して未使用に戻す','Undo completion and reset to unused'],
    restoreCompletionConfirm: ['撤销用完并恢复全新？','使い切りを取り消して未使用に戻しますか？','Undo completion and reset to unused?'],
    editGroupGesture: ['双击编辑栏目','ダブルクリックで編集','Double-click to edit'],
    search: ['搜索名称、类别、组合', '名前・カテゴリ・セットを検索', 'Search items, categories, sets'],
    searchGroups: ['搜索组合或物品', 'セット・アイテムを検索', 'Search sets or items'],
    allCategories: ['全部类别', 'すべてのカテゴリ', 'All categories'],
    allStatuses: ['全部状态', 'すべての状態', 'All states'],
    category: ['物品类别', 'アイテムのカテゴリ', 'Category'],
    kind: ['持有方式', '保有方法', 'Management type'],
    remaining: ['使用进度', '使用進捗', 'Progress'],
    usedValue: ['已用 {value}', '使用分 {value}', 'Used {value}'],
    leftValue: ['折算后 {value}', '使用分差引後 {value}', 'Adjusted {value}'],
    useCount: ['使用次数', '使用回数', 'Uses'],
    usedDays: ['在用天数', '使用日数', 'Days in use'],
    recordUse: ['记一次使用', '使用を1回記録', 'Record one use'],
    invalidUseUnits: ['请填写有效的整数次数或天数', '回数・日数を整数で入力してください', 'Enter a valid whole number of uses or days'],
    chooseStockGroup: ['请选择所属栏目', '所属コレクションを選択してください', 'Choose a stock collection'],
    usage: ['使用状态', '使用状態', 'Usage'],
    layout: ['排版', 'レイアウト', 'Layout'],
    layoutList: ['LIST', 'LIST', 'LIST'],
    layoutGrid: ['GRID', 'GRID', 'GRID'],
    name: ['名称', '名前', 'Name'],
    note: ['备注', 'メモ', 'Notes'],
    image: ['照片', '写真', 'Photo'],
    cover: ['封面', '表紙', 'Cover'],
    price: ['价格', '価格', 'Price'],
    spend: ['购入金额', '購入金額', 'Total spent'],
    selectImage: ['选择照片', '写真を選ぶ', 'Choose photo'],
    removeImage: ['移除照片', '写真を削除', 'Remove photo'],
    group: ['所属组合', '所属セット', 'Current set'],
    noneGroup: ['不属于组合', 'セットなし', 'No set'],
    edit: ['Edit', 'Edit', 'Edit'],
    newItem: ['新增物品', 'アイテムを追加', 'New item'],
    editItem: ['编辑物品', 'アイテムを編集', 'Edit item'],
    deleteItem: ['删除记录', '記録を削除', 'Delete record'],
    newGroup: ['新建体系', 'システムを作成', 'New system'],
    editGroup: ['编辑体系', 'システムを編集', 'Edit system'],
    deleteGroup: ['解除组合', 'セットを解除', 'Dissolve set'],
    groupName: ['组合名称', 'セット名', 'Set name'],
    primary: ['主物品', 'メインアイテム', 'Main item'],
    nonePrimary: ['未指定主物品', 'メインアイテムなし', 'No main item'],
    members: ['组合物品', 'セット内のアイテム', 'Set items'],
    searchMembers: ['搜索可组合的物品', 'セットに入れるアイテムを検索', 'Find items to include'],
    noItems: ['暂无物品', 'アイテムがありません', 'No items yet'],
    noGroups: ['暂无组合', 'セットがありません', 'No sets yet'],
    noMembers: ['暂无组合物品', 'セット内にアイテムがありません', 'No items in this set'],
    noMatches: ['没有符合条件的记录', '該当する記録がありません', 'No matching records'],
    cancel: ['取消', 'キャンセル', 'Cancel'],
    save: ['保存', '保存', 'Save'],
    saved: ['已保存', '保存しました', 'Saved'],
    deleted: ['已删除', '削除しました', 'Deleted'],
    dissolved: ['已解除组合', 'セットを解除しました', 'Set dissolved'],
    uploading: ['正在上传照片…', '写真をアップロード中…', 'Uploading photo…'],
    uploadFailed: ['照片上传失败', '写真のアップロードに失敗しました', 'Photo upload failed'],
    waitUpload: ['请等待照片上传完成', '写真のアップロード完了をお待ちください', 'Wait for the photo to finish uploading'],
    readFailed: ['无法读取持有记录，请刷新后重试', '持ち物の記録を読み込めません。再読み込みしてください', 'Unable to read inventory. Refresh and try again.'],
    writeFailed: ['未能保存，请重试', '保存できませんでした。もう一度お試しください', 'Could not save. Try again.'],
    stale: ['记录已在另一处更新，请重新打开后编辑', '記録が別の場所で更新されました。開き直して編集してください', 'This record changed elsewhere. Reopen to edit.'],
    deleteConfirm: ['删除「{name}」的记录？', '「{name}」の記録を削除しますか？', 'Delete “{name}”?'],
    dissolveConfirm: ['解除「{name}」？组合内的物品记录会保留。', '「{name}」を解除しますか？中のアイテムの記録は残ります。', 'Dissolve “{name}”? Its item records will be kept.'],
    selected: ['已选择 {n} 件', '{n} 件選択中', '{n} selected'],
    itemCount: ['{n} 件', '{n} 件', '{n} items'],
    groupCount: ['{n} 组', '{n} セット', '{n} sets'],
    categoryHint: ['如本子、纸胶带', 'ノート、マステなど', 'e.g. notebook, washi tape'],
    nameHint: ['物品名称', 'アイテム名', 'Item name']
  };
  if(M.ARCHIVE==='doll')labels.categoryHint=['如娃衣、假发、素体','ドール服、ウィッグ、素体など','e.g. outfit, wig, doll body'];
  const t = (key, values = {}) => {
    const language = global.AppLanguage?.uiLanguage || 'zh';
    const entry = labels[key];
    const source = entry ? entry[language === 'ja' ? 1 : language === 'en' ? 2 : 0] : key;
    return source.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(values, name) ? String(values[name]) : match);
  };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
  const h = (key, values) => esc(t(key, values));
  const $ = id => document.getElementById(id);
  const mark = key => '<span data-iv-text="' + key + '">' + h(key) + '</span>';
  const imageURL = value => M.COLLECTION?global.CollectionCatalogModel?.imageURL(value)||'':typeof value==='string'&&(/^https:\/\//i.test(value)||(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)&&value.length<=500000)) ? value : '';
  const extraLabels={
    uncategorized:['未分类','未分類','Uncategorized'], back:['← 栏目','← カテゴリ','← Categories'],
    shortNew:['未用','未使用','Unused'],shortLight:['稍用','少し使用','Light'],shortHalf:['一半','半分','Half'],
    shortLow:['快用完','残り僅か','Almost used up'],shortFinished:['用完','使い切り','Used up'],
    setPrimary:['设为主物品','メインにする','Make primary'],
    emptyCategory:['暂无记录','記録がありません','No records yet'],
    systemHeading:['SYSTEM','SYSTEM','SYSTEM'], activeHeading:['IN USE','IN USE','IN USE'], completedHeading:['USED UP','USED UP','USED UP'], primaryHeading:['PRIMARY','PRIMARY','PRIMARY'], membersHeading:['MEMBERS','MEMBERS','MEMBERS'], syncing:['同步中…','同期中…','Syncing…'],
    newPage:['+ Category','+ Category','+ Category'],newPageTitle:['添加分类','カテゴリを追加','Add category'],editPageTitle:['分类签名称','カテゴリ名を編集','Rename category'],pageName:['分类名','カテゴリ名','Category name'],editHeadingTitle:['编辑页面标题','見出しを編集','Edit page title'],headingName:['页面标题','ページの見出し','Page title'],duplicatePage:['这个分类名已存在','同じカテゴリ名があります','This category name already exists'],invalidPage:['请填写有效的名称','有効な名前を入力してください','Enter a valid name'],removePage:['删除分类','カテゴリを削除','Remove category'],lastPage:['至少保留一个分类','カテゴリは1つ以上必要です','Keep at least one category'],deletePageConfirm:['删除「{name}」？其中的栏目和物品会移到「{target}」。','「{name}」を削除しますか？中の記録は「{target}」に移動します。','Remove “{name}”? Its collections and items will move to “{target}”.'],
    newCollection:['+ Collection','+ Collection','+ Collection'],newCollectionTitle:['新建栏目','コレクションを作成','New collection'],editCollection:['编辑栏目','コレクションを編集','Edit collection'],collectionName:['栏目名称','コレクション名','Collection name'],deleteCollection:['删除栏目','コレクションを削除','Remove collection'],deleteCollectionConfirm:['删除「{name}」？其中的物品记录会保留。','「{name}」を削除しますか？中のアイテムの記録は残ります。','Remove “{name}”? Its item records will be kept.'],page:['归属分类','所属カテゴリ','Category'],stockPage:['STOCK 分类','STOCK カテゴリ','Stock category'],stockCollection:['所属栏目','所属コレクション','Collection'],systemPage:['SYSTEM 分类','SYSTEM カテゴリ','System category'],autoCollection:['按物品类别归入','アイテムのカテゴリで分類','Use item category'],rowCount:['{n} 栏','{n} 件','{n} entries']
  };
  Object.assign(labels,extraLabels);
  Object.assign(labels,{
    stockBundle:['子分组（选填）','まとめるグループ（任意）','Group (optional)'],noneBundle:['不分组','グループなし','No group'],
    editBundle:['编辑子分组','グループを編集','Edit group'],bundleName:['分组名','グループ名','Group name'],removeBundle:['解除分组','グループを解除','Remove group'],
    removeBundleConfirm:['解除「{name}」？其中的物品仍留在当前栏目。','「{name}」を解除しますか？アイテムは元のコレクションに残ります。','Remove “{name}”? Its items stay in this collection.'],
    duplicateBundle:['这个分组名已存在','同じグループ名があります','This group name already exists'],invalidBundle:['请填写有效的分组名','有効なグループ名を入力してください','Enter a valid group name']
  });
  if(M.LIFE)Object.assign(labels,{categoryHint:['','',''],stockPage:['归属分类','所属カテゴリ','Category']});
  if(M.COLLECTION)Object.assign(labels,{
    categoryHint:['','',''],groups:['收藏栏目','コレクション','Collections'],
    addGroup:['+ Collection','+ Collection','+ Collection'],
    newGroup:['新建栏目','コレクションを作成','New collection'],
    editGroup:['编辑栏目','コレクションを編集','Edit collection'],
    deleteGroup:['删除栏目','コレクションを削除','Remove collection'],
    groupName:['栏目名称','コレクション名','Collection name'],
    group:['所属栏目','所属コレクション','Collection'],
    noneGroup:['不属于栏目','コレクションなし','No collection'],
    members:['栏目物品','コレクション内のアイテム','Collection items'],
    membersHeading:['ITEMS','ITEMS','ITEMS'],
    noGroups:['暂无栏目','コレクションがありません','No collections yet'],
    noMembers:['暂无物品','アイテムがありません','No items yet'],
    using:['已整理','整理済み','Sorted'],idle:['待整理','未整理','Pending'],
    usage:['整理状态','整理状況','Sorting status'],
    systemHeading:['COLLECTION','COLLECTION','COLLECTION'],
    activeHeading:['SORTED','SORTED','SORTED'],
    systemPage:['COLLECTION 分类','COLLECTION カテゴリ','Collection category'],
    dissolved:['已删除栏目','コレクションを削除しました','Collection removed'],
    deleteCatalogCollection:['删除「{name}」及其图鉴记录？实体库存保留。','「{name}」と図鑑記録を削除しますか？現物は残ります。','Remove “{name}” and its catalog records? Physical items will be kept.'],
    dissolveConfirm:['删除「{name}」？其中的物品记录会保留。','「{name}」を削除しますか？中のアイテムは残ります。','Remove “{name}”? Its item records will be kept.']
  });
  Object.assign(labels,{
    log:['Log','Log','Log'],history:['HISTORY','HISTORY','HISTORY'],historyTitle:['保存组合履历','セット履歴を保存','Save combination history'],completedItem:['完成物品','使い終えたアイテム','Completed item'],completedDate:['完成日期','完了日','Completion date'],
    duplicateHistory:['这件物品已有完成履历','このアイテムの完了履歴は記録済みです','This item already has a completion record'],invalidHistoryDate:['请选择有效日期','有効な日付を選択してください','Choose a valid date'],noCompletedItem:['先将完成的物品标记为满圈','使い終えたアイテムを完了にしてください','Mark an item as completed first'],deleteHistory:['Delete','Delete','Delete'],deleteHistoryConfirm:['删除「{name}」这份履历？物品记录不会改变。','「{name}」の履歴を削除しますか？アイテムの記録は残ります。','Delete the history of “{name}”? Its physical records will be kept.']
  });
  const levelKeys={new:'shortNew',light:'shortLight',half:'shortHalf',low:'shortLow',finished:'shortFinished'};
  const tag=(value,label,disabled=false)=>({value,label,disabled});
  const renderTags=(field,choices,value)=>global.TechoTags.render(field,choices,value);
  const shortLevel=level=>t(levelKeys[level]||level);
  const dataValue=value=>esc(value??'');
  let lifeArea=M.LIFE&&M.LIFE_AREAS.includes(global.LifeInventoryArea)?global.LifeInventoryArea:'home';
  const PLACES=M.LIFE?['stock']:['stock','system'],prefix=place=>place==='stock'?'ivStock':'ivSystem',pageKey=place=>M.ARCHIVE+'_'+place+(M.LIFE&&place==='stock'?'_'+lifeArea:'')+'_page_v1';
  const pageStores=()=>SIMPLE_ITEMS?[global.sessionStorage,global.localStorage]:[global.sessionStorage];
  function rememberedPage(place){
    for(const storage of pageStores()){
      try{const id=storage?.getItem(pageKey(place));if(id)return id;}catch{}
    }
    return '';
  }
  const selectedPages={stock:rememberedPage('stock'),system:rememberedPage('system')};
  let root,stockRoot,systemRoot,state=M.empty(lifeArea),unreadable=false,linkedFromEvents=false;
  let purchasePrices=new Map();
  const defaultPage=place=>M.pages(state,place).at(SIMPLE_ITEMS?-1:0);
  const activePage=place=>M.pageById(state,place,selectedPages[place])||defaultPage(place);
  const placeVisible=place=>$(place==='stock'?'viewInventory':'viewSystem')?.classList.contains('active');
  function setPage(place,id){
    selectedPages[place]=id;
    const key=pageKey(place);
    for(const storage of pageStores()){
      try{if(storage&&storage.getItem(key)!==id)storage.setItem(key,id);}catch{}
    }
  }
  let itemDraft=null,groupDraft=null,pageDraft=null,historyDraft=null,bundleDraft=null,uploadSequence=0;
  const foldSettingsKey='techo_inventory_folds_v1';
  function readFoldSettings(){
    if(!SIMPLE_ITEMS)return {};
    for(const storage of pageStores()){
      try{
        const saved=JSON.parse(storage?.getItem(foldSettingsKey)||'null');
        if(saved&&typeof saved==='object'&&!Array.isArray(saved))return saved;
      }catch{}
    }
    return {};
  }
  const savedFolds=readFoldSettings();
  const foldIds=key=>new Set(Array.isArray(savedFolds[key])?savedFolds[key].filter(id=>typeof id==='string'):[]);
  const stockBundleKey=(groupId,bundle)=>JSON.stringify([groupId,bundle]);
  const savedBundles=Array.isArray(savedFolds.stockBundles)?savedFolds.stockBundles:[];
  const expandedStockBundles=new Set(savedBundles
    .filter(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(part=>typeof part==='string'))
    .map(([groupId,bundle])=>stockBundleKey(groupId,bundle)));
  const expandedStock=foldIds('stock'),expandedSystems=foldIds('system'),systemFolds=new Map();
  const expandedHistory=foldIds('historyEntries'),expandedHistoryGroups=foldIds('historyGroups'),openHistoryPages=foldIds('historyPages');
  function rememberFolds(){
    if(!SIMPLE_ITEMS||!linkReady||unreadable||!PLACES.some(placeVisible))return;
    const value=JSON.stringify({
      stock:[...expandedStock],stockBundles:[...expandedStockBundles].map(key=>JSON.parse(key)),system:[...expandedSystems],
      historyPages:[...openHistoryPages],historyGroups:[...expandedHistoryGroups],historyEntries:[...expandedHistory]
    });
    for(const storage of pageStores()){
      try{if(storage&&storage.getItem(foldSettingsKey)!==value)storage.setItem(foldSettingsKey,value);}catch{}
    }
  }
  const mode=()=>!M.LIFE&&$('viewSystem')?.classList.contains('active')?'system':'stock';
  const foldKey=(pageId,key)=>JSON.stringify([pageId,key]);
  const sectionOpen=(pageId,key)=>systemFolds.get(foldKey(pageId,key))??key==='using';
  const setSectionOpen=(pageId,key,open=true)=>systemFolds.set(foldKey(pageId,key),open);
  let sortPress=null,suppressSortClick=false,lastGroupTap=null;
  let arrangingPlace='',pagePress=null,pageOrder=null,lastNameTap=null,suppressPageClick=false;
  const tabsMarkup={stock:'',system:''};
  function applyLabels(scope=root){
    for(const node of scope.querySelectorAll('[data-iv-text]'))node.textContent=t(node.dataset.ivText);
    for(const node of scope.querySelectorAll('[data-iv-placeholder]'))node.placeholder=t(node.dataset.ivPlaceholder);
    for(const node of scope.querySelectorAll('[data-iv-aria]'))node.setAttribute('aria-label',t(node.dataset.ivAria));
  }
  function fieldTags(id,scroll=false){return '<input type="hidden" id="'+id+'"><div class="techo-tags'+(scroll?' techo-tags-scroll':'')+'" id="'+id+'Tags" role="group"></div>';}
  function foldedTags(field,label){
    return `<details class="iv-group-details" id="${field}Details"><summary><span class="iv-group-summary">${mark(label)}<span id="${field}Summary"></span></span></summary>${fieldTags(field)}</details>`;
  }
  function markup(){return `
    <dialog class="iv-dialog" id="ivItemDialog" data-app-back-layer aria-labelledby="ivItemTitle">
      <form id="ivItemForm" class="iv-form" autocomplete="off">
        <div class="iv-dialog-head"><h2 id="ivItemTitle"></h2><button type="button" class="iv-close" data-action="close-item" data-close data-iv-aria="cancel">×</button></div>
        <label class="iv-label" for="ivItemName">${mark('name')}</label>
        <input type="text" id="ivItemName" maxlength="120" required autofocus>
        ${SIMPLE_ITEMS?'':`<label class="iv-label" for="ivItemCategory">${mark('category')}</label>
        <input type="text" id="ivItemCategory" maxlength="60">
        <div class="techo-tags" id="ivItemCategoryTags" role="group"></div>`}
        <label class="iv-label" for="ivItemPrice">${mark('price')} <span class="iv-price-source" id="ivItemPriceSource" hidden>EVENT</span></label>
        <input type="text" id="ivItemPrice" maxlength="60">
        <div class="iv-label">${mark('kind')}</div>${fieldTags('ivItemKind')}
        ${SIMPLE_ITEMS?`<div class="iv-value-progress" id="ivValueProgress" hidden>
          <progress id="ivValueMeter" max="100" value="0" aria-hidden="true"></progress>
          <div class="iv-value-amounts" id="ivValueAmounts" aria-live="polite"></div>
          <div class="iv-use-units" id="ivUseCountField" hidden><label for="ivItemUseCount">${mark('useCount')}</label><input type="number" id="ivItemUseCount" min="0" step="1"><button type="button" class="techo-tag" data-action="add-draft-use" data-iv-aria="recordUse">+1</button></div>
          <div class="iv-use-units" id="ivHeldDaysField" hidden><label for="ivItemHeldDays">${mark('usedDays')}</label><input type="number" id="ivItemHeldDays" min="0" step="1"></div>
        </div>`:`<div id="ivItemRemainingField"><div class="iv-label">${mark('remaining')}</div><input type="hidden" id="ivItemRemaining"><div id="ivDraftProgress" class="iv-draft-progress"></div></div>`}
        <div id="ivItemUseField"><div class="iv-label">${mark('usage')}</div>${fieldTags('ivItemUse')}</div>
        <div id="ivItemGroupField" hidden>${SIMPLE_ITEMS?foldedTags('ivItemGroup','group'):`<div class="iv-label">${mark('group')}</div>${fieldTags('ivItemGroup',true)}`}</div>
        <div id="ivItemStockPlacement"><div class="iv-label">${mark('stockPage')}</div>${fieldTags('ivItemStockPage',true)}
          ${SIMPLE_ITEMS?foldedTags('ivItemStockGroup','stockCollection'):`<div class="iv-label">${mark('stockCollection')}</div>${fieldTags('ivItemStockGroup',true)}`}
          ${M.STOCK_BUNDLES?`<div id="ivItemStockBundleField"><label class="iv-label" for="ivItemStockBundle">${mark('stockBundle')}</label><input type="text" id="ivItemStockBundle" maxlength="80"><div class="techo-tags" id="ivItemStockBundleTags" role="group"></div></div>`:''}
        </div>
        <div id="ivItemSystemPageField"><div class="iv-label">${mark('systemPage')}</div>${fieldTags('ivItemSystemPage',true)}</div>
        <label class="iv-label" for="ivItemNote">${mark('note')}</label>
        <textarea id="ivItemNote" rows="2" maxlength="1200"></textarea>
        <div class="iv-label">${mark('image')}</div>
        <div class="iv-image-field"><img id="ivEditPhoto" alt="" hidden><div class="iv-image-actions"><button type="button" class="iv-text-action" data-action="select-image" data-iv-text="selectImage"></button><button type="button" class="iv-text-action muted" id="ivRemovePhoto" data-action="remove-image" data-iv-text="removeImage" hidden></button><input type="file" id="ivItemPhoto" accept="image/*" hidden></div></div>
        <p class="iv-form-message" id="ivItemMessage" role="alert"></p>
        <div class="iv-form-actions btn-row"><button type="button" id="ivDeleteItem" class="btn btn-del" data-action="delete-item" data-iv-text="deleteItem"></button><button type="button" class="btn btn-cancel" data-action="close-item" data-close data-iv-text="cancel"></button><button type="submit" class="btn btn-primary" id="ivSaveItem" data-iv-text="save"></button></div>
      </form>
    </dialog>
    <dialog class="iv-dialog" id="ivGroupDialog" data-app-back-layer aria-labelledby="ivGroupTitle">
      <form id="ivGroupForm" class="iv-form" autocomplete="off">
        <div class="iv-dialog-head"><h2 id="ivGroupTitle"></h2><button type="button" class="iv-close" data-action="close-group" data-close data-iv-aria="cancel">×</button></div>
        <label class="iv-label" for="ivGroupName" id="ivGroupNameLabel"></label><input type="text" id="ivGroupName" maxlength="120" required autofocus>
        <div class="iv-label">${mark('cover')}</div>
        <div class="iv-image-field"><img id="ivGroupEditPhoto" alt="" hidden><div class="iv-image-actions"><button type="button" class="iv-text-action" data-action="select-group-image" data-iv-text="selectImage"></button><button type="button" class="iv-text-action muted" id="ivGroupRemovePhoto" data-action="remove-group-image" data-iv-text="removeImage" hidden></button><input type="file" id="ivGroupPhoto" accept="image/*" hidden></div></div>
        <div class="iv-label">${mark('page')}</div>${fieldTags('ivGroupPage',true)}
        <div class="iv-label">${mark('layout')}</div>${fieldTags('ivGroupLayout')}
        ${SIMPLE_ITEMS?'':`<div id="ivGroupMembership" hidden><div id="ivGroupPrimaryField"><div class="iv-label">${mark('primary')}</div><div class="iv-primary-selection" id="ivPrimarySelection"></div></div>
        <div class="iv-picker-heading"><div class="iv-label" id="ivGroupMembersLabel"></div><span class="iv-member-count" id="ivMemberCount"></span></div>
        <input type="search" id="ivMemberQuery" data-iv-placeholder="searchMembers" autocomplete="off" hidden>
        <div class="iv-member-picker" id="ivMemberPicker"></div></div>`}
        <p class="iv-form-message" id="ivGroupMessage" role="alert"></p>
        <div class="iv-form-actions btn-row"><button type="button" class="btn btn-del" id="ivDeleteGroup" data-action="delete-group" data-iv-text="deleteGroup"></button><button type="button" class="btn btn-cancel" data-action="close-group" data-close data-iv-text="cancel"></button><button type="submit" class="btn btn-primary" id="ivSaveGroup" data-iv-text="save"></button></div>
      </form>
    </dialog>
    ${M.STOCK_BUNDLES?`<dialog class="iv-dialog" id="ivBundleDialog" data-app-back-layer aria-labelledby="ivBundleTitle">
      <form id="ivBundleForm" class="iv-form" autocomplete="off">
        <div class="iv-dialog-head"><h2 id="ivBundleTitle" data-iv-text="editBundle"></h2><button type="button" class="iv-close" data-action="close-stock-bundle" data-close data-iv-aria="cancel">×</button></div>
        <label class="iv-label" for="ivBundleName">${mark('bundleName')}</label><input type="text" id="ivBundleName" maxlength="80" required autofocus><p class="iv-form-message" id="ivBundleMessage" role="alert"></p>
        <div class="iv-form-actions btn-row"><button type="button" class="btn btn-del" data-action="remove-stock-bundle" data-iv-text="removeBundle"></button><button type="button" class="btn btn-cancel" data-action="close-stock-bundle" data-close data-iv-text="cancel"></button><button type="submit" class="btn btn-primary" data-iv-text="save"></button></div>
      </form>
    </dialog>`:''}
    <dialog class="iv-dialog" id="ivPageDialog" data-app-back-layer aria-labelledby="ivPageTitle">
      <form id="ivPageForm" class="iv-form" autocomplete="off"><div class="iv-dialog-head"><h2 id="ivPageTitle"></h2><button type="button" class="iv-close" data-action="close-page" data-close data-iv-aria="cancel">×</button></div>
        <label class="iv-label" for="ivPageName" id="ivPageNameLabel"></label><input type="text" id="ivPageName" maxlength="40" required autofocus><p class="iv-form-message" id="ivPageMessage" role="alert"></p>
        <div class="iv-form-actions btn-row"><button type="button" class="btn btn-cancel" data-action="close-page" data-close data-iv-text="cancel"></button><button type="submit" class="btn btn-primary" data-iv-text="save"></button></div>
      </form>
    </dialog>
    <dialog class="iv-dialog" id="ivHistoryDialog" data-app-back-layer aria-labelledby="ivHistoryTitle">
      <form id="ivHistoryForm" class="iv-form" autocomplete="off">
        <div class="iv-dialog-head"><h2 id="ivHistoryTitle" data-iv-text="historyTitle"></h2><button type="button" class="iv-close" data-action="close-history" data-close data-iv-aria="cancel">×</button></div>
        <div class="iv-label">${mark('completedItem')}</div>${fieldTags('ivHistoryItem',true)}
        <label class="iv-label" for="ivHistoryDate">${mark('completedDate')}</label><input type="date" id="ivHistoryDate" required>
        <p class="iv-form-message" id="ivHistoryMessage" role="alert"></p>
        <div class="iv-form-actions btn-row"><button type="button" class="btn btn-cancel" data-action="close-history" data-close data-iv-text="cancel"></button><button type="submit" class="btn btn-primary" data-iv-text="save"></button></div>
      </form>
    </dialog>`;}
  function media(item,small=false){
    const url=imageURL(item?.image),initial=esc(Array.from(item?.name||'')[0]||'');
    return '<span class="iv-media'+(small?' iv-media-small':'')+'" aria-hidden="true">'+(url?'<img loading="lazy" draggable="false" alt="" src="'+esc(url)+'">':'<span class="iv-monogram">'+initial+'</span>')+'</span>';
  }
  function coverFor(items){return items.find(item=>imageURL(item.image))||items[0];}
  const collectionCover=(group,fallback)=>imageURL(group.image)?{image:group.image,name:group.name}:fallback||{name:group.name};
  const stockCover=group=>collectionCover(group,coverFor(M.stockGroupItems(state,group.id)));
  function collectionSpend(items,className='se-event-spend',prices=purchasePrices){
    const total=M.collectionSpending(items,prices),amount=total.unknown&&!total.known?'—':'¥'+total.amount.toLocaleString('ja-JP')+(total.unknown?'+':'');
    return '<span class="'+className+'" aria-label="'+esc(t('spend')+' '+amount)+'" title="'+h('spend')+'">'+esc(amount)+'</span>';
  }
  function systemProgress(groupId){
    const percent=M.groupUsagePercent(state,groupId,purchasePrices);
    if(percent===null)return '';
    const value=percent+'%';
    return '<span class="se-event-spend iv-system-progress" aria-label="'+esc(t('remaining')+' '+value)+'" title="'+h('remaining')+'">'+value+'</span>';
  }
  function actionButton(action,label,attrs=''){return '<button type="button" class="iv-text-action" data-action="'+action+'" '+attrs+'>'+h(label)+'</button>';}
  const emptyView=key=>'<div class="se-empty small">'+h(key)+'</div>';
  const sortAttrs=(scope,pageId='',groupId='',bundle='')=>' data-iv-sort-scope="'+esc(scope)+'" data-iv-sort-page="'+esc(pageId)+'" data-iv-sort-group="'+esc(groupId)+'"'+(bundle?' data-iv-sort-bundle="'+esc(bundle)+'"':'');
  const sortKeyAttr=key=>' data-iv-sort-key="'+esc(key)+'"';
  const plus=(action,attrs='',label='addItem')=>'<button type="button" class="se-btn iv-plus" data-action="'+action+'" '+attrs+' aria-label="'+h(label)+'">+</button>';
  function stateTag(action,label,id,active,extra=''){
    return '<button type="button" class="techo-tag iv-state-tag" data-action="'+action+'" data-id="'+dataValue(id)+'" aria-pressed="'+active+'" '+extra+'>'+esc(label)+'</button>';
  }
  function progressDot(level,kind){
    const index=Math.max(0,M.LEVELS.indexOf(level));
    return '<span class="iv-progress-dot s'+index+(kind==='consumable'&&index===4?' iv-consumed':'')+'" aria-hidden="true"></span>';
  }
  function progressButton(level,action,id='',name='',kind='consumable'){
    const index=Math.max(0,M.LEVELS.indexOf(level)),label=shortLevel(M.LEVELS[index]);
    return '<button type="button" class="iv-progress" data-action="'+action+'" data-id="'+dataValue(id)+'" aria-label="'+esc([name,t('remaining'),label].filter(Boolean).join(' · '))+'" title="'+esc(label)+'">'+progressDot(level,kind)+'</button>';
  }
  function completionStatus(item){
    return '<button type="button" class="techo-tag iv-state-tag iv-stock-finished" data-action="restore-completion" data-id="'+dataValue(item.id)+'" title="'+h('restoreCompletion')+'" aria-label="'+h('restoreCompletion')+'">'+h('finished')+'</button>';
  }
  function itemProgress(item,place){
    if(SIMPLE_ITEMS&&place!=='system')return '';
    if(M.hasProgress(item))return progressButton(item.remaining,'cycle-progress',item.id,item.name,item.kind);
    if(!SIMPLE_ITEMS)return '';
    const progress=M.usageProgress(item,M.itemPrice(item,purchasePrices));if(!progress)return '';
    const counted=item.kind==='counted';
    const label=[t(counted?'useCount':'usedDays')+' '+progress.units,progress.percent===null?'':progress.percent+'%'].filter(Boolean).join(' · ');
    const circle='<span class="iv-progress-dot iv-value-circle" style="--iv-progress:'+((progress.ratio||0)*100)+'%" aria-hidden="true"></span>';
    if(counted)return '<button type="button" class="iv-progress" data-action="record-use" data-id="'+dataValue(item.id)+'" aria-label="'+esc(item.name+' · '+t('recordUse')+' · '+label)+'" title="'+esc(label)+'">'+circle+'</button>';
    return '<span class="iv-progress-static" role="img" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+circle+'</span>';
  }
  function stockPrice(raw){
    const amount=formatYen(M.parseYen(raw));
    return '<span class="se-row-price iv-stock-item-price" aria-label="'+esc(t('price')+' '+amount)+'">'+esc(amount)+'</span>';
  }
  const stockItemPrice=(item,place)=>SIMPLE_ITEMS&&place==='stock'?stockPrice(M.itemPrice(item,purchasePrices)):'';
  function itemRow(item,compact=false,sortable=true,place='system',sortKey=item.id){
    const mirrored=place==='stock'&&mirroredStockMember(item),used=M.isUsing(item)||mirrored,finished=M.isFinished(item);
    const groupedInStock=M.STOCK_IS_HOLDINGS&&place==='stock'&&!!item.groupId&&!finished;
    const usage=SIMPLE_ITEMS&&place==='stock'&&finished?completionStatus(item):M.LIFE?'':!finished&&(!item.groupId||mirrored)?stateTag('toggle-use',t(used?'using':'idle'),item.id,used):groupedInStock?'<span class="techo-tag iv-state-tag iv-static-state">'+h('using')+'</span>':'';
    const meta=(compact?[item.note]:[SIMPLE_ITEMS?'':item.category,t(item.kind),item.note]).filter(Boolean).map(esc).join(' · ');
    const handle=sortable?' data-iv-sort-handle':'';
    const amount=stockItemPrice(item,place);
    return '<div class="se-item-row iv-item-row is-'+M.light(item)+'"'+(sortable?sortKeyAttr(sortKey):'')+'><button type="button" class="se-row-main" data-action="edit-item" data-id="'+dataValue(item.id)+'"'+handle+'>'+media(item,true)+'<span class="se-row-text"><strong class="se-row-name">'+esc(item.name)+'</strong>'+(meta?'<span class="se-row-meta">'+meta+'</span>':'')+'</span></button><div class="iv-row-actions'+(amount?' iv-stock-row-actions':'')+'">'+
      itemProgress(item,place)+
      usage+amount+'</div></div>';
  }
  function photoItem(item,sortable=true,place='system',sortKey=item.id){
    const mirrored=place==='stock'&&mirroredStockMember(item),finished=M.isFinished(item),used=M.isUsing(item)||mirrored,grouped=!!item.groupId&&!finished;
    const image=imageURL(item.image),name=esc(item.name),handle=sortable?' data-iv-sort-handle':'';
    const usageLabel=h(used||grouped?'using':'idle');
    const status=SIMPLE_ITEMS&&place==='stock'&&finished?completionStatus(item):M.LIFE?'':!finished&&(!item.groupId||mirrored)?'<button type="button" class="iv-photo-use" data-action="toggle-use" data-id="'+dataValue(item.id)+'" aria-pressed="'+used+'" aria-label="'+usageLabel+'" title="'+usageLabel+'"></button>':place==='stock'&&grouped?'<span class="iv-photo-use is-active" aria-label="'+usageLabel+'" title="'+usageLabel+'"></span>':'';
    const amount=stockItemPrice(item,place),actions=itemProgress(item,place)+status+amount;
    return '<div class="iv-photo-card is-'+M.light(item)+(grouped?' is-grouped':'')+'"'+(sortable?sortKeyAttr(sortKey):'')+'><button type="button" class="iv-photo-main" data-action="edit-item" data-id="'+dataValue(item.id)+'"'+handle+' aria-label="'+name+'" title="'+name+'">'+(image?'<img class="iv-photo-img" loading="lazy" draggable="false" alt="" src="'+esc(image)+'">':'<span class="iv-photo-fallback">'+name+'</span>')+'</button>'+(actions?'<div class="iv-photo-actions'+(amount?' iv-stock-photo-actions':'')+'">'+actions+'</div>':'')+'</div>';
  }
  function physicalRows(items,layout,place='system',sortable=true,emptyKey='noItems'){
    return items.length?items.map(item=>layout==='grid'?photoItem(item,sortable,place):itemRow(item,false,sortable,place)).join(''):emptyView(emptyKey);
  }
  const panelId=(place,id)=>'ivPanel-'+encodeURIComponent(JSON.stringify([place,id]));
  function stockBundleRow(group,block){
    const key=stockBundleKey(group.id,block.bundle),open=expandedStockBundles.has(key),panel=panelId('stock-bundle',key);
    const attrs='data-stock-group="'+dataValue(group.id)+'" data-stock-bundle="'+dataValue(block.bundle)+'"';
    const tools='<div class="iv-stock-bundle-tools">'+actionButton('edit-stock-bundle','edit',attrs)+plus('add-item',attrs)+'</div>';
    const detail=open?tools+detailBody(physicalRows(block.items,group.layout,'stock'),sortAttrs('stock-bundle',group.pageId,group.id,block.bundle),group.layout):'';
    return '<div class="se-purchase-bundle iv-stock-bundle"'+sortKeyAttr(block.key)+'><button type="button" class="se-bundle-toggle" data-iv-sort-handle data-action="toggle-stock-bundle" '+attrs+' aria-expanded="'+open+'" aria-controls="'+dataValue(panel)+'"><span>'+esc(block.bundle)+'</span>'+collectionSpend(block.items,'se-row-price')+'</button><div id="'+dataValue(panel)+'"'+(open?'':' hidden')+'>'+(open?detail:'')+'</div></div>';
  }
  const columnEditAttrs=()=>(SIMPLE_ITEMS?'':' title="'+h('editGroupGesture')+'"')+' aria-keyshortcuts="F2"';
  function stockColumnCard(name,cover,attrs,spend){
    return '<button type="button" class="se-event-card iv-system-card" '+attrs+'><span class="iv-system-cover">'+media(cover)+'</span><span class="se-event-info"><strong class="se-event-name">'+esc(name)+'</strong></span>'+spend+'</button>';
  }
  function stockRow(group){
    const items=SIMPLE_ITEMS?M.currentStockGroupItems(state,group.id):M.stockGroupItems(state,group.id);
    const open=expandedStock.has(group.id),panel=panelId('stock',group.id);
    const blocks=M.STOCK_BUNDLES?M.stockBlocks(state,group.id):[],grouped=blocks.some(block=>block.bundle);
    const rows=grouped?blocks.map(block=>block.bundle?stockBundleRow(group,block):group.layout==='grid'?photoItem(block.items[0],true,'stock',block.key):itemRow(block.items[0],false,true,'stock',block.key)).join(''):physicalRows(items,group.layout,'stock');
    const detail=detailGroup('',plus('add-item','data-stock-group="'+dataValue(group.id)+'"'),rows,sortAttrs(grouped?'stock-blocks':'stock-items',group.pageId,group.id),group.layout);
    const attrs='data-iv-sort-handle data-action="toggle-stock-group" data-id="'+dataValue(group.id)+'" aria-expanded="'+open+'" aria-controls="'+dataValue(panel)+'"'+columnEditAttrs();
    return '<article class="se-event-entry iv-stock-entry"'+sortKeyAttr(group.id)+'>'+stockColumnCard(group.name,stockCover(group),attrs,collectionSpend(items))+'<div class="se-event-expanded" id="'+dataValue(panel)+'"'+(open?'':' hidden')+'>'+(open?detail:'')+'</div></article>';
  }
  function detailGroup(label,action,rows,attrs='',layout='list'){
    return '<section class="iv-detail-group"><div class="iv-detail-heading'+(label?'':' iv-detail-heading-untitled')+'">'+(label?'<h3>'+h(label)+'</h3>':'')+action+'</div>'+detailBody(rows,attrs,layout)+'</section>';
  }
  function detailBody(rows,attrs='',layout='list'){
    const body=layout==='grid'?'<div class="se-bundle-items iv-photo-grid" data-iv-sort-layout="grid"':'<div class="se-bundle-items se-item-list"';
    return body+attrs+'>'+rows+'</div>';
  }
  function systemRow(group){
    const items=M.members(state,group.id),primary=items.find(item=>item.id===group.primaryId),others=items.filter(item=>item.id!==group.primaryId),open=expandedSystems.has(group.id),cover=collectionCover(group,primary||coverFor(items)),panel=panelId('system',group.id);
    const note=primary&&primary.name!==group.name?'<span class="se-event-location">'+esc(primary.name)+'</span>':'';
    const hasCompletion=loggableItems(state,group.id).length>0;
    const hasCatalog=M.COLLECTION&&global.CollectionCatalogPage&&(group.catalogGroups?.length||M.ARCHIVE==='etc'||!items.length);
    const detail=(hasCompletion?'<div class="se-expanded-tools iv-system-tools">'+actionButton('log-completion','log','data-id="'+dataValue(group.id)+'"')+'</div>':'')+
      (hasCatalog?global.CollectionCatalogPage.render('collection',group.id,group.catalogGroups,state):'')+
      (primary?detailGroup('primaryHeading','',physicalRows([primary],group.layout,'system',false),'',group.layout):'')+
      (!hasCatalog||items.length||!group.catalogGroups?.length?detailGroup(primary?'membersHeading':'',plus('add-item','data-system-group="'+dataValue(group.id)+'"'),physicalRows(others,group.layout,'system',true,'noMembers'),sortAttrs('members',group.pageId,group.id),group.layout):'');
    return '<article class="se-event-entry iv-system-entry"'+sortKeyAttr(group.id)+'><button type="button" class="se-event-card iv-system-card" data-iv-sort-handle data-action="toggle-system" data-id="'+dataValue(group.id)+'" aria-expanded="'+open+'" aria-controls="'+dataValue(panel)+'"'+columnEditAttrs()+'><span class="iv-system-cover">'+media(cover)+'</span><span class="se-event-info"><strong class="se-event-name">'+esc(group.name)+'</strong>'+note+'</span>'+(SIMPLE_ITEMS?systemProgress(group.id):M.COLLECTION&&group.catalogGroups?.length&&!items.length?'':collectionSpend(items))+'</button>'+
      '<div class="se-event-expanded" id="'+dataValue(panel)+'"'+(open?'':' hidden')+'>'+(open?detail:'')+'</div></article>';
  }
  function systemSection(pageId,key,title,items){
    const open=sectionOpen(pageId,key),panel=panelId('system',foldKey(pageId,key));
    return '<article class="se-event-entry iv-system-entry iv-standalone-entry"><button type="button" class="se-event-card" data-action="toggle-system-section" data-id="'+key+'" aria-expanded="'+open+'" aria-controls="'+dataValue(panel)+'"><span class="iv-system-cover">'+media(coverFor(items))+'</span><span class="se-event-info"><strong class="se-event-name">'+h(title)+'</strong></span>'+collectionSpend(items)+'</button><div class="se-event-expanded" id="'+dataValue(panel)+'"'+(open?'':' hidden')+'>'+(open?'<div class="se-item-list"'+sortAttrs(key,pageId)+'>'+items.map(item=>itemRow(item)).join('')+'</div>':'')+'</div></article>';
  }
  const loggableItems=(data,groupId)=>M.members(data,groupId).filter(item=>M.isFinished(item)&&!(data.history||[]).some(entry=>entry.completedId===item.id));
  function historyItemRow(item){
    const meta=[SIMPLE_ITEMS?'':item.category,t(item.kind),item.note].filter(Boolean).map(esc).join(' · ');
    return '<div class="se-item-row iv-item-row is-'+M.light(item)+'"><div class="se-row-main">'+media(item,true)+'<span class="se-row-text"><strong class="se-row-name">'+esc(item.name)+'</strong>'+(meta?'<span class="se-row-meta">'+meta+'</span>':'')+'</span></div>'+(M.hasProgress(item)?'<span class="iv-progress-static" role="img" aria-label="'+esc(shortLevel(item.remaining))+'">'+progressDot(item.remaining,item.kind)+'</span>':'')+'</div>';
  }
  function historyDetails(entry,liveItem){
    const primary=entry.items.find(item=>item.id===entry.primaryId),others=entry.items.filter(item=>item.id!==entry.primaryId);
    const edit=liveItem?actionButton('edit-item','edit','data-id="'+dataValue(liveItem.id)+'"'):'';
    return '<div class="se-expanded-tools">'+edit+'<button class="iv-text-action muted" type="button" data-action="delete-history" data-id="'+dataValue(entry.id)+'">'+h('deleteHistory')+'</button></div>'+(primary?detailGroup('primaryHeading','',historyItemRow(primary)):'')+(others.length?detailGroup('membersHeading','',others.map(historyItemRow).join('')):'');
  }
  function historyRow(entry){
    const primary=entry.items.find(item=>item.id===entry.primaryId),completed=entry.items.find(item=>item.id===entry.completedId),cover=collectionCover(entry,primary||coverFor(entry.items));
    const open=expandedHistory.has(entry.id),panel=panelId('history',entry.id);
    return '<article class="se-event-entry iv-system-entry iv-history-entry"><button type="button" class="se-event-card" data-action="toggle-history-entry" data-id="'+dataValue(entry.id)+'" aria-expanded="'+open+'" aria-controls="'+dataValue(panel)+'"><span class="iv-system-cover">'+media(cover)+'</span><span class="se-event-info"><span class="se-event-date">'+esc(entry.date?entry.date.replace(/-/g,'.'):'—')+'</span><strong class="se-event-name">'+esc(entry.name)+'</strong><span class="se-event-location">'+esc(completed?.name||'')+'</span></span></button><div class="se-event-expanded" id="'+dataValue(panel)+'"'+(open?'':' hidden')+'>'+(open?historyDetails(entry):'')+'</div></article>';
  }
  function stockHistoryItem({entry,item}){
    if(!entry)return itemRow(item,false,false,'stock');
    const live=M.itemById(state,item.id),open=expandedHistory.has(entry.id),panel=panelId('history',entry.id);
    const date=entry.date.replace(/-/g,'.'),meta=[date,t(item.kind),item.note].filter(Boolean).map(esc).join(' · ');
    const restore=live&&M.isFinished(live)?completionStatus(live):'';
    return '<div class="iv-history-entry"><div class="se-item-row iv-item-row is-'+M.light(item)+'"><button type="button" class="se-row-main" data-action="toggle-history-entry" data-id="'+dataValue(entry.id)+'" aria-expanded="'+open+'" aria-controls="'+dataValue(panel)+'">'+media(item,true)+'<span class="se-row-text"><strong class="se-row-name">'+esc(item.name)+'</strong><span class="se-row-meta">'+meta+'</span></span></button><div class="iv-row-actions iv-stock-row-actions">'+restore+stockPrice(item.price)+'</div></div><div class="se-event-expanded" id="'+dataValue(panel)+'"'+(open?'':' hidden')+'>'+(open?historyDetails(entry,live):'')+'</div></div>';
  }
  function stockHistoryColumn(block){
    const open=expandedHistoryGroups.has(block.key),panel=panelId('history-group',block.key),first=block.rows[0];
    const cover=block.group?stockCover(block.group):collectionCover(first.entry,first.item);
    const attrs='data-action="toggle-history-group" data-id="'+dataValue(block.key)+'" aria-expanded="'+open+'" aria-controls="'+dataValue(panel)+'"';
    const items=block.rows.map(({entry,item})=>entry?item:{...item,price:M.itemPrice(item,purchasePrices)});
    return '<article class="se-event-entry iv-stock-entry iv-history-column">'+stockColumnCard(block.name,cover,attrs,collectionSpend(items,'se-event-spend',null))+'<div class="se-event-expanded" id="'+dataValue(panel)+'"'+(open?'':' hidden')+'>'+(open?detailBody(block.rows.map(stockHistoryItem).join('')):'')+'</div></article>';
  }
  const historyEntries=pageId=>M.historyInPage(state,pageId,historyPlace);
  function renderHistory(pageId){
    const entries=SIMPLE_ITEMS?M.stockHistoryGroups(state,pageId):historyEntries(pageId);if(!entries.length)return '';
    const open=openHistoryPages.has(pageId),panel=panelId('history-page',pageId);
    const count=SIMPLE_ITEMS?entries.reduce((total,block)=>total+block.rows.length,0):entries.length;
    return '<section class="iv-history-section"><button type="button" class="iv-history-heading" data-action="toggle-history" data-id="'+dataValue(pageId)+'" aria-expanded="'+open+'" aria-controls="'+dataValue(panel)+'">'+h('history')+'<span class="se-count">'+count+'</span></button><div class="iv-history-list" id="'+dataValue(panel)+'"'+(open?'':' hidden')+'>'+(open?entries.map(SIMPLE_ITEMS?stockHistoryColumn:historyRow).join(''):'')+'</div></section>';
  }
  function pageMarkup(place){
    const p=prefix(place),attrs='data-place="'+place+'"';
    return '<div class="se-subnav iv-subnav"><nav class="se-tabs" id="'+p+'Tabs" aria-label="'+(M.COLLECTION&&place==='system'?'COLLECTION':place.toUpperCase())+' categories"><span id="'+p+'CustomTabs" class="se-custom-tabs"></span></nav><button class="se-btn se-add-category iv-page-action" type="button" id="'+p+'NewPage" data-action="new-page" '+attrs+'>'+h('newPage')+'</button></div><main class="se-shell"><div class="se-list-toolbar"><div class="se-heading"><h2 class="iv-page-heading" id="'+p+'Heading" tabindex="0" data-action="heading-tap" '+attrs+'></h2><span class="se-count" id="'+p+'Count"></span></div><div class="se-list-actions"><button class="se-btn iv-page-action" type="button" id="'+p+'Add" data-action="add-group" '+attrs+'>'+h(place==='stock'?'newCollection':'addGroup')+'</button></div></div><div class="se-event-list" id="'+p+'List"></div></main>';
  }
  const pageIds=place=>M.pages(state,place).map(page=>page.id);
  function renderPageTabs(place){
    const p=prefix(place),selected=activePage(place).id,order=pagePress?.place===place&&pageOrder?pageOrder:pageIds(place),locked=unreadable||!linkReady;
    const markup=order.map(id=>{
      const page=M.pageById(state,place,id);if(!page)return '';
      const attrs='data-place="'+place+'" data-id="'+dataValue(id)+'"';
      return '<span class="se-tab-wrap'+(pagePress?.held&&pagePress.place===place&&pagePress.id===id?' dragging':'')+'" data-category="'+dataValue(id)+'"><button type="button" class="se-custom-tab'+(selected===id?' active':'')+'" data-action="page-tab" '+attrs+' aria-current="'+(selected===id?'page':'false')+'">'+esc(page.name)+'</button>'+(M.pages(state,place).length>1?'<button type="button" class="se-tab-delete" data-action="delete-page" '+attrs+' aria-label="'+esc(t('removePage')+' '+page.name)+'"'+(locked?' disabled':'')+'>×</button>':'')+'</span>';
    }).join('');
    if(tabsMarkup[place]!==markup){$(p+'CustomTabs').innerHTML=markup;tabsMarkup[place]=markup;}
    $(p+'Tabs').classList.toggle('arranging',arrangingPlace===place);
  }
  function renderPlace(place){
    const p=prefix(place),page=activePage(place),locked=unreadable||!linkReady,list=$(p+'List');
    renderPageTabs(place);
    $(p+'Heading').textContent=page.heading;$(p+'NewPage').textContent=t('newPage');$(p+'Add').textContent=t(place==='stock'?'newCollection':'addGroup');
    $(p+'NewPage').disabled=locked;$(p+'Add').disabled=locked;
    list.dataset.ivSortScope=place==='stock'?'stock-groups':'systems';list.dataset.ivSortPage=page.id;
    const groups=place==='stock'?M.stockGroupsInPage(state,page.id):M.systemsInPage(state,page.id);
    const used=place==='system'&&!M.MIRROR_STOCK_SYSTEM?M.activeItems(state,page.id):[],completed=place==='system'?M.completedItems(state,page.id):[];
    const rows=groups.map(place==='stock'?stockRow:systemRow).join('')+(used.length?systemSection(page.id,'using','activeHeading',used):'')+(completed.length?systemSection(page.id,'finished','completedHeading',completed):'')+(place===historyPlace?renderHistory(page.id):'');
    const groupIds=new Set(groups.map(group=>group.id));
    const held=state.items.filter(item=>M.isPresent(item)&&!(SIMPLE_ITEMS&&place==='stock'&&M.isFinished(item))&&groupIds.has(place==='stock'?item.stockGroupId:item.groupId)).length+
      used.filter(M.isPresent).length+completed.filter(M.isPresent).length;
    const count=t('rowCount',{n:groups.length+Number(used.length>0)+Number(completed.length>0)})+' · '+t('itemCount',{n:held});
    $(p+'Count').textContent=unreadable?'':!linkReady?t('syncing'):count;
    list.innerHTML=unreadable?emptyView('readFailed'):rows||emptyView(place==='stock'?'noItems':'noGroups');
  }
  function render(){
    if(!root)return;
    if(sortPress)clearSortPress();
    if(!SIMPLE_ITEMS||linkReady&&!unreadable){
      for(const id of expandedSystems)if(!M.groupById(state,id))expandedSystems.delete(id);
      for(const id of expandedStock)if(!M.stockGroupById(state,id))expandedStock.delete(id);
      for(const key of expandedStockBundles){const [id,bundle]=JSON.parse(key);if(!M.stockBundleMembers(state,id,bundle).some(item=>SIMPLE_ITEMS?!M.isFinished(item):M.isPresent(item)))expandedStockBundles.delete(key);}
      for(const id of expandedHistory)if(!M.historyById(state,id))expandedHistory.delete(id);
      for(const id of openHistoryPages)if(!(SIMPLE_ITEMS?M.stockHistoryGroups(state,id):historyEntries(id)).length)openHistoryPages.delete(id);
    }
    for(const place of PLACES){
      const visible=placeVisible(place),previous=selectedPages[place];
      if(linkReady&&!unreadable&&(SIMPLE_ITEMS?visible:!M.pageById(state,place,previous)))setPage(place,activePage(place).id);
      renderPlace(place);
      if(SIMPLE_ITEMS&&visible&&previous!==selectedPages[place])global.revealTechoSubpage?.($(prefix(place)+'Tabs'));
    }
    rememberFolds();
    global.CollectionCatalogPage?.restoreScroll();
  }
  function refresh(){
    if(!root)return;
    try{state=M.read(global.localStorage,lifeArea);unreadable=false;}catch(error){unreadable=true;console.warn('Techo inventory could not be read:',error);}
    refreshPurchasePrices();
    render();
  }
  function refreshPurchasePrices(){
    const E=global.StationeryEventsModel;
    try{purchasePrices=E?E.purchasePrices(E.read(global.localStorage)):new Map();if(M.COLLECTION)for(const group of state.groups)for(const record of global.CollectionCatalogModel.links(group.catalogGroups))if(!purchasePrices.has(record.inventoryId))purchasePrices.set(record.inventoryId,record.price);}catch(error){purchasePrices=new Map();console.warn('Techo purchase prices could not be read:',error);}
  }
  function back(){
    if(sortPress?.held){finishSortPress(sortPress.kind,sortPress.id,true);return true;}
    if(pagePress?.held){finishPagePress({pointerId:pagePress.pointerId},true);return true;}
    if(linkedFromEvents&&typeof global.switchTechoTab==='function'){linkedFromEvents=false;global.switchTechoTab('events');return true;}
    const place=mode(),page=activePage(place);
    if(arrangingPlace===place){arrangingPlace='';renderPageTabs(place);return true;}
    if(place===historyPlace&&openHistoryPages.has(page.id)){
      const groups=SIMPLE_ITEMS?M.stockHistoryGroups(state,page.id).filter(block=>expandedHistoryGroups.has(block.key)):[];
      const entries=SIMPLE_ITEMS?groups.flatMap(block=>block.rows.map(row=>row.entry).filter(Boolean)):historyEntries(page.id);
      const pageEntries=new Set(entries.map(entry=>entry.id));
      const ids=[...expandedHistory].filter(id=>pageEntries.has(id));
      if(ids.length)expandedHistory.delete(ids.at(-1));
      else if(groups.length)expandedHistoryGroups.delete(groups.at(-1).key);
      else openHistoryPages.delete(page.id);
      render();return true;
    }
    const set=place==='system'?expandedSystems:expandedStock;
    const keys=[...set].filter(key=>(place==='stock'?M.stockGroupById(state,key):M.groupById(state,key))?.pageId===page.id);
    if(keys.length){
      const id=keys.at(-1),bundles=place==='stock'?[...expandedStockBundles].filter(key=>JSON.parse(key)[0]===id):[];
      if(bundles.length)expandedStockBundles.delete(bundles.at(-1));else set.delete(id);
      render();return true;
    }
    if(!SIMPLE_ITEMS&&page.id!==defaultPage(place).id){navigatePage(place,defaultPage(place).id);return true;}
    return false;
  }
  function commit(change,write=next=>global.localStorage.setItem(M.KEY,JSON.stringify(next))){
    const current=M.read(global.localStorage,lifeArea),next=change(current);
    if(M.LIFE)state=M.writeLifeArea(global.localStorage,lifeArea,next,current);else{write(next);state=next;}
    unreadable=false;refreshPurchasePrices();render();return state;
  }
  function toast(key){const value=t(key);if(typeof global.toast==='function')global.toast(value);else console.info(value);}
  const isStale=error=>['stale','missing-item','missing-group','missing-stock-group','missing-stock-bundle','missing-page','missing-history','invalid-status'].includes(error?.message);
  function message(id,key='',detail=''){
    const node=$(id);node.textContent=key?t(key)+(detail?' · '+detail:''):'';node.dataset.message=key;node.dataset.detail=detail;
  }
  function uploadDetail(error){return global.CloudinaryAssets?.describeError?.(error,global.AppLanguage?.uiLanguage||'zh')||String(error?.message||error||'').slice(0,300);}
  function showError(error,id){const key=isStale(error)?'stale':({'duplicate-page':'duplicatePage','invalid-page':'invalidPage','last-page':'lastPage','duplicate-history':'duplicateHistory','invalid-history-date':'invalidHistoryDate','duplicate-stock-bundle':'duplicateBundle','invalid-stock-bundle':'invalidBundle','invalid-use-units':'invalidUseUnits'}[error?.message]||'writeFailed');if(id)message(id,key);else{toast(key);refresh();}}
  const signature=item=>JSON.stringify(item||null);
  const groupRecord=(data,place,id)=>place==='stock'?M.stockGroupById(data,id):M.groupById(data,id);
  const groupItems=(data,place,id)=>place==='stock'?M.stockGroupItems(data,id):M.members(data,id);
  const groupSignature=(data,place,id)=>signature([groupRecord(data,place,id)||null,groupItems(data,place,id).map(item=>item.id).sort()]);
  function pageOptions(place,field,value){renderTags(field,M.pages(state,place).map(page=>tag(page.id,page.name)),M.pageById(state,place,value)?value:activePage(place).id);}
  const unclassifiedStockGroup=group=>group?.name==='Uncategorized'&&!group.manual;
  function stockGroupOptions(){
    const page=$('ivItemStockPage').value,group=$('ivItemStockGroup').value;
    const groups=state.stockGroups.filter(entry=>entry.pageId===page);
    const choices=SIMPLE_ITEMS?[]:[tag('',t('autoCollection'))];
    for(const entry of groups){
      if(SIMPLE_ITEMS&&(unclassifiedStockGroup(entry)||!(entry.id===group||entry.manual||M.stockGroupItems(state,entry.id).length)))continue;
      choices.push(tag(entry.id,entry.name));
    }
    // The current legacy assignment can survive an edit without being offered as a choice.
    renderTags('ivItemStockGroup',choices,groups.some(entry=>entry.id===group)?group:'');
    updateStockGroupSelection();
  }
  function updateStockGroupSelection(){
    if(SIMPLE_ITEMS){
      const group=M.stockGroupById(state,$('ivItemStockGroup').value);
      $('ivItemStockGroupSummary').textContent=unclassifiedStockGroup(group)?'':group?.name||'';
    }
    stockBundleOptions();
  }
  function stockBundleOptions(){
    if(!M.STOCK_BUNDLES||!itemDraft)return;
    const draft=itemDraft,stock=draft.place==='stock',group=$('ivItemStockGroup').value,input=$('ivItemStockBundle');
    $('ivItemStockBundleField').hidden=!stock;if(!stock)return;
    if(draft.bundleGroup!==group){draft.bundleGroup=group;input.value='';}
    const names=M.stockBundleNames(state,group),choices=names.map(name=>tag(name,name));
    if(choices.length)choices.unshift(tag('',t('noneBundle')));
    renderTags('ivItemStockBundle',choices,input.value);$('ivItemStockBundleTags').hidden=!choices.length;
  }
  function itemOptions(){
    const draft=itemDraft;if(!draft)return;
    const stockEditor=draft.place==='stock';
    if(!SIMPLE_ITEMS){
      const category=$('ivItemCategory').value,categoryList=M.categories(state);
      renderTags('ivItemCategory',categoryList.map(value=>tag(value,value)),category);
      $('ivItemCategoryTags').hidden=!categoryList.length;
    }
    renderTags('ivItemKind',M.KINDS.map(value=>tag(value,t(value))),$('ivItemKind').value||draft.kind);
    $('ivItemGroupField').hidden=stockEditor;
    const groupChoices=stockEditor||SIMPLE_ITEMS?[]:[tag('',t('noneGroup'))];
    if(!stockEditor){
      const showCategory=M.pages(state,'system').length>1;
      for(const group of state.groups)groupChoices.push(tag(group.id,(showCategory?M.pageById(state,'system',group.pageId).name+' · ':'')+group.name));
    }
    renderTags('ivItemGroup',groupChoices,stockEditor?draft.groupId||'':$('ivItemGroup').value);
    pageOptions('stock','ivItemStockPage',$('ivItemStockPage').value);stockGroupOptions();
    pageOptions('system','ivItemSystemPage',$('ivItemSystemPage').value);
    updateUsageFields();
  }
  const draftUnits = id => Number($(id).value||0);
  const formatYen = value => value===null?'—':'¥'+value.toLocaleString('ja-JP');
  function renderValueProgress(){
    if(!SIMPLE_ITEMS||!itemDraft)return;
    const kind=$('ivItemKind').value;
    const item={kind,remaining:itemDraft.remaining,useCount:draftUnits('ivItemUseCount'),heldDays:draftUnits('ivItemHeldDays')};
    const progress=M.usageProgress(item,$('ivItemPrice').value);
    $('ivValueProgress').hidden=!progress;
    $('ivUseCountField').hidden=kind!=='counted';$('ivHeldDaysField').hidden=kind!=='durable';
    $('ivItemUseCount').disabled=kind!=='counted';$('ivItemHeldDays').disabled=kind!=='durable';
    if(!progress)return;
    $('ivValueMeter').value=(progress.ratio||0)*100;
    $('ivValueAmounts').innerHTML=(progress.percent===null?'':'<span>'+progress.percent+'%</span>')+
      '<span>'+h('usedValue',{value:formatYen(progress.usedYen)})+'</span><span>'+h('leftValue',{value:formatYen(progress.leftYen)})+'</span>';
  }
  function updateUsageFields(){
    const kind=$('ivItemKind').value,progress=M.progressKind(kind),level=(SIMPLE_ITEMS?itemDraft?.remaining:$('ivItemRemaining').value)||'new',finished=progress&&level==='finished';
    const holding=SIMPLE_ITEMS&&kind==='durable',canPauseGrouped=holding||SIMPLE_ITEMS&&itemDraft?.place==='system';
    const grouped=!!(itemDraft?.place==='stock'?itemDraft.groupId:$('ivItemGroup').value)&&!(holding&&itemDraft?.pauseHolding);
    if(!SIMPLE_ITEMS){
      $('ivItemRemainingField').hidden=!progress;
      $('ivDraftProgress').innerHTML=progress?progressButton(level,'cycle-draft-progress','','',kind)+'<span>'+esc(shortLevel(level))+'</span>':'';
    }
    if(SIMPLE_ITEMS){
      $('ivItemGroupSummary').textContent=M.groupById(state,$('ivItemGroup').value)?.name||'';
      renderValueProgress();
    }
    $('ivItemUseField').hidden=M.LIFE||(grouped&&!itemDraft?.stockMirrored&&!canPauseGrouped);
    const use=finished?'idle':canPauseGrouped&&grouped?'using':$('ivItemUse').value||'idle';
    renderTags('ivItemUse',['idle','using'].map(value=>tag(value,t(value),finished)),use);
    const system=grouped||finished||$('ivItemUse').value==='using';
    $('ivItemStockPlacement').hidden=!M.LIFE&&system&&!(M.STOCK_IS_HOLDINGS&&itemDraft?.place==='stock');$('ivItemSystemPageField').hidden=M.LIFE||grouped||!system||(M.MIRROR_STOCK_SYSTEM&&itemDraft?.place==='stock');
  }
  const photoFields={item:{file:'ivItemPhoto',preview:'ivEditPhoto',remove:'ivRemovePhoto',save:'ivSaveItem',message:'ivItemMessage'},group:{file:'ivGroupPhoto',preview:'ivGroupEditPhoto',remove:'ivGroupRemovePhoto',save:'ivSaveGroup',message:'ivGroupMessage'}};
  const photoDraft=kind=>kind==='group'?groupDraft:itemDraft;
  function renderEditPhoto(kind='item'){
    const draft=photoDraft(kind),fields=photoFields[kind];if(!draft)return;const url=imageURL(draft.image),photo=$(fields.preview);
    if(url)photo.src=url;else photo.removeAttribute('src');
    photo.hidden=!url;$(fields.remove).hidden=!url&&!draft.uploading;
    $(fields.save).disabled=!!draft.uploading;photo.classList.toggle('uploading',!!draft.uploading);
  }
  function openItem(id=null,options={}){
    if(!linkReady)return toast('syncing');if(unreadable)return;
    const item=id?M.itemById(state,id):null;if(id&&!item)return toast('stale');
    const stockGroup=M.stockGroupById(state,item?.stockGroupId||options.stockGroup),systemGroup=M.groupById(state,item?.groupId||options.systemGroup);
    const stockPage=M.pageById(state,'stock',stockGroup?.pageId)||activePage('stock'),category=stockGroup?(stockGroup.manual?(stockPage.id===M.firstPage(state,'stock')?'':stockPage.name):(stockGroup.name==='Uncategorized'?'':stockGroup.name)):'';
    const initialKind=item?.kind||(M.LIFE&&lifeArea==='daily'?'consumable':M.DEFAULT_KIND);
    const linked=purchasePrices.has(id),linkedPrice=purchasePrices.get(id);
    const stockMirrored=mode()==='stock'&&mirroredStockMember(item);
    itemDraft={id,place:mode(),stockMirrored,groupId:systemGroup?.id||null,bundleGroup:stockGroup?.id||'',original:signature(item),category:item?.category||'',kind:initialKind,remaining:item?.remaining||'new',inUse:item?(M.isUsing(item)||mirroredStockMember(item)):!!options.active,image:item?.image||'',manualPrice:item?.price||'',linked,linkedPrice,uploading:false,token:++uploadSequence};
    $('ivItemTitle').textContent=t(id?'editItem':'newItem');
    $('ivItemName').value=item?.name||'';if(!SIMPLE_ITEMS)$('ivItemCategory').value=item?.category??category??'';$('ivItemNote').value=item?.note||'';
    $('ivItemPrice').value=linked?M.priceText(linkedPrice):itemDraft.manualPrice;$('ivItemPrice').readOnly=linked&&!SIMPLE_ITEMS;$('ivItemPriceSource').hidden=!linked;
    $('ivItemKind').value=initialKind;if(!SIMPLE_ITEMS)$('ivItemRemaining').value=itemDraft.remaining;$('ivItemUse').value=itemDraft.inUse?'using':'idle';$('ivItemGroup').value=systemGroup?.id||'';
    if(SIMPLE_ITEMS){
      itemDraft.heldDays=item?M.holdingDays(item):0;
      $('ivItemUseCount').value=String(item?.useCount||0);
      $('ivItemHeldDays').value=String(itemDraft.heldDays);
      $('ivItemGroupDetails').open=false;
      $('ivItemStockGroupDetails').open=false;
    }
    $('ivItemStockPage').value=stockPage.id;$('ivItemStockGroup').value=stockGroup?.id||'';$('ivItemSystemPage').value=systemGroup?.pageId||item?.systemPageId||activePage('system').id;
    if(M.STOCK_BUNDLES)$('ivItemStockBundle').value=item?.stockBundle||options.stockBundle||'';
    itemOptions();$('ivItemPhoto').value='';$('ivDeleteItem').hidden=!id;message('ivItemMessage');renderEditPhoto();$('ivItemDialog').showModal();
  }
  function closeItem(){++uploadSequence;itemDraft=null;$('ivItemDialog').close();}
  async function uploadPhoto(kind='item'){
    const draft=photoDraft(kind),fields=photoFields[kind],file=$(fields.file).files?.[0];if(!draft||!file)return;
    const token=draft.token=++uploadSequence;draft.uploading=true;message(fields.message,'uploading');renderEditPhoto(kind);
    try{if(!global.CloudinaryAssets)throw new Error('no-image-service');const url=await global.CloudinaryAssets.uploadImage(file);if(photoDraft(kind)!==draft||draft.token!==token)return;if(!imageURL(url))throw new Error('invalid-image');draft.image=url;message(fields.message);}
    catch(error){if(photoDraft(kind)!==draft||draft.token!==token)return;console.warn('Techo inventory image upload failed:',error);message(fields.message,'uploadFailed',uploadDetail(error));}
    finally{if(photoDraft(kind)===draft&&draft.token===token){draft.uploading=false;$(fields.file).value='';renderEditPhoto(kind);}}
  }
  function clearPhoto(kind='item'){const draft=photoDraft(kind),fields=photoFields[kind];if(!draft)return;draft.token=++uploadSequence;draft.image='';draft.uploading=false;$(fields.file).value='';message(fields.message);renderEditPhoto(kind);}
  function saveItem(event){
    event.preventDefault();const draft=itemDraft;if(!draft)return;
    if(draft.uploading)return message('ivItemMessage','waitUpload');
    const fields={name:$('ivItemName').value.trim(),category:SIMPLE_ITEMS?draft.category:$('ivItemCategory').value.trim(),price:draft.linked&&!SIMPLE_ITEMS?draft.manualPrice:$('ivItemPrice').value.trim(),kind:$('ivItemKind').value,remaining:SIMPLE_ITEMS?draft.remaining:$('ivItemRemaining').value,inUse:M.LIFE?false:(M.STOCK_IS_HOLDINGS&&draft.place==='stock'&&draft.groupId&&!draft.stockMirrored?draft.inUse:$('ivItemUse').value==='using'),note:$('ivItemNote').value,image:draft.image,groupId:M.LIFE?null:(draft.place==='stock'?draft.groupId:$('ivItemGroup').value||null),stockGroupId:$('ivItemStockGroup').value||null,stockPageId:$('ivItemStockPage').value,systemPageId:$('ivItemSystemPage').value};
    if(SIMPLE_ITEMS&&draft.place==='system'&&draft.groupId&&draft.groupId===fields.groupId)fields.inUse=draft.inUse;
    if(SIMPLE_ITEMS&&fields.kind==='counted')fields.useCount=draftUnits('ivItemUseCount');
    if(SIMPLE_ITEMS&&fields.kind==='durable'){
      const days=draftUnits('ivItemHeldDays');
      if(days!==draft.heldDays)fields.totalHeldDays=days;
      if(draft.pauseHolding){fields.groupId=null;fields.inUse=false;}
      else if(draft.groupId&&draft.groupId===fields.groupId)fields.inUse=draft.inUse;
    }
    if(M.MIRROR_STOCK_SYSTEM&&draft.place==='stock')delete fields.systemPageId;
    if(M.STOCK_BUNDLES&&draft.place==='stock')fields.stockBundle=$('ivItemStockBundle').value.trim();
    if(!fields.name){$('ivItemName').focus();return;}
    try{
      const id=draft.id||M.makeId('item');
      const previous=draft.id?M.itemById(state,id):null;
      const E=global.StationeryEventsModel;
      const write=SIMPLE_ITEMS&&draft.id&&E?.saveInventoryEdit?next=>E.saveInventoryEdit(global.localStorage,next,id,draft.linkedPrice):undefined;
      commit(current=>{
        const actual=M.itemById(current,id);
        if(draft.id&&signature(actual)!==draft.original)throw new Error('stale');
        if(SIMPLE_ITEMS&&!$('ivItemStockPlacement').hidden){
          const destination=M.stockGroupById(current,fields.stockGroupId);
          if(!destination||destination.pageId!==fields.stockPageId||(unclassifiedStockGroup(destination)&&destination.id!==actual?.stockGroupId))throw new Error('choose-stock-group');
        }
        return draft.id?M.updateItem(current,id,fields):M.createItem(current,fields,id);
      },write);
      const saved=M.itemById(state,id);
      closeItem();
      if(draft.place==='stock')revealMirroredSystem(saved,previous);
      revealItem(saved,true);
      render();
      toast('saved');
    }catch(error){
      if(error?.message==='choose-stock-group'){
        const details=$('ivItemStockGroupDetails');details.open=true;details.querySelector('summary')?.focus();
        return message('ivItemMessage','chooseStockGroup');
      }
      showError(error,'ivItemMessage');
    }
  }
  function revealMirroredSystem(item,previous){
    if(mirroredStockMember(item)&&item.groupId!==previous?.groupId)expandedSystems.add(item.groupId);
  }
  function revealItem(item,selectPage=false){
    // An item edited from the full STOCK view must remain revealed there even
    // when its preferred working page is SYSTEM.
    const stayInStock=M.STOCK_IS_HOLDINGS&&mode()==='stock'&&(SIMPLE_ITEMS||M.isPresent(item));
    if(stayInStock||M.placement(item)==='stock'){
      const group=M.stockGroupById(state,item.stockGroupId);if(!group)return;
      if(selectPage&&(!SIMPLE_ITEMS||placeVisible('stock')))setPage('stock',group.pageId);
      if(SIMPLE_ITEMS&&M.isFinished(item)){
        if(placeVisible('stock')){
          const historyGroup=M.stockHistoryGroups(state,group.pageId).find(block=>block.group?.id===group.id);
          if(historyGroup){openHistoryPages.add(group.pageId);expandedHistoryGroups.add(historyGroup.key);}
        }
        return;
      }
      expandedStock.add(group.id);
      if(M.STOCK_BUNDLES&&item.stockBundle)expandedStockBundles.add(stockBundleKey(group.id,item.stockBundle));
    }else{
      if(selectPage&&(!SIMPLE_ITEMS||placeVisible('system')))setPage('system',item.systemPageId);
      if(item.groupId)expandedSystems.add(item.groupId);else setSectionOpen(item.systemPageId,M.isFinished(item)?'finished':'using');
    }
  }
  function deleteItem(){
    const draft=itemDraft,item=M.itemById(state,draft?.id);if(!item||!global.confirm(t('deleteConfirm',{name:item.name})))return;
    try{commit(current=>{if(signature(M.itemById(current,draft.id))!==draft.original)throw new Error('stale');return M.removeItem(current,draft.id);});closeItem();toast('deleted');}
    catch(error){showError(error,'ivItemMessage');}
  }
  function renderPicker(){
    const draft=groupDraft;if(!draft||metadataOnly(draft.place))return;
    const primary=draft.primary||'';if(primary)draft.selected.add(primary);
    const first=draft.items.find(item=>item.id===primary);
    $('ivPrimarySelection').innerHTML='<span>'+esc(first?.name||t('nonePrimary'))+'</span>'+(primary?'<button type="button" class="techo-tag" data-action="clear-primary">'+h('nonePrimary')+'</button>':'');
    const term=$('ivMemberQuery').value.trim().toLocaleLowerCase();
    const assigned=item=>draft.groupNames.get(item.groupId);
    const items=draft.items.filter(item=>!term||[item.name,item.category,assigned(item)].join(' ').toLocaleLowerCase().includes(term));
    $('ivMemberCount').textContent=t('selected',{n:draft.selected.size});
    $('ivMemberPicker').innerHTML=items.length?items.map(item=>{
      const selected=draft.selected.has(item.id),main=item.id===primary,meta=[item.category,assigned(item)].filter(Boolean).join(' · ');
      return '<div class="iv-picker-row"><button type="button" class="iv-picker-item'+(selected?' selected':'')+'" data-action="toggle-member" data-id="'+dataValue(item.id)+'" aria-pressed="'+selected+'"'+(main?' disabled':'')+'>'+media(item,true)+'<span class="iv-picker-copy"><strong>'+esc(item.name)+'</strong><small>'+esc(meta)+'</small></span><span class="iv-picker-check">'+(selected?'✓':'＋')+'</span></button>'+
        '<button type="button" class="techo-tag" data-action="set-primary" data-id="'+dataValue(item.id)+'" aria-pressed="'+main+'">'+h(main?'primary':'setPrimary')+'</button></div>';
    }).join(''):emptyView(draft.items.length?'noMatches':'noItems');
  }
  function groupEditorLabels(draft){
    const stock=draft.place==='stock';
    $('ivGroupTitle').textContent=t(stock?(draft.id?'editCollection':'newCollectionTitle'):(draft.id?'editGroup':'newGroup'));
    $('ivGroupNameLabel').textContent=t(stock?'collectionName':'groupName');if(!SIMPLE_ITEMS)$('ivGroupMembersLabel').textContent=t('members');$('ivDeleteGroup').textContent=t(stock?'deleteCollection':'deleteGroup');
  }
  function groupLayoutOptions(value){renderTags('ivGroupLayout',M.GROUP_LAYOUTS.map(layout=>tag(layout,t(layout==='grid'?'layoutGrid':'layoutList'))),M.GROUP_LAYOUTS.includes(value)?value:M.DEFAULT_GROUP_LAYOUT);}
  function openGroup(place=mode(),id=null){
    if(!linkReady)return toast('syncing');if(unreadable)return;const group=id?groupRecord(state,place,id):null;if(id&&!group)return toast('stale');
    groupDraft={place,id,original:id?groupSignature(state,place,id):null,originalRecord:signature(group||null),image:group?.image||'',uploading:false,token:++uploadSequence};
    if(!SIMPLE_ITEMS)$('ivGroupMembership').hidden=metadataOnly(place);
    if(!metadataOnly(place)){
      const items=state.items;
      Object.assign(groupDraft,{primary:group?.primaryId||'',items:items.map(item=>({...item})),assignments:new Map(items.map(item=>[item.id,item.groupId])),groupNames:new Map(state.groups.map(group=>[group.id,group.name])),selected:new Set(id?M.members(state,id).map(item=>item.id):[])});
      $('ivMemberQuery').value='';$('ivMemberQuery').hidden=items.length<=12;
    }
    groupEditorLabels(groupDraft);$('ivGroupName').value=group?.name||'';pageOptions(place,'ivGroupPage',group?.pageId||activePage(place).id);groupLayoutOptions(group?.layout);
    $('ivDeleteGroup').hidden=!id;$('ivGroupPhoto').value='';message('ivGroupMessage');renderEditPhoto('group');renderPicker();$('ivGroupDialog').showModal();
  }
  function closeGroup(){++uploadSequence;groupDraft=null;$('ivGroupDialog').close();}
  function saveGroup(event){
    event.preventDefault();const draft=groupDraft;if(!draft)return;
    if(draft.uploading)return message('ivGroupMessage','waitUpload');
    const fields={name:$('ivGroupName').value.trim(),pageId:$('ivGroupPage').value,image:draft.image,layout:$('ivGroupLayout').value};
    if(!fields.name){$('ivGroupName').focus();return;}
    try{
      const stock=draft.place==='stock',groupId=draft.id||M.makeId(stock?'stock_group':'group');
      commit(current=>{
        const existing=draft.id?groupRecord(current,draft.place,draft.id):null;
        if(draft.id&&(metadataOnly(draft.place)?signature(existing||null)!==draft.originalRecord:groupSignature(current,draft.place,draft.id)!==draft.original))throw new Error('stale');
        // Metadata-only forms preserve the latest membership.
        if(metadataOnly(draft.place)){
          if(stock)return M.saveStockGroup(current,fields,draft.id,groupId);
          return M.saveGroup(current,{...fields,primaryId:existing?.primaryId||null,memberIds:draft.id?M.members(current,draft.id).map(item=>item.id):[]},draft.id,groupId);
        }
        const memberIds=[...draft.selected];
        for(const id of memberIds){const item=M.itemById(current,id);if(!item||draft.assignments.get(id)!==item.groupId)throw new Error('stale');}
        return M.saveGroup(current,{...fields,primaryId:draft.primary||null,memberIds},draft.id,groupId);
      });
      closeGroup();setPage(draft.place,fields.pageId);(stock?expandedStock:expandedSystems).add(groupId);render();toast('saved');
    }catch(error){showError(error,'ivGroupMessage');}
  }
  function deleteGroup(){
    const draft=groupDraft;if(!draft)return;const stock=draft.place==='stock',group=groupRecord(state,draft.place,draft.id);if(!group)return;
    const warning=M.COLLECTION&&group.catalogGroups?.length?t('deleteCatalogCollection',{name:group.name}):t(stock?'deleteCollectionConfirm':'dissolveConfirm',{name:group.name});if(!global.confirm(warning))return;
    try{commit(current=>{if(groupSignature(current,draft.place,draft.id)!==draft.original)throw new Error('stale');return (stock?M.removeStockGroup:M.removeGroup)(current,draft.id);});closeGroup();(stock?expandedStock:expandedSystems).delete(group.id);render();toast(stock?'deleted':'dissolved');}catch(error){showError(error,'ivGroupMessage');}
  }
  const bundleSignature=(data,id,bundle)=>signature(M.stockBundleMembers(data,id,bundle).map(item=>item.id).sort());
  function openBundle(groupId,bundle){
    if(!M.STOCK_BUNDLES||!linkReady||unreadable)return;
    if(!M.stockGroupById(state,groupId)||!M.stockBundleMembers(state,groupId,bundle).length)return toast('stale');
    bundleDraft={groupId,bundle,original:bundleSignature(state,groupId,bundle)};
    $('ivBundleName').value=bundle;message('ivBundleMessage');$('ivBundleDialog').showModal();
  }
  function closeBundle(){bundleDraft=null;$('ivBundleDialog').close();}
  function applyBundle(value){
    const draft=bundleDraft;if(!draft)return;
    try{
      commit(current=>{if(bundleSignature(current,draft.groupId,draft.bundle)!==draft.original)throw new Error('stale');return M.renameStockBundle(current,draft.groupId,draft.bundle,value);});
      expandedStockBundles.delete(stockBundleKey(draft.groupId,draft.bundle));
      if(value)expandedStockBundles.add(stockBundleKey(draft.groupId,value));
      closeBundle();render();toast('saved');
    }catch(error){showError(error,'ivBundleMessage');}
  }
  function saveBundle(event){event.preventDefault();const name=$('ivBundleName').value.trim();if(!name)return message('ivBundleMessage','invalidBundle');applyBundle(name);}
  function removeBundle(){if(bundleDraft&&global.confirm(t('removeBundleConfirm',{name:bundleDraft.bundle})))applyBundle('');}
  const historySignature=(data,id)=>signature([M.groupById(data,id),M.members(data,id)]);
  function currentDate(){const d=new Date();if(d.getHours()<4)d.setDate(d.getDate()-1);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
  function historyOptions(){
    const draft=historyDraft;if(!draft)return;
    const value=$('ivHistoryItem').value;
    renderTags('ivHistoryItem',draft.items.map(item=>tag(item.id,item.name)),draft.items.some(item=>item.id===value)?value:draft.items[0].id);
  }
  function openHistory(id){
    if(!linkReady)return toast('syncing');if(unreadable||$('ivHistoryDialog').open)return;
    const group=M.groupById(state,id);if(!group)return toast('stale');
    const items=loggableItems(state,id);if(!items.length)return toast('noCompletedItem');
    const selected=items.find(item=>item.id===group.primaryId)||items.find(M.isPresent)||items[0];
    historyDraft={groupId:id,pageId:group.pageId,original:historySignature(state,id),items:items.map(item=>({...item})),newId:M.makeId('history')};
    $('ivHistoryItem').value=selected.id;$('ivHistoryDate').value=currentDate();historyOptions();message('ivHistoryMessage');$('ivHistoryDialog').showModal();
  }
  function closeHistory(){historyDraft=null;$('ivHistoryDialog').close();}
  function saveHistory(event){
    event.preventDefault();const draft=historyDraft;if(!draft)return;
    const fields={completedId:$('ivHistoryItem').value,date:$('ivHistoryDate').value};
    if(!fields.date)return message('ivHistoryMessage','invalidHistoryDate');
    try{
      refreshPurchasePrices();
      commit(current=>{if(historySignature(current,draft.groupId)!==draft.original)throw new Error('stale');return M.logCompletion(current,draft.groupId,fields,draft.newId,purchasePrices);});
      const entry=M.historyById(state,draft.newId),pageId=SIMPLE_ITEMS?M.historyPageId(state,entry,historyPlace):draft.pageId;
      if(SIMPLE_ITEMS){
        const group=M.stockHistoryGroups(state,pageId).find(block=>block.rows.some(row=>row.entry?.id===entry.id));
        if(group)expandedHistoryGroups.add(group.key);
      }
      closeHistory();openHistoryPages.add(pageId);expandedHistory.add(draft.newId);render();toast('saved');
    }catch(error){showError(error,'ivHistoryMessage');}
  }
  function deleteHistory(id){
    if(!linkReady||unreadable)return;const entry=M.historyById(state,id);if(!entry)return toast('stale');
    if(!global.confirm(t('deleteHistoryConfirm',{name:entry.name})))return;
    try{commit(current=>{if(signature(M.historyById(current,id))!==signature(entry))throw new Error('stale');return M.removeHistory(current,id);});expandedHistory.delete(id);render();toast('deleted');}catch(error){showError(error);}
  }
  function cycleProgress(id){
    if(!linkReady)return toast('syncing');const shown=M.itemById(state,id);
    if(!shown||!M.hasProgress(shown)||(SIMPLE_ITEMS&&(mode()!=='system'||M.placement(shown)!=='system'||M.isFinished(shown))))return;
    try{
      if(SIMPLE_ITEMS)refreshPurchasePrices();
      commit(current=>{const actual=M.itemById(current,id);if(!actual||actual.kind!==shown.kind||actual.remaining!==shown.remaining||(SIMPLE_ITEMS&&actual.groupId!==shown.groupId))throw new Error('stale');return M.cycleRemaining(current,id,{date:currentDate(),purchasePrices});});
      revealItem(M.itemById(state,id),true);render();
    }catch(error){showError(error);}
  }
  function recordUse(id){
    if(!SIMPLE_ITEMS||!linkReady||mode()!=='system')return;
    const shown=M.itemById(state,id);if(shown?.kind!=='counted'||M.placement(shown)!=='system')return;
    try{
      commit(current=>{
        const item=M.itemById(current,id);
        if(item?.kind!=='counted'||item.groupId!==shown.groupId||M.placement(item)!=='system')throw new Error('stale');
        return M.updateItem(current,id,{useCount:(item.useCount||0)+1});
      });
    }catch(error){showError(error);}
  }
  function restoreCompletion(id){
    if(!SIMPLE_ITEMS||mode()!=='stock'||!linkReady)return;
    const shown=M.itemById(state,id);if(!shown||!M.isFinished(shown))return;
    if(!global.confirm(t('restoreCompletionConfirm')))return;
    try{
      commit(current=>{if(signature(M.itemById(current,id))!==signature(shown))throw new Error('stale');return M.restoreCompletion(current,id);});
      const saved=M.itemById(state,id);
      if(saved.groupId)expandedSystems.add(saved.groupId);
      revealItem(saved,true);render();
    }catch(error){showError(error);}
  }
  function toggleUse(id){
    if(!linkReady)return toast('syncing');const shown=M.itemById(state,id);if(!shown)return;
    const stock=mode()==='stock',using=item=>M.isUsing(item)||(stock&&mirroredStockMember(item)),wasUsing=using(shown);
    try{
      commit(current=>{
        const actual=M.itemById(current,id);
        if(!actual||using(actual)!==wasUsing||actual.kind!==shown.kind||M.isFinished(actual)||actual.groupId!==shown.groupId||(stock&&(actual.stockGroupId!==shown.stockGroupId||actual.systemPlacement!==shown.systemPlacement)))throw new Error('stale');
        return M.setUsing(current,id,!wasUsing);
      });
      const saved=M.itemById(state,id);if(stock)revealMirroredSystem(saved,shown);
      revealItem(saved,true);render();
    }catch(error){showError(error);}
  }
  function navigatePage(place,id){
    if(!M.pageById(state,place,id))return;
    arrangingPlace='';setPage(place,id);render();global.scrollTo(0,0);
    if(SIMPLE_ITEMS)global.revealTechoSubpage?.($(prefix(place)+'Tabs'));
  }
  function pageEditorLabels(draft){
    const heading=draft.mode==='heading';
    $('ivPageTitle').textContent=t(heading?'editHeadingTitle':draft.id?'editPageTitle':'newPageTitle');
    $('ivPageNameLabel').textContent=t(heading?'headingName':'pageName');$('ivPageName').maxLength=heading?100:40;
  }
  function openPageEditor(place,id=null,editMode='tab'){
    if(!linkReady)return toast('syncing');if(unreadable||$('ivPageDialog').open)return;
    const page=id?M.pageById(state,place,id):null;if(id&&!page)return toast('stale');
    const field=editMode==='heading'?'heading':'name';
    pageDraft={place,id,mode:editMode,field,original:signature(page?.[field]),newId:M.makeId(place+'_page')};
    arrangingPlace='';lastNameTap=null;renderPageTabs(place);pageEditorLabels(pageDraft);
    $('ivPageName').value=page?.[field]||'';message('ivPageMessage');$('ivPageDialog').showModal();
  }
  function closePage(){pageDraft=null;$('ivPageDialog').close();}
  function savePage(event){
    event.preventDefault();const draft=pageDraft;if(!draft)return;
    const name=$('ivPageName').value.trim();if(!name)return $('ivPageName').focus();
    try{
      commit(current=>{
        if(!draft.id)return M.addPage(current,draft.place,name,draft.newId);
        const page=M.pageById(current,draft.place,draft.id);if(!page||signature(page[draft.field])!==draft.original)throw new Error('stale');
        return (draft.mode==='heading'?M.setPageHeading:M.renamePage)(current,draft.place,draft.id,name);
      });
      closePage();if(!draft.id)navigatePage(draft.place,draft.newId);toast('saved');
    }catch(error){showError(error,'ivPageMessage');}
  }
  function deletePage(place,id){
    if(arrangingPlace!==place||unreadable||!linkReady)return;
    const page=M.pageById(state,place,id),target=M.pages(state,place).find(entry=>entry.id!==id);
    if(!page)return toast('stale');if(!target)return toast('lastPage');
    if(!global.confirm(t('deletePageConfirm',{name:page.name,target:target.name})))return;
    const order=pageIds(place),wasActive=activePage(place).id===id;
    try{commit(current=>{if(signature(M.pages(current,place).map(entry=>entry.id))!==signature(order))throw new Error('stale');return M.removePage(current,place,id);});if(wasActive)navigatePage(place,target.id);toast('deleted');}catch(error){showError(error);}
  }
  function nameTap(place,editMode,id){
    const now=Date.now(),previous=lastNameTap;
    if(previous?.place===place&&previous.id===id&&previous.mode===editMode&&now-previous.at<=450){lastNameTap=null;openPageEditor(place,id,editMode);return;}
    lastNameTap={place,id,mode:editMode,at:now};if(editMode==='tab')navigatePage(place,id);
  }
  const columnPlace=action=>action==='toggle-stock-group'?'stock':action==='toggle-system'?'system':'';
  function groupTap(place,id,event){
    const expanded=place==='stock'?expandedStock:expandedSystems,wasOpen=expanded.has(id);
    const now=Number.isFinite(event.timeStamp)?event.timeStamp:Date.now(),previous=lastGroupTap;
    const paired=previous?.place===place&&previous.id===id&&now>=previous.at;
    // The first tap expands immediately. A second tap on the same column
    // within the double-tap interval restores the original folding state and
    // edits it, even on touch screens or after the rows have been re-rendered.
    if(event.detail!==0&&paired&&now-previous.at<=450){
      lastGroupTap=null;
      previous.wasOpen?expanded.add(id):expanded.delete(id);
      render();openGroup(place,id);return;
    }
    lastGroupTap=event.detail!==0?{place,id,at:now,wasOpen,paired}:null;
    wasOpen?expanded.delete(id):expanded.add(id);render();
  }
  function onNameEdit(event){
    const button=event.target.closest?.('[data-action="page-tab"],[data-action="heading-tap"],[data-action="toggle-stock-group"],[data-action="toggle-system"]');
    if(!button||(event.type==='keydown'&&event.key!=='F2'))return;
    const column=columnPlace(button.dataset.action),id=button.dataset.id;
    if(column){
      if(suppressSortClick||sortPress?.held||groupDraft)return;
      // Native dblclick is a fallback for a slower system double-click
      // interval. It must follow a genuine click, not a released drag.
      if(event.type==='dblclick'&&(!lastGroupTap?.paired||lastGroupTap.place!==column||lastGroupTap.id!==id))return;
      event.preventDefault();lastGroupTap=null;lastNameTap=null;openGroup(column,id);return;
    }
    if(suppressPageClick||!['page-tab','heading-tap'].includes(button.dataset.action))return;
    const place=button.dataset.place,tab=button.dataset.action==='page-tab';if(!PLACES.includes(place))return;
    event.preventDefault();lastNameTap=null;openPageEditor(place,tab?button.dataset.id:activePage(place).id,tab?'tab':'heading');
  }
  function startPagePress(event){
    if(!pagePress)suppressPageClick=false;
    const node=event.target.closest?.('[data-action="page-tab"]');if(!node||pagePress||event.button!==0||unreadable||!linkReady)return;
    const {place,id}=node.dataset;if(!PLACES.includes(place))return;
    const nav=$(prefix(place)+'Tabs'),press=pagePress={place,id,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,scroll:nav.scrollLeft||0,order:pageIds(place),held:false,moved:false};
    press.timer=setTimeout(()=>{
      if(pagePress!==press||press.moved)return;
      press.held=true;lastNameTap=null;arrangingPlace=place;pageOrder=press.order.slice();
      try{nav.setPointerCapture?.(press.pointerId);}catch{}
      for(const key of PLACES)renderPageTabs(key);
    },460);
  }
  function movePagePress(event){
    const press=pagePress;if(!press||press.pointerId!==event.pointerId)return;
    const dx=event.clientX-press.startX,dy=event.clientY-press.startY,nav=$(prefix(press.place)+'Tabs');
    if(!press.held){if(Math.hypot(dx,dy)>8){press.moved=true;clearTimeout(press.timer);lastNameTap=null;}if(press.moved&&Math.abs(dx)>Math.abs(dy)){nav.scrollLeft=press.scroll-dx;event.preventDefault();}return;}
    if(Math.abs(dx)>4||Math.abs(dy)>4)press.moved=true;if(!press.moved)return;
    event.preventDefault();const bounds=nav.getBoundingClientRect();
    if(event.clientX>bounds.right-20)nav.scrollLeft+=16;else if(event.clientX<bounds.left+20)nav.scrollLeft-=16;
    const others=Array.from($(prefix(press.place)+'CustomTabs').querySelectorAll('[data-category]')).filter(node=>node.dataset.category!==press.id);
    const before=others.find(node=>{const rect=node.getBoundingClientRect();return event.clientX<rect.left+rect.width/2;});
    const order=others.map(node=>node.dataset.category);order.splice(before?order.indexOf(before.dataset.category):order.length,0,press.id);
    if(order.length===press.order.length&&signature(pageOrder)!==signature(order)){pageOrder=order;renderPageTabs(press.place);}
  }
  function finishPagePress(event,cancelled=false){
    const press=pagePress;if(!press||press.pointerId!==event.pointerId)return;
    clearTimeout(press.timer);const order=pageOrder;pagePress=null;pageOrder=null;
    if(press.held||press.moved){suppressPageClick=true;lastNameTap=null;}
    const nav=$(prefix(press.place)+'Tabs');try{if(nav.hasPointerCapture?.(press.pointerId))nav.releasePointerCapture(press.pointerId);}catch{}
    if(press.held&&!cancelled&&order&&signature(order)!==signature(press.order)){try{commit(current=>M.reorderPages(current,press.place,order,press.order));}catch(error){showError(error);}}
    else if(press.held)renderPageTabs(press.place);
  }
  const sortChildren=list=>Array.from(list.children||[]).filter(node=>typeof node.dataset?.ivSortKey==='string');
  const displayedSortKeys=list=>sortChildren(list).map(node=>node.dataset.ivSortKey);
  function reorderSortAt(press,y,x=press.lastX){
    const others=sortChildren(press.list).filter(node=>node!==press.row);
    const grid=press.list.dataset.ivSortLayout==='grid';
    const before=others.find(node=>{const rect=node.getBoundingClientRect();return grid?(y<rect.top||(y<rect.top+rect.height&&x<rect.left+rect.width/2)):y<rect.top+rect.height/2;})||null;
    const order=others.map(node=>node.dataset.ivSortKey);
    order.splice(before?order.indexOf(before.dataset.ivSortKey):order.length,0,press.row.dataset.ivSortKey);
    if(signature(order)!==signature(displayedSortKeys(press.list)))press.list.insertBefore(press.row,before);
  }
  function sortAutoScroll(press){
    if(sortPress!==press||!press.held)return;
    const height=global.innerHeight||0,y=press.lastY,edge=64;
    if(press.moved&&height&&global.scrollBy){
      const navBottom=press.surface.querySelector?.('.se-subnav')?.getBoundingClientRect?.()?.bottom||0;
      const topEdge=Math.max(edge,Math.min(height/3,navBottom+24));
      const delta=y<topEdge?-Math.ceil((topEdge-y)/5):y>height-edge?Math.ceil((y-height+edge)/5):0;
      if(delta){global.scrollBy(0,Math.max(-18,Math.min(18,delta)));reorderSortAt(press,y);}
    }
    if(global.requestAnimationFrame)press.frame=global.requestAnimationFrame(()=>sortAutoScroll(press));
  }
  function beginSortPress(target,kind,id,x,y){
    if(sortPress||!linkReady||unreadable)return;
    const handle=target.closest?.('[data-iv-sort-handle]'),row=handle?.closest?.('[data-iv-sort-key]'),list=row?.parentElement;
    if(!row||!list?.dataset?.ivSortScope)return;
    const spec={scope:list.dataset.ivSortScope,pageId:list.dataset.ivSortPage||'',groupId:list.dataset.ivSortGroup||'',bundle:list.dataset.ivSortBundle||''};
    let expected;
    try{expected=M.sortKeys(state,spec);}catch{return;}
    if(expected.length<2||signature(displayedSortKeys(list))!==signature(expected))return;
    const surface=mode()==='system'?systemRoot:stockRoot;
    const press=sortPress={kind,id,row,list,surface,spec,expected,startX:x,startY:y,lastX:x,lastY:y,held:false,moved:false};
    press.timer=setTimeout(()=>{
      if(sortPress!==press||list.isConnected===false)return;
      press.held=true;lastGroupTap=null;row.classList.toggle('iv-sort-dragging',true);press.surface.classList.toggle('iv-sorting',true);
      if(kind==='pointer'){try{press.surface.setPointerCapture?.(id);}catch{}}
      sortAutoScroll(press);
    },460);
  }
  function clearSortPress(){
    const press=sortPress;if(!press)return null;
    sortPress=null;clearTimeout(press.timer);
    if(press.frame!==undefined)global.cancelAnimationFrame?.(press.frame);
    if(press.held){
      suppressSortClick=true;lastGroupTap=null;press.row.classList.toggle('iv-sort-dragging',false);press.surface.classList.toggle('iv-sorting',false);
      if(press.kind==='pointer'){try{if(press.surface.hasPointerCapture?.(press.id))press.surface.releasePointerCapture(press.id);}catch{}}
    }
    return press;
  }
  function moveSortPress(kind,id,x,y,ev){
    const press=sortPress;if(!press||press.kind!==kind||press.id!==id)return;
    const distance=Math.hypot(x-press.startX,y-press.startY);
    if(!press.held){if(distance>8){lastGroupTap=null;clearSortPress();}return;}
    if(kind==='touch'&&ev.cancelable===false){finishSortPress(kind,id,true);return;}
    ev.preventDefault();press.lastX=x;press.lastY=y;
    if(distance>4)press.moved=true;
    if(press.moved)reorderSortAt(press,y,x);
  }
  function finishSortPress(kind,id,cancelled=false){
    const press=sortPress;if(!press||press.kind!==kind||press.id!==id)return;
    const order=displayedSortKeys(press.list),changed=signature(order)!==signature(press.expected);
    clearSortPress();
    if(!press.held||!changed)return;
    if(cancelled||press.list.isConnected===false){render();return;}
    try{commit(current=>M.reorder(current,press.spec,order,press.expected));}catch(error){showError(error);}
  }
  function startSortPointer(ev){
    if(!sortPress)suppressSortClick=false;
    if(ev.pointerType==='touch'||ev.button!==0)return;
    beginSortPress(ev.target,'pointer',ev.pointerId,ev.clientX,ev.clientY);
  }
  function startSortTouch(ev){
    if(!sortPress)suppressSortClick=false;
    if(ev.touches.length!==1){if(sortPress?.kind==='touch')finishSortPress('touch',sortPress.id,true);return;}
    const point=ev.touches[0];
    beginSortPress(ev.target,'touch',point.identifier,point.clientX,point.clientY);
  }
  function moveSortTouch(ev){
    const press=sortPress;if(press?.kind!=='touch')return;
    if(ev.touches.length!==1){finishSortPress('touch',press.id,true);return;}
    const point=Array.from(ev.touches).find(t=>t.identifier===press.id);
    if(point)moveSortPress('touch',point.identifier,point.clientX,point.clientY,ev);
  }
  function finishSortTouch(ev,cancelled=false){
    const press=sortPress;if(press?.kind!=='touch')return;
    if(!cancelled&&!Array.from(ev.changedTouches||[]).some(t=>t.identifier===press.id))return;
    if(press.held&&ev.cancelable)ev.preventDefault();
    finishSortPress('touch',press.id,cancelled);
  }
  // Order is committed on release; a fresh outside press simply closes
  // arrangement mode. Ignore the synthetic click emitted by the drag itself.
  function settlePageArrangement(event){
    if(!arrangingPlace||pagePress||suppressPageClick)return;
    const control=event.target?.closest?.('[data-action]')?.dataset;
    if(control?.place===arrangingPlace&&['page-tab','delete-page'].includes(control.action))return;
    const place=arrangingPlace;arrangingPlace='';lastNameTap=null;renderPageTabs(place);
  }
  function installSorting(){
    global.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      if(lastGroupTap){
        const control=event.target?.closest?.('[data-action]')?.dataset;
        if(columnPlace(control?.action)!==lastGroupTap.place||control?.id!==lastGroupTap.id)lastGroupTap=null;
      }
      if(pagePress)return;
      suppressPageClick=false;settlePageArrangement(event);
    },true);
    global.addEventListener('click',settlePageArrangement,true);
    for(const surface of [$('viewInventory'),$('viewSystem')].filter(Boolean)){
      surface.addEventListener('contextmenu',event=>{if(event.target.closest?.('[data-iv-sort-handle],[data-action="page-tab"]'))event.preventDefault();});
      surface.addEventListener('pointerdown',event=>{startPagePress(event);startSortPointer(event);});
      surface.addEventListener('touchstart',startSortTouch,{passive:true});
      surface.addEventListener('touchmove',moveSortTouch,{passive:false});
      surface.addEventListener('touchend',event=>finishSortTouch(event),{passive:false});
      surface.addEventListener('touchcancel',event=>finishSortTouch(event,true),{passive:false});
    }
    global.addEventListener('pointermove',event=>{movePagePress(event);moveSortPress('pointer',event.pointerId,event.clientX,event.clientY,event);},{passive:false});
    global.addEventListener('pointerup',event=>{finishPagePress(event);finishSortPress('pointer',event.pointerId);});
    global.addEventListener('pointercancel',event=>{finishPagePress(event,true);finishSortPress('pointer',event.pointerId,true);});
    global.addEventListener('blur',()=>{if(pagePress)finishPagePress({pointerId:pagePress.pointerId},true);if(sortPress)finishSortPress(sortPress.kind,sortPress.id,true);});
  }
  function initStickyNav(){
    const bar=document.querySelector?.('.top-bar');if(!bar)return;
    const update=()=>{const height=bar.getBoundingClientRect().height;if(Number.isFinite(height)&&height>0)for(const surface of [stockRoot,systemRoot].filter(Boolean))surface.style.setProperty('--se-sticky-top',height+'px');};
    update();if(typeof global.ResizeObserver==='function')new global.ResizeObserver(update).observe(bar);
    global.addEventListener('resize',update);
  }
  function onClick(event){
    if(suppressSortClick){suppressSortClick=false;lastGroupTap=null;event.preventDefault();return;}
    settlePageArrangement(event);
    const button=event.target.closest('[data-action]');if(!button||button.disabled){lastGroupTap=null;return;}
    const {action,id,active,stockGroup,stockBundle,systemGroup}=button.dataset,place=PLACES.includes(button.dataset.place)?button.dataset.place:mode();
    if(!columnPlace(action))lastGroupTap=null;
    if(action!=='page-tab'&&action!=='heading-tap')lastNameTap=null;
    if(action==='page-tab'){if(!suppressPageClick)nameTap(place,'tab',id);suppressPageClick=false;}
    else if(action==='heading-tap')nameTap(place,'heading',activePage(place).id);
    else if(action==='new-page')openPageEditor(place);
    else if(action==='close-page')closePage();
    else if(action==='delete-page')deletePage(place,id);
    else if(action==='toggle-stock-group')groupTap('stock',id,event);
    else if(action==='toggle-stock-bundle'&&M.STOCK_BUNDLES){const key=stockBundleKey(stockGroup,stockBundle);expandedStockBundles.has(key)?expandedStockBundles.delete(key):expandedStockBundles.add(key);render();}
    else if(action==='edit-stock-bundle')openBundle(stockGroup,stockBundle);
    else if(action==='close-stock-bundle')closeBundle();
    else if(action==='remove-stock-bundle')removeBundle();
    else if(action==='toggle-system')groupTap('system',id,event);
    else if(action==='toggle-system-section'){const page=activePage('system').id;setSectionOpen(page,id,!sectionOpen(page,id));render();}
    else if(action==='toggle-history'){openHistoryPages.has(id)?openHistoryPages.delete(id):openHistoryPages.add(id);render();}
    else if(action==='toggle-history-group'){expandedHistoryGroups.has(id)?expandedHistoryGroups.delete(id):expandedHistoryGroups.add(id);render();}
    else if(action==='toggle-history-entry'){expandedHistory.has(id)?expandedHistory.delete(id):expandedHistory.add(id);render();}
    else if(action==='log-completion')openHistory(id);
    else if(action==='close-history')closeHistory();
    else if(action==='delete-history')deleteHistory(id);
    else if(action==='add-item')openItem(null,{stockGroup,stockBundle,systemGroup,active:active==='true'});
    else if(action==='edit-item')openItem(id);
    else if(action==='add-group')openGroup(place);
    else if(action==='edit-group')openGroup(place,id);
    else if(action==='close-item')closeItem();
    else if(action==='close-group')closeGroup();
    else if(action==='select-image')$('ivItemPhoto').click();
    else if(action==='remove-image')clearPhoto();
    else if(action==='select-group-image')$('ivGroupPhoto').click();
    else if(action==='remove-group-image')clearPhoto('group');
    else if(action==='delete-item')deleteItem();
    else if(action==='delete-group')deleteGroup();
    else if(action==='toggle-use')toggleUse(id);
    else if(action==='restore-completion')restoreCompletion(id);
    else if(action==='cycle-progress')cycleProgress(id);
    else if(action==='record-use')recordUse(id);
    else if(action==='add-draft-use'&&SIMPLE_ITEMS&&itemDraft&&$('ivItemKind').value==='counted'){
      $('ivItemUseCount').value=String(Math.max(0,Math.floor(draftUnits('ivItemUseCount')))+1);renderValueProgress();
    }
    else if(action==='cycle-draft-progress'&&!SIMPLE_ITEMS&&itemDraft&&M.progressKind($('ivItemKind').value)){$('ivItemRemaining').value=M.nextLevel($('ivItemRemaining').value);updateUsageFields();}
    else if(action==='toggle-member'&&groupDraft&&!metadataOnly(groupDraft.place)){if(groupDraft.primary===id)return;groupDraft.selected.has(id)?groupDraft.selected.delete(id):groupDraft.selected.add(id);renderPicker();}
    else if(action==='set-primary'&&!SIMPLE_ITEMS&&groupDraft?.place==='system'){groupDraft.primary=id;groupDraft.selected.add(id);const item=groupDraft.items.find(item=>item.id===id);if(item&&!$('ivGroupName').value.trim())$('ivGroupName').value=item.name;renderPicker();}
    else if(action==='clear-primary'&&!SIMPLE_ITEMS&&groupDraft?.place==='system'){groupDraft.primary='';renderPicker();}
  }
  function onChange(event){
    if(['ivItemKind','ivItemRemaining','ivItemUse','ivItemGroup'].includes(event.target.id)){
      if(SIMPLE_ITEMS&&itemDraft&&event.target.id==='ivItemUse'){
        const idle=$('ivItemUse').value==='idle';
        if(itemDraft.place==='stock'&&$('ivItemKind').value==='durable')itemDraft.pauseHolding=idle;
        if(itemDraft.place==='system'&&idle&&$('ivItemGroup').value){$('ivItemGroup').value='';itemOptions();return;}
      }
      updateUsageFields();
    }
    else if(event.target.id==='ivItemStockPage')stockGroupOptions();
    else if(event.target.id==='ivItemStockGroup')updateStockGroupSelection();
    else if(event.target.id==='ivItemPhoto')uploadPhoto();
    else if(event.target.id==='ivGroupPhoto')uploadPhoto('group');
  }
  function onInput(event){
    const id=event.target.id;
    if(id==='ivMemberQuery')renderPicker();
    else if(['ivItemPrice','ivItemUseCount','ivItemHeldDays'].includes(id))renderValueProgress();
  }
  function languageChange(){
    applyLabels();render();
    if(itemDraft){$('ivItemTitle').textContent=t(itemDraft.id?'editItem':'newItem');itemOptions();message('ivItemMessage',$('ivItemMessage').dataset.message,$('ivItemMessage').dataset.detail);}
    if(groupDraft){groupEditorLabels(groupDraft);pageOptions(groupDraft.place,'ivGroupPage',$('ivGroupPage').value);groupLayoutOptions($('ivGroupLayout').value);renderPicker();message('ivGroupMessage',$('ivGroupMessage').dataset.message);}
    if(pageDraft){pageEditorLabels(pageDraft);message('ivPageMessage',$('ivPageMessage').dataset.message);}
    if(historyDraft){historyOptions();message('ivHistoryMessage',$('ivHistoryMessage').dataset.message);}
    if(bundleDraft)message('ivBundleMessage',$('ivBundleMessage').dataset.message);
  }
  let linkReady=typeof global.CloudSync?.whenReady!=='function';
  function openStoredItem(id){
    if(!root||!linkReady||itemDraft||groupDraft||pageDraft||historyDraft||bundleDraft)return false;refresh();
    const item=M.itemById(state,id);if(unreadable||!item)return false;
    const fromEvents=$('viewEvents')?.classList.contains('active');
    const destination=M.placement(item);
    if(typeof global.switchTechoTab==='function')global.switchTechoTab(destination);
    revealItem(item,true);
    linkedFromEvents=!!fromEvents;render();openItem(id);return true;
  }
  function openLinkedInventoryItem(){
    if(!linkReady)return;
    const id=new URLSearchParams(global.location.search).get('inventoryItem');if(!id||!openStoredItem(id))return;
    try{const url=new URL(global.location.href);url.searchParams.delete('inventoryItem');global.history.replaceState(global.history.state,'',url.pathname+url.search+url.hash);}catch(error){}
  }
  function refreshLinkedInventory(){refresh();openLinkedInventoryItem();}
  function setLifeArea(area){
    if(!M.LIFE||!M.LIFE_AREAS.includes(area))return false;
    if(area===lifeArea)return true;
    if(itemDraft||groupDraft||pageDraft||historyDraft)return false;
    if(pagePress)finishPagePress({pointerId:pagePress.pointerId},true);
    if(sortPress)finishSortPress(sortPress.kind,sortPress.id,true);
    lifeArea=area;global.LifeInventoryArea=area;
    selectedPages.stock=rememberedPage('stock');selectedPages.system='';
    expandedStock.clear();expandedSystems.clear();expandedHistory.clear();openHistoryPages.clear();systemFolds.clear();
    arrangingPlace='';lastNameTap=null;lastGroupTap=null;pageOrder=null;suppressPageClick=false;suppressSortClick=false;
    state=M.empty(area);unreadable=false;refresh();return true;
  }
  function mount(){
    if(root)return;const dialogs=$('ivDialogRoot'),stock=$('ivContent'),systems=$('ivSystemContent');if(!dialogs||!stock||(!M.LIFE&&!systems))return;
    root=dialogs;stockRoot=stock;systemRoot=systems;
    root.innerHTML=markup();stockRoot.innerHTML=pageMarkup('stock');if(!M.LIFE)systemRoot.innerHTML=pageMarkup('system');applyLabels();initStickyNav();
    for(const surface of [root,$('viewInventory'),$('viewSystem')].filter(Boolean)){surface.addEventListener('click',onClick);surface.addEventListener('change',onChange);surface.addEventListener('input',onInput);}
    for(const surface of [$('viewInventory'),$('viewSystem')].filter(Boolean)){surface.addEventListener('dblclick',onNameEdit);surface.addEventListener('keydown',onNameEdit);}
    installSorting();
    $('ivItemForm').addEventListener('submit',saveItem);$('ivGroupForm').addEventListener('submit',saveGroup);$('ivPageForm').addEventListener('submit',savePage);$('ivHistoryForm').addEventListener('submit',saveHistory);
    if(M.STOCK_BUNDLES){$('ivBundleForm').addEventListener('submit',saveBundle);$('ivBundleDialog').addEventListener('close',()=>{if(!$('ivBundleDialog').open)bundleDraft=null;});}
    $('ivItemDialog').addEventListener('close',()=>{if(!$('ivItemDialog').open){++uploadSequence;itemDraft=null;}});
    $('ivGroupDialog').addEventListener('close',()=>{if(!$('ivGroupDialog').open){++uploadSequence;groupDraft=null;}});
    $('ivPageDialog').addEventListener('close',()=>{if(!$('ivPageDialog').open)pageDraft=null;});
    $('ivHistoryDialog').addEventListener('close',()=>{if(!$('ivHistoryDialog').open)historyDraft=null;});
    global.addEventListener('storage',event=>{if(event.key===M.KEY||event.key===global.StationeryEventsModel?.KEY||event.key===null)refreshLinkedInventory();});
    const releaseLink=()=>{linkReady=true;refreshLinkedInventory();};
    global.addEventListener('liminal-cloud-ready',releaseLink);
    if(!linkReady)Promise.resolve().then(()=>global.CloudSync.whenReady()).then(releaseLink,releaseLink);
    global.addEventListener('omniverse:languagechange',languageChange);refreshLinkedInventory();
    const place=mode();if(SIMPLE_ITEMS&&placeVisible(place))global.revealTechoSubpage?.($(prefix(place)+'Tabs'));
  }
  global.TechoInventoryPage={mount,refresh,openStoredItem,back,setLifeArea};
})(window);
