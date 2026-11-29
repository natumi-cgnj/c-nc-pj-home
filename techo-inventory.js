/* STOCK and SYSTEM are two views of one physical inventory. */
(function (global) {
  'use strict';
  const M = global.TechoInventoryModel;
  if (!M) return;
  const labels = {
    title: ['持有', '持ち物', 'Inventory'],
    all: ['全部', 'すべて', 'All'],
    consumable: ['消耗', '消耗', 'Consume'],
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
    search: ['搜索名称、类别、组合', '名前・カテゴリ・セットを検索', 'Search items, categories, sets'],
    searchGroups: ['搜索组合或物品', 'セット・アイテムを検索', 'Search sets or items'],
    allCategories: ['全部类别', 'すべてのカテゴリ', 'All categories'],
    allStatuses: ['全部状态', 'すべての状態', 'All states'],
    category: ['物品类别', 'アイテムのカテゴリ', 'Category'],
    kind: ['持有方式', '保有方法', 'Management type'],
    remaining: ['余量', '残量', 'Remaining'],
    usage: ['使用状态', '使用状態', 'Usage'],
    name: ['名称', '名前', 'Name'],
    note: ['备注', 'メモ', 'Notes'],
    image: ['照片', '写真', 'Photo'],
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
    nameHint: ['物品名称', 'アイテム名', 'Item name'],
    notebookCategory: ['本子', 'ノート', 'Notebook'],
    tapeCategory: ['纸胶带', 'マスキングテープ', 'Washi tape'],
    stickerCategory: ['贴纸', 'シール', 'Stickers'],
    penCategory: ['笔', 'ペン', 'Pen'],
    refillCategory: ['内页', 'リフィル', 'Refills'],
    charmCategory: ['挂件', 'チャーム', 'Charm'],
    accessoryCategory: ['配件', 'アクセサリー', 'Accessories'],
    storageCategory: ['收纳', '収納', 'Storage']
  };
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
  const imageURL = value => typeof value==='string'&&(/^https:\/\//i.test(value)||(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)&&value.length<=500000)) ? value : '';
  const categoriesSuggested = ['notebookCategory','tapeCategory','stickerCategory','penCategory','refillCategory','charmCategory','accessoryCategory','storageCategory'];
  const extraLabels={
    uncategorized:['未分类','未分類','Uncategorized'], back:['← 栏目','← カテゴリ','← Categories'],
    shortNew:['全新','新品','New'],shortLight:['稍用','少し使用','Light'],shortHalf:['一半','半分','Half'],
    shortLow:['少量','残り僅か','Low'],shortFinished:['用完','使い切り','Used up'],
    setPrimary:['设为主物品','メインにする','Make primary'],
    emptyCategory:['暂无记录','記録がありません','No records yet'],
    chooseMembers:['选择物品','アイテムを選択','Choose items'],
    systemHeading:['SYSTEM','SYSTEM','SYSTEM'], activeHeading:['IN USE','IN USE','IN USE'], completedHeading:['USED UP','USED UP','USED UP'], primaryHeading:['PRIMARY','PRIMARY','PRIMARY'], membersHeading:['MEMBERS','MEMBERS','MEMBERS'], syncing:['同步中…','同期中…','Syncing…']
  };
  Object.assign(labels,extraLabels);
  const levelKeys={new:'shortNew',light:'shortLight',half:'shortHalf',low:'shortLow',finished:'shortFinished'};
  const tag=(value,label,disabled=false)=>({value,label,disabled});
  const renderTags=(field,choices,value)=>global.TechoTags.render(field,choices,value);
  const shortLevel=level=>t(levelKeys[level]||level);
  const dataValue=value=>esc(value??'');
  const STOCK_KIND_KEY='techo_stock_kind_v1';
  function rememberedStockKind(){try{const kind=global.sessionStorage?.getItem(STOCK_KIND_KEY);if(M.KINDS.includes(kind))return kind;}catch{}return 'consumable';}
  let root,stockRoot,systemRoot,state=M.empty(),unreadable=false,stockKind=rememberedStockKind(),linkedFromEvents=false;
  function setStockKind(kind){stockKind=kind;try{global.sessionStorage?.setItem(STOCK_KIND_KEY,kind);}catch{}}
  let itemDraft=null,groupDraft=null,statusDraft=null,uploadSequence=0;
  const expandedStock=new Set(),expandedSystems=new Set(),expandedSections=new Set(['using']);
  const mode=()=>$('viewSystem')?.classList.contains('active')?'system':'stock';
  const stockKey=(kind,category)=>JSON.stringify([kind,category||'']);
  let sortPress=null,suppressSortClick=false;
  function applyLabels(scope=root){
    for(const node of scope.querySelectorAll('[data-iv-text]'))node.textContent=t(node.dataset.ivText);
    for(const node of scope.querySelectorAll('[data-iv-placeholder]'))node.placeholder=t(node.dataset.ivPlaceholder);
    for(const node of scope.querySelectorAll('[data-iv-aria]'))node.setAttribute('aria-label',t(node.dataset.ivAria));
  }
  function fieldTags(id,scroll=false){return '<input type="hidden" id="'+id+'"><div class="techo-tags'+(scroll?' techo-tags-scroll':'')+'" id="'+id+'Tags" role="group"></div>';}
  function markup(){return `
    <dialog class="iv-dialog" id="ivItemDialog" data-app-back-layer aria-labelledby="ivItemTitle">
      <form id="ivItemForm" class="iv-form" autocomplete="off">
        <div class="iv-dialog-head"><h2 id="ivItemTitle"></h2><button type="button" class="iv-close" data-action="close-item" data-close data-iv-aria="cancel">×</button></div>
        <label class="iv-label" for="ivItemName">${mark('name')}</label>
        <input type="text" id="ivItemName" maxlength="120" required autofocus>
        <label class="iv-label" for="ivItemCategory">${mark('category')}</label>
        <input type="text" id="ivItemCategory" maxlength="60">
        <div class="techo-tags" id="ivItemCategoryTags" role="group"></div>
        <div class="iv-label">${mark('kind')}</div>${fieldTags('ivItemKind')}
        <div id="ivItemRemainingField"><div class="iv-label">${mark('remaining')}</div>${fieldTags('ivItemRemaining')}</div>
        <div class="iv-label">${mark('usage')}</div>${fieldTags('ivItemUse')}
        <div class="iv-label">${mark('group')}</div>${fieldTags('ivItemGroup',true)}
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
        <label class="iv-label" for="ivGroupName">${mark('groupName')}</label><input type="text" id="ivGroupName" maxlength="120" required autofocus>
        <div class="iv-label">${mark('primary')}</div><input type="hidden" id="ivGroupPrimary"><div class="iv-primary-selection" id="ivPrimarySelection"></div>
        <div class="iv-picker-heading"><div class="iv-label">${mark('members')}</div><span class="iv-member-count" id="ivMemberCount"></span></div>
        <input type="search" id="ivMemberQuery" data-iv-placeholder="searchMembers" autocomplete="off" hidden>
        <div class="iv-member-picker" id="ivMemberPicker"></div>
        <p class="iv-form-message" id="ivGroupMessage" role="alert"></p>
        <div class="iv-form-actions btn-row"><button type="button" class="btn btn-del" id="ivDeleteGroup" data-action="delete-group" data-iv-text="deleteGroup"></button><button type="button" class="btn btn-cancel" data-action="close-group" data-close data-iv-text="cancel"></button><button type="submit" class="btn btn-primary" data-iv-text="save"></button></div>
      </form>
    </dialog>
    <dialog class="iv-dialog iv-status-dialog" id="ivStatusDialog" data-app-back-layer aria-labelledby="ivStatusTitle">
      <div class="iv-form"><div class="iv-dialog-head"><h2 id="ivStatusTitle"></h2><button type="button" class="iv-close" data-action="close-status" data-close data-iv-aria="cancel">×</button></div><div class="techo-tags" id="ivQuickLevels" role="group"></div></div>
    </dialog>`;}
  function media(item,small=false){
    const url=imageURL(item?.image),initial=esc(Array.from(item?.name||'')[0]||'');
    return '<span class="iv-media'+(small?' iv-media-small':'')+'" aria-hidden="true">'+(url?'<img loading="lazy" draggable="false" alt="" src="'+esc(url)+'">':'<span class="iv-monogram">'+initial+'</span>')+'</span>';
  }
  function coverFor(items){return items.find(item=>imageURL(item.image))||items[0];}
  function categoryName(value){return value||t('uncategorized');}
  function actionButton(action,label,attrs=''){return '<button type="button" class="iv-text-action" data-action="'+action+'" '+attrs+'>'+h(label)+'</button>';}
  const emptyView=key=>'<div class="se-empty small">'+h(key)+'</div>';
  const sortAttrs=(scope,kind='',category='',groupId='')=>' data-iv-sort-scope="'+esc(scope)+'" data-iv-sort-kind="'+esc(kind)+'" data-iv-sort-category="'+esc(category)+'" data-iv-sort-group="'+esc(groupId)+'"';
  const sortKeyAttr=key=>' data-iv-sort-key="'+esc(key)+'"';
  const plus=(action,attrs='',label='addItem')=>'<button type="button" class="se-btn iv-plus" data-action="'+action+'" '+attrs+' aria-label="'+h(label)+'">+</button>';
  function stateTag(action,label,id,active,extra=''){
    return '<button type="button" class="techo-tag iv-state-tag" data-action="'+action+'" data-id="'+dataValue(id)+'" aria-pressed="'+active+'" '+extra+'>'+esc(label)+'</button>';
  }
  function itemRow(item,compact=false,sortable=true){
    const used=M.isUsing(item),finished=M.isFinished(item);
    const meta=(compact?[item.note]:[item.category,t(item.kind),item.note]).filter(Boolean).map(esc).join(' · ');
    const handle=sortable?' data-iv-sort-handle':'';
    return '<div class="se-item-row iv-item-row is-'+M.light(item)+'"'+(sortable?sortKeyAttr(item.id):'')+'><button type="button" class="se-row-main" data-action="edit-item" data-id="'+dataValue(item.id)+'"'+handle+'>'+media(item,true)+'<span class="se-row-text"><strong class="se-row-name">'+esc(item.name)+'</strong>'+(meta?'<span class="se-row-meta">'+meta+'</span>':'')+'</span></button><div class="iv-row-actions">'+
      (item.kind==='consumable'?stateTag('open-status',shortLevel(item.remaining),item.id,finished,'aria-label="'+esc(item.name+' · '+t('remaining'))+'"'):'')+
      (!finished?stateTag('toggle-use',t(used?'using':'idle'),item.id,used):'')+'</div></div>';
  }
  function stockRow(block){
    const {category,items}=block,key=stockKey(stockKind,category),open=expandedStock.has(key),cover=coverFor(items);
    return '<article class="se-event-entry iv-category-entry"'+sortKeyAttr(block.key)+'>'+
      '<div class="iv-category-head"><button type="button" class="iv-category-row" data-iv-sort-handle data-action="toggle-stock-category" data-kind="'+esc(stockKind)+'" data-category="'+esc(category)+'" aria-expanded="'+open+'"><span class="iv-category-cover">'+media(cover)+'</span><strong class="se-event-name">'+esc(categoryName(category))+'</strong></button>'+
      plus('add-item','data-kind="'+esc(stockKind)+'" data-category="'+esc(category)+'"')+'</div>'+
      '<div class="iv-expanded-list"'+sortAttrs('stock-items',stockKind,category)+(open?'':' hidden')+'>'+(open?items.map(item=>itemRow(item,true)).join(''):'')+'</div></article>';
  }
  function renderStock(){
    const tabs=M.KINDS.map(kind=>'<button type="button" class="'+(kind===stockKind?'active':'')+'" data-action="stock-kind" data-kind="'+kind+'" aria-current="'+(kind===stockKind?'page':'false')+'">'+h(kind)+'</button>').join('');
    const blocks=M.stockCategories(state,stockKind);
    return '<div class="se-subnav iv-subnav"><nav class="se-tabs" aria-label="Stock kinds">'+tabs+'</nav>'+actionButton('add-item','addItem','data-kind="'+stockKind+'"')+'</div>'+
      '<main class="se-shell"><div class="se-event-list"'+sortAttrs('stock-categories',stockKind)+'>'+(unreadable?emptyView('readFailed'):blocks.length?blocks.map(stockRow).join(''):emptyView('noItems'))+'</div></main>';
  }
  function heading(label,action=''){
    return '<div class="se-section-head"><h3>'+h(label)+'</h3>'+action+'</div>';
  }
  function systemRow(group){
    const items=M.members(state,group.id),primary=items.find(item=>item.id===group.primaryId),others=items.filter(item=>item.id!==group.primaryId),open=expandedSystems.has(group.id),cover=primary||coverFor(items)||{name:group.name};
    const note=primary&&primary.name!==group.name?'<span class="se-event-location">'+esc(primary.name)+'</span>':'';
    const detail='<div class="se-expanded-tools">'+actionButton('edit-group','edit','data-id="'+dataValue(group.id)+'"')+'</div>'+
      (primary?'<section class="se-section">'+heading('primaryHeading')+itemRow(primary,false,false)+'</section>':'')+
      '<section class="se-section">'+heading('membersHeading')+'<div class="se-item-list"'+sortAttrs('members','','',group.id)+'>'+(others.length?others.map(item=>itemRow(item)).join(''):emptyView('noMembers'))+'</div></section>';
    return '<article class="se-event-entry iv-system-entry"'+sortKeyAttr(group.id)+'><button type="button" class="se-event-card iv-system-card" data-iv-sort-handle data-action="toggle-system" data-id="'+dataValue(group.id)+'" aria-expanded="'+open+'"><span class="iv-system-cover">'+media(cover)+'</span><span class="se-event-info"><strong class="se-event-name">'+esc(group.name)+'</strong>'+note+'</span></button>'+
      '<div class="se-event-expanded"'+(open?'':' hidden')+'>'+(open?detail:'')+'</div></article>';
  }
  function systemSection(key,title,items,add=false){
    const open=expandedSections.has(key);
    return '<section class="se-section se-fold-section iv-system-section"><div class="se-section-head"><h3 class="se-section-title"><button type="button" class="se-fold-toggle" data-action="toggle-system-section" data-id="'+key+'" aria-expanded="'+open+'">'+h(title)+'</button></h3>'+(add?plus('add-item','data-active="true"'):'')+'</div>'+
      '<div class="se-section-body se-item-list"'+sortAttrs(key)+(open?'':' hidden')+'>'+(open?(items.length?items.map(item=>itemRow(item)).join(''):emptyView('noItems')):'')+'</div></section>';
  }
  function renderSystem(){
    const used=M.activeItems(state),completed=M.completedItems(state);
    return '<div class="se-subnav iv-subnav"><span class="iv-system-heading">'+h('systemHeading')+'</span>'+actionButton('add-group','addGroup')+'</div><main class="se-shell">'+
      (unreadable?emptyView('readFailed'):
      '<div class="se-event-list"'+sortAttrs('systems')+'>'+(state.groups.length?state.groups.map(systemRow).join(''):'')+'</div>'+
      systemSection('using','activeHeading',used,true)+(completed.length?systemSection('finished','completedHeading',completed):''))+'</main>';
  }
  function render(){
    if(!root)return;
    if(sortPress)clearSortPress();
    for(const id of expandedSystems)if(!M.groupById(state,id))expandedSystems.delete(id);
    stockRoot.innerHTML=renderStock();systemRoot.innerHTML=renderSystem();
  }
  function refresh(){
    if(!root)return;
    try{state=M.read(global.localStorage);unreadable=false;}catch(error){unreadable=true;console.warn('Techo inventory could not be read:',error);}
    render();
  }
  function back(){
    if(sortPress?.held){finishSortPress(sortPress.kind,sortPress.id,true);return true;}
    if(linkedFromEvents&&typeof global.switchTechoTab==='function'){linkedFromEvents=false;global.switchTechoTab('events');return true;}
    const set=mode()==='system'?expandedSystems:expandedStock;
    const keys=[...set].filter(key=>mode()==='system'||JSON.parse(key)[0]===stockKind);
    if(keys.length){set.delete(keys.at(-1));render();return true;}
    return false;
  }
  function commit(change){
    const current=M.read(global.localStorage),next=change(current);
    global.localStorage.setItem(M.KEY,JSON.stringify(next));state=next;unreadable=false;render();return next;
  }
  function toast(key){const value=t(key);if(typeof global.toast==='function')global.toast(value);else console.info(value);}
  const isStale=error=>['stale','missing-item','missing-group','invalid-status'].includes(error?.message);
  function message(id,key='',detail=''){
    const node=$(id);node.textContent=key?t(key)+(detail?' · '+detail:''):'';node.dataset.message=key;node.dataset.detail=detail;
  }
  function uploadDetail(error){return global.CloudinaryAssets?.describeError?.(error,global.AppLanguage?.uiLanguage||'zh')||String(error?.message||error||'').slice(0,300);}
  function showError(error,id){const key=isStale(error)?'stale':'writeFailed';if(id)message(id,key);else{toast(key);refresh();}}
  const signature=item=>JSON.stringify(item||null);
  const groupSignature=(data,id)=>signature([M.groupById(data,id)||null,M.members(data,id).map(item=>item.id).sort()]);
  function itemOptions(){
    const draft=itemDraft;if(!draft)return;
    const category=$('ivItemCategory').value;
    const categoryList=[...new Set([...M.categories(state),...categoriesSuggested.map(key=>t(key))])];
    renderTags('ivItemCategory',categoryList.map(value=>tag(value,value)),category);
    renderTags('ivItemKind',M.KINDS.map(value=>tag(value,t(value))),$('ivItemKind').value||draft.kind);
    renderTags('ivItemRemaining',M.LEVELS.map(value=>tag(value,shortLevel(value))),$('ivItemRemaining').value||draft.remaining);
    renderTags('ivItemGroup',[tag('',t('noneGroup')),...draft.groups.map(group=>tag(group.id,group.name))],$('ivItemGroup').value);
    updateUsageFields();
  }
  function updateUsageFields(){
    const consumable=$('ivItemKind').value==='consumable',finished=consumable&&$('ivItemRemaining').value==='finished';
    $('ivItemRemainingField').hidden=!consumable;
    renderTags('ivItemUse',['idle','using'].map(value=>tag(value,t(value),finished)),finished?'idle':$('ivItemUse').value||'idle');
  }
  function renderEditPhoto(){
    const draft=itemDraft;if(!draft)return;const url=imageURL(draft.image),photo=$('ivEditPhoto');
    if(url)photo.src=url;else photo.removeAttribute('src');
    photo.hidden=!url;$('ivRemovePhoto').hidden=!url&&!draft.uploading;
    $('ivSaveItem').disabled=!!draft.uploading;photo.classList.toggle('uploading',!!draft.uploading);
  }
  function openItem(id=null,groupId='',kind='',category='',active=false){
    if(!linkReady)return toast('syncing');if(unreadable)return;
    const item=id?M.itemById(state,id):null;if(id&&!item)return toast('stale');
    const initialKind=item?.kind||(M.KINDS.includes(kind)?kind:mode()==='stock'?stockKind:'consumable');
    itemDraft={id,original:signature(item),groups:state.groups.map(group=>({...group})),kind:initialKind,remaining:item?.remaining||'new',inUse:item?M.isUsing(item):!!active,image:item?.image||'',uploading:false,token:++uploadSequence};
    $('ivItemTitle').textContent=t(id?'editItem':'newItem');
    $('ivItemName').value=item?.name||'';$('ivItemCategory').value=item?.category??category??'';$('ivItemNote').value=item?.note||'';
    $('ivItemKind').value=initialKind;$('ivItemRemaining').value=itemDraft.remaining;$('ivItemUse').value=itemDraft.inUse?'using':'idle';$('ivItemGroup').value=item?.groupId||groupId||'';
    itemOptions();$('ivItemPhoto').value='';$('ivDeleteItem').hidden=!id;message('ivItemMessage');renderEditPhoto();$('ivItemDialog').showModal();
  }
  function closeItem(){++uploadSequence;itemDraft=null;$('ivItemDialog').close();}
  async function uploadPhoto(){
    const draft=itemDraft,file=$('ivItemPhoto').files?.[0];if(!draft||!file)return;
    const token=draft.token=++uploadSequence;draft.uploading=true;message('ivItemMessage','uploading');renderEditPhoto();
    try{if(!global.CloudinaryAssets)throw new Error('no-image-service');const url=await global.CloudinaryAssets.uploadImage(file);if(itemDraft!==draft||draft.token!==token)return;if(!imageURL(url))throw new Error('invalid-image');draft.image=url;message('ivItemMessage');}
    catch(error){if(itemDraft!==draft||draft.token!==token)return;console.warn('Techo inventory image upload failed:',error);message('ivItemMessage','uploadFailed',uploadDetail(error));}
    finally{if(itemDraft===draft&&draft.token===token){draft.uploading=false;$('ivItemPhoto').value='';renderEditPhoto();}}
  }
  function clearPhoto(){if(!itemDraft)return;itemDraft.token=++uploadSequence;itemDraft.image='';itemDraft.uploading=false;$('ivItemPhoto').value='';message('ivItemMessage');renderEditPhoto();}
  function saveItem(event){
    event.preventDefault();const draft=itemDraft;if(!draft)return;
    if(draft.uploading)return message('ivItemMessage','waitUpload');
    const fields={name:$('ivItemName').value.trim(),category:$('ivItemCategory').value.trim(),kind:$('ivItemKind').value,remaining:$('ivItemRemaining').value,inUse:$('ivItemUse').value==='using',note:$('ivItemNote').value,image:draft.image,groupId:$('ivItemGroup').value||null};
    if(!fields.name){$('ivItemName').focus();return;}
    try{
      const id=draft.id||M.makeId('item');
      commit(current=>{if(draft.id){if(signature(M.itemById(current,id))!==draft.original)throw new Error('stale');return M.updateItem(current,id,fields);}return M.createItem(current,fields,id);});
      const saved=M.itemById(state,id);
      closeItem();
      if(M.placement(saved)==='stock'&&mode()==='stock'){setStockKind(saved.kind);expandedStock.add(stockKey(saved.kind,saved.category));}
      if(saved.groupId)expandedSystems.add(saved.groupId);
      else if(M.isUsing(saved))expandedSections.add('using');
      render();
      toast('saved');
    }catch(error){showError(error,'ivItemMessage');}
  }
  function deleteItem(){
    const draft=itemDraft,item=M.itemById(state,draft?.id);if(!item||!global.confirm(t('deleteConfirm',{name:item.name})))return;
    try{commit(current=>{if(signature(M.itemById(current,draft.id))!==draft.original)throw new Error('stale');return M.removeItem(current,draft.id);});closeItem();toast('deleted');}
    catch(error){showError(error,'ivItemMessage');}
  }
  function renderPicker(){
    const draft=groupDraft;if(!draft)return;
    const primary=draft.primary||'';if(primary)draft.selected.add(primary);$('ivGroupPrimary').value=primary;
    const first=draft.items.find(item=>item.id===primary);
    $('ivPrimarySelection').innerHTML='<span>'+esc(first?.name||t('nonePrimary'))+'</span>'+(primary?'<button type="button" class="techo-tag" data-action="clear-primary">'+h('nonePrimary')+'</button>':'');
    const term=$('ivMemberQuery').value.trim().toLocaleLowerCase();
    const items=draft.items.filter(item=>!term||[item.name,item.category,draft.groupNames.get(item.groupId)].join(' ').toLocaleLowerCase().includes(term));
    $('ivMemberCount').textContent=t('selected',{n:draft.selected.size});
    $('ivMemberPicker').innerHTML=items.length?items.map(item=>{
      const selected=draft.selected.has(item.id),main=item.id===primary,meta=[item.category,draft.groupNames.get(item.groupId)].filter(Boolean).join(' · ');
      return '<div class="iv-picker-row"><button type="button" class="iv-picker-item'+(selected?' selected':'')+'" data-action="toggle-member" data-id="'+dataValue(item.id)+'" aria-pressed="'+selected+'"'+(main?' disabled':'')+'>'+media(item,true)+'<span class="iv-picker-copy"><strong>'+esc(item.name)+'</strong><small>'+esc(meta)+'</small></span><span class="iv-picker-check">'+(selected?'✓':'＋')+'</span></button><button type="button" class="techo-tag" data-action="set-primary" data-id="'+dataValue(item.id)+'" aria-pressed="'+main+'">'+h(main?'primary':'setPrimary')+'</button></div>';
    }).join(''):emptyView(draft.items.length?'noMatches':'noItems');
  }
  function openGroup(id=null){
    if(!linkReady)return toast('syncing');if(unreadable)return;const group=id?M.groupById(state,id):null;if(id&&!group)return toast('stale');
    groupDraft={id,original:id?groupSignature(state,id):null,primary:group?.primaryId||'',items:state.items.map(item=>({...item})),assignments:new Map(state.items.map(item=>[item.id,item.groupId])),groupNames:new Map(state.groups.map(group=>[group.id,group.name])),selected:new Set(id?M.members(state,id).map(item=>item.id):[])};
    $('ivGroupTitle').textContent=t(id?'editGroup':'newGroup');$('ivGroupName').value=group?.name||'';
    $('ivMemberQuery').value='';$('ivMemberQuery').hidden=groupDraft.items.length<=12;$('ivDeleteGroup').hidden=!id;message('ivGroupMessage');renderPicker();$('ivGroupDialog').showModal();
  }
  function closeGroup(){groupDraft=null;$('ivGroupDialog').close();}
  function saveGroup(event){
    event.preventDefault();const draft=groupDraft;if(!draft)return;
    const fields={name:$('ivGroupName').value.trim(),primaryId:draft.primary||null,memberIds:[...draft.selected]};
    if(!fields.name){$('ivGroupName').focus();return;}
    try{
      const groupId=draft.id||M.makeId('group');
      commit(current=>{if(draft.id&&groupSignature(current,draft.id)!==draft.original)throw new Error('stale');for(const id of fields.memberIds){const item=M.itemById(current,id);if(!item||draft.assignments.get(id)!==item.groupId)throw new Error('stale');}return M.saveGroup(current,fields,draft.id,groupId);});
      closeGroup();expandedSystems.add(groupId);render();toast('saved');
    }catch(error){showError(error,'ivGroupMessage');}
  }
  function deleteGroup(){
    const draft=groupDraft,group=M.groupById(state,draft?.id);if(!group||!global.confirm(t('dissolveConfirm',{name:group.name})))return;
    try{commit(current=>{if(groupSignature(current,draft.id)!==draft.original)throw new Error('stale');return M.removeGroup(current,draft.id);});closeGroup();expandedSystems.delete(group.id);render();toast('dissolved');}catch(error){showError(error,'ivGroupMessage');}
  }
  function renderQuickStatus(){
    if(!statusDraft)return;$('ivStatusTitle').textContent=statusDraft.name;
    $('ivQuickLevels').innerHTML=M.LEVELS.map(level=>'<button type="button" class="techo-tag" data-action="set-remaining" data-status="'+level+'" aria-pressed="'+(statusDraft.remaining===level)+'">'+esc(shortLevel(level))+'</button>').join('');
  }
  function openStatus(id){if(!linkReady)return toast('syncing');const item=M.itemById(state,id);if(!item||item.kind!=='consumable')return;statusDraft={...item};renderQuickStatus();$('ivStatusDialog').showModal();}
  function closeStatus(){statusDraft=null;$('ivStatusDialog').close();}
  function setRemaining(level){
    const shown=statusDraft;if(!shown||!M.LEVELS.includes(level))return;
    try{commit(current=>{const actual=M.itemById(current,shown.id);if(!actual||actual.kind!=='consumable'||actual.remaining!==shown.remaining)throw new Error('stale');return M.setRemaining(current,shown.id,level);});closeStatus();}catch(error){closeStatus();showError(error);}
  }
  function toggleUse(id){
    if(!linkReady)return toast('syncing');const shown=M.itemById(state,id);if(!shown)return;
    try{commit(current=>{const actual=M.itemById(current,id);if(!actual||M.isUsing(actual)!==M.isUsing(shown)||actual.kind!==shown.kind||M.isFinished(actual))throw new Error('stale');return M.setUsing(current,id,!M.isUsing(shown));});}catch(error){showError(error);}
  }
  const sortChildren=list=>Array.from(list.children||[]).filter(node=>typeof node.dataset?.ivSortKey==='string');
  const displayedSortKeys=list=>sortChildren(list).map(node=>node.dataset.ivSortKey);
  function reorderSortAt(press,y){
    const others=sortChildren(press.list).filter(node=>node!==press.row);
    const before=others.find(node=>{const rect=node.getBoundingClientRect();return y<rect.top+rect.height/2;})||null;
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
    const spec={scope:list.dataset.ivSortScope,kind:list.dataset.ivSortKind||'',category:list.dataset.ivSortCategory||'',groupId:list.dataset.ivSortGroup||''};
    let expected;
    try{expected=M.sortKeys(state,spec);}catch{return;}
    if(expected.length<2||signature(displayedSortKeys(list))!==signature(expected))return;
    const surface=mode()==='system'?systemRoot:stockRoot;
    const press=sortPress={kind,id,row,list,surface,spec,expected,startX:x,startY:y,lastY:y,held:false,moved:false};
    press.timer=setTimeout(()=>{
      if(sortPress!==press||list.isConnected===false)return;
      press.held=true;row.classList.toggle('iv-sort-dragging',true);press.surface.classList.toggle('iv-sorting',true);
      if(kind==='pointer'){try{press.surface.setPointerCapture?.(id);}catch{}}
      sortAutoScroll(press);
    },460);
  }
  function clearSortPress(){
    const press=sortPress;if(!press)return null;
    sortPress=null;clearTimeout(press.timer);
    if(press.frame!==undefined)global.cancelAnimationFrame?.(press.frame);
    if(press.held){
      suppressSortClick=true;press.row.classList.toggle('iv-sort-dragging',false);press.surface.classList.toggle('iv-sorting',false);
      if(press.kind==='pointer'){try{if(press.surface.hasPointerCapture?.(press.id))press.surface.releasePointerCapture(press.id);}catch{}}
    }
    return press;
  }
  function moveSortPress(kind,id,x,y,ev){
    const press=sortPress;if(!press||press.kind!==kind||press.id!==id)return;
    const distance=Math.hypot(x-press.startX,y-press.startY);
    if(!press.held){if(distance>8)clearSortPress();return;}
    if(kind==='touch'&&ev.cancelable===false){finishSortPress(kind,id,true);return;}
    ev.preventDefault();press.lastY=y;
    if(distance>4)press.moved=true;
    if(press.moved)reorderSortAt(press,y);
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
  function installSorting(){
    for(const surface of [$('viewInventory'),$('viewSystem')]){
      surface.addEventListener('contextmenu',event=>{if(event.target.closest?.('[data-iv-sort-handle]'))event.preventDefault();});
      surface.addEventListener('pointerdown',startSortPointer);
      surface.addEventListener('touchstart',startSortTouch,{passive:true});
      surface.addEventListener('touchmove',moveSortTouch,{passive:false});
      surface.addEventListener('touchend',event=>finishSortTouch(event),{passive:false});
      surface.addEventListener('touchcancel',event=>finishSortTouch(event,true),{passive:false});
    }
    global.addEventListener('pointermove',event=>moveSortPress('pointer',event.pointerId,event.clientX,event.clientY,event),{passive:false});
    global.addEventListener('pointerup',event=>finishSortPress('pointer',event.pointerId));
    global.addEventListener('pointercancel',event=>finishSortPress('pointer',event.pointerId,true));
    global.addEventListener('blur',()=>{if(sortPress)finishSortPress(sortPress.kind,sortPress.id,true);});
  }
  function initStickyNav(){
    const bar=document.querySelector?.('.top-bar');if(!bar)return;
    const update=()=>{const height=bar.getBoundingClientRect().height;if(Number.isFinite(height)&&height>0)for(const surface of [stockRoot,systemRoot])surface.style.setProperty('--se-sticky-top',height+'px');};
    update();if(typeof global.ResizeObserver==='function')new global.ResizeObserver(update).observe(bar);
    global.addEventListener('resize',update);
  }
  function onClick(event){
    if(suppressSortClick){suppressSortClick=false;event.preventDefault();return;}
    const button=event.target.closest('[data-action]');if(!button||button.disabled)return;
    const {action,id,kind,category,status:nextStatus,active}=button.dataset;
    if(action==='stock-kind'&&M.KINDS.includes(kind)){setStockKind(kind);render();}
    else if(action==='toggle-stock-category'){const key=stockKey(kind,category);expandedStock.has(key)?expandedStock.delete(key):expandedStock.add(key);render();}
    else if(action==='toggle-system'){expandedSystems.has(id)?expandedSystems.delete(id):expandedSystems.add(id);render();}
    else if(action==='toggle-system-section'){expandedSections.has(id)?expandedSections.delete(id):expandedSections.add(id);render();}
    else if(action==='add-item')openItem(null,'',kind,category||'',active==='true');
    else if(action==='edit-item')openItem(id);
    else if(action==='add-group')openGroup();
    else if(action==='edit-group')openGroup(id);
    else if(action==='close-item')closeItem();
    else if(action==='close-group')closeGroup();
    else if(action==='select-image')$('ivItemPhoto').click();
    else if(action==='remove-image')clearPhoto();
    else if(action==='delete-item')deleteItem();
    else if(action==='delete-group')deleteGroup();
    else if(action==='toggle-use')toggleUse(id);
    else if(action==='open-status')openStatus(id);
    else if(action==='close-status')closeStatus();
    else if(action==='set-remaining')setRemaining(nextStatus);
    else if(action==='toggle-member'&&groupDraft){if(groupDraft.primary===id)return;groupDraft.selected.has(id)?groupDraft.selected.delete(id):groupDraft.selected.add(id);renderPicker();}
    else if(action==='set-primary'&&groupDraft){groupDraft.primary=id;groupDraft.selected.add(id);const item=groupDraft.items.find(item=>item.id===id);if(item&&!$('ivGroupName').value.trim())$('ivGroupName').value=item.name;renderPicker();}
    else if(action==='clear-primary'&&groupDraft){groupDraft.primary='';renderPicker();}
  }
  function onChange(event){
    if(['ivItemKind','ivItemRemaining'].includes(event.target.id))updateUsageFields();
    else if(event.target.id==='ivItemPhoto')uploadPhoto();
  }
  function onInput(event){if(event.target.id==='ivMemberQuery')renderPicker();}
  function languageChange(){
    applyLabels();render();
    if(itemDraft){$('ivItemTitle').textContent=t(itemDraft.id?'editItem':'newItem');itemOptions();message('ivItemMessage',$('ivItemMessage').dataset.message,$('ivItemMessage').dataset.detail);}
    if(groupDraft){$('ivGroupTitle').textContent=t(groupDraft.id?'editGroup':'newGroup');renderPicker();message('ivGroupMessage',$('ivGroupMessage').dataset.message);}
    if(statusDraft)renderQuickStatus();
  }
  let linkReady=typeof global.CloudSync?.whenReady!=='function';
  function openStoredItem(id){
    if(!root||!linkReady||itemDraft||groupDraft||statusDraft)return false;refresh();
    const item=M.itemById(state,id);if(unreadable||!item)return false;
    const fromEvents=$('viewEvents')?.classList.contains('active');
    const destination=M.placement(item);
    if(typeof global.switchTechoTab==='function')global.switchTechoTab(destination);
    if(destination==='stock'){setStockKind(item.kind);expandedStock.add(stockKey(item.kind,item.category));}
    else if(item.groupId)expandedSystems.add(item.groupId);else expandedSections.add(M.isFinished(item)?'finished':'using');
    linkedFromEvents=!!fromEvents;render();openItem(id);return true;
  }
  function openLinkedInventoryItem(){
    if(!linkReady)return;
    const id=new URLSearchParams(global.location.search).get('inventoryItem');if(!id||!openStoredItem(id))return;
    try{const url=new URL(global.location.href);url.searchParams.delete('inventoryItem');global.history.replaceState(global.history.state,'',url.pathname+url.search+url.hash);}catch(error){}
  }
  function refreshLinkedInventory(){refresh();openLinkedInventoryItem();}
  function mount(){
    if(root)return;const dialogs=$('ivDialogRoot'),stock=$('ivContent'),systems=$('ivSystemContent');if(!dialogs||!stock||!systems)return;
    root=dialogs;stockRoot=stock;systemRoot=systems;
    root.innerHTML=markup();applyLabels();initStickyNav();
    for(const surface of [root,$('viewInventory'),$('viewSystem')]){surface.addEventListener('click',onClick);surface.addEventListener('change',onChange);surface.addEventListener('input',onInput);}
    installSorting();
    $('ivItemForm').addEventListener('submit',saveItem);$('ivGroupForm').addEventListener('submit',saveGroup);
    $('ivItemDialog').addEventListener('close',()=>{if(!$('ivItemDialog').open){++uploadSequence;itemDraft=null;}});
    $('ivGroupDialog').addEventListener('close',()=>{if(!$('ivGroupDialog').open)groupDraft=null;});
    $('ivStatusDialog').addEventListener('close',()=>{if(!$('ivStatusDialog').open)statusDraft=null;});
    global.addEventListener('storage',event=>{if(event.key===M.KEY||event.key===null)refreshLinkedInventory();});
    const releaseLink=()=>{linkReady=true;refreshLinkedInventory();};
    global.addEventListener('liminal-cloud-ready',releaseLink);
    if(!linkReady)Promise.resolve().then(()=>global.CloudSync.whenReady()).then(releaseLink,releaseLink);
    global.addEventListener('omniverse:languagechange',languageChange);refreshLinkedInventory();
  }
  global.TechoInventoryPage={mount,refresh,openStoredItem,back};
})(window);
