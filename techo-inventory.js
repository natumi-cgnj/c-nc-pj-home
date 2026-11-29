/* Inventory UI for the first Techo tab. Uses the existing CloudSync and image uploader. */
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
    addItem: ['+ 物品', '+ アイテム', '+ Item'],
    addGroup: ['+ 组合', '+ セット', '+ Set'],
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
    edit: ['编辑', '編集', 'Edit'],
    newItem: ['新增物品', 'アイテムを追加', 'New item'],
    editItem: ['编辑物品', 'アイテムを編集', 'Edit item'],
    deleteItem: ['删除记录', '記録を削除', 'Delete record'],
    newGroup: ['新建组合', 'セットを作成', 'New set'],
    editGroup: ['编辑组合', 'セットを編集', 'Edit set'],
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
    chooseMembers:['选择物品','アイテムを選択','Choose items']
  };
  Object.assign(labels,extraLabels);
  const levelKeys={new:'shortNew',light:'shortLight',half:'shortHalf',low:'shortLow',finished:'shortFinished'};
  const tag=(value,label,disabled=false)=>({value,label,disabled});
  const renderTags=(field,choices,value)=>global.TechoTags.render(field,choices,value);
  const shortLevel=level=>t(levelKeys[level]||level);
  const dataValue=value=>esc(value??'');
  let root, state=M.empty(), unreadable=false, section=null, status='all', sectionScroll=0, linkedFromEvents=false;
  let itemDraft=null,groupDraft=null,statusDraft=null,uploadSequence=0;
  const folded=new Set();
  function applyLabels(scope=root){
    for(const node of scope.querySelectorAll('[data-iv-text]'))node.textContent=t(node.dataset.ivText);
    for(const node of scope.querySelectorAll('[data-iv-placeholder]'))node.placeholder=t(node.dataset.ivPlaceholder);
    for(const node of scope.querySelectorAll('[data-iv-aria]'))node.setAttribute('aria-label',t(node.dataset.ivAria));
  }
  function fieldTags(id,scroll=false){return '<input type="hidden" id="'+id+'"><div class="techo-tags'+(scroll?' techo-tags-scroll':'')+'" id="'+id+'Tags" role="group"></div>';}
  function markup(){return `
    <div class="iv-shell">
      <div id="ivContent"></div>
    </div>
    <dialog class="iv-dialog" id="ivItemDialog" data-app-back-layer aria-labelledby="ivItemTitle">
      <form id="ivItemForm" class="iv-form" autocomplete="off">
        <div class="iv-dialog-head"><h2 id="ivItemTitle"></h2><button type="button" class="iv-close" data-action="close-item" data-close data-iv-aria="cancel">×</button></div>
        <label class="iv-label" for="ivItemName">${mark('name')}</label>
        <input type="text" id="ivItemName" maxlength="120" required autofocus>
        <label class="iv-label" for="ivItemCategory">${mark('category')}</label>
        <input type="text" id="ivItemCategory" maxlength="60" data-iv-placeholder="categoryHint">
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
    return '<span class="iv-media'+(small?' iv-media-small':'')+'" aria-hidden="true">'+(url?'<img loading="lazy" alt="" src="'+esc(url)+'">':'<span class="iv-monogram">'+initial+'</span>')+'</span>';
  }
  function coverFor(items){return items.find(item=>imageURL(item.image))||items[0];}
  function categoryName(value){return value||t('uncategorized');}
  function actionButton(action,label,attrs=''){return '<button type="button" class="iv-text-action" data-action="'+action+'" '+attrs+'>'+h(label)+'</button>';}
  function shelf(key,rows,addAction,attrs=''){
    const closed=folded.has(key);
    return '<section class="iv-shelf"><div class="iv-shelf-heading"><button type="button" class="iv-shelf-toggle" data-action="fold" data-id="'+key+'" aria-expanded="'+!closed+'"><span class="iv-shelf-line"></span><span>'+h(key)+'</span><span class="iv-shelf-arrow">'+(closed?'▸':'▾')+'</span><span class="iv-shelf-line"></span></button>'+actionButton(addAction,key==='groups'?'addGroup':'addItem',attrs)+'</div><div class="iv-shelf-body"'+(closed?' hidden':'')+'>'+rows+'</div></section>';
  }
  function categoriesFor(kind){
    const categories=new Map();
    state.items.filter(item=>item.kind===kind).forEach(item=>{
      const key=item.category||'';if(!categories.has(key))categories.set(key,[]);categories.get(key).push(item);
    });
    return [...categories].sort(([a],[b])=>a?b?a.localeCompare(b):-1:b?1:0);
  }
  function categoryRow(kind,category,items){
    return '<button type="button" class="catalog-row iv-library-row" data-action="open-category" data-kind="'+kind+'" data-category="'+dataValue(category)+'">'+media(coverFor(items),true)+'<span class="catalog-body"><span class="catalog-name">'+esc(categoryName(category))+'</span><span class="catalog-meta">'+h('itemCount',{n:items.length})+'</span></span><span class="iv-row-arrow" aria-hidden="true">›</span></button>';
  }
  function groupRow(group){
    const items=M.members(state,group.id),primary=M.itemById(state,group.primaryId);
    return '<button type="button" class="catalog-row iv-library-row" data-action="open-group" data-id="'+dataValue(group.id)+'">'+media(primary||coverFor(items),true)+'<span class="catalog-body"><span class="catalog-name">'+esc(group.name)+'</span><span class="catalog-meta">'+h('itemCount',{n:items.length})+'</span></span><span class="iv-row-arrow" aria-hidden="true">›</span></button>';
  }
  const emptyView=key=>'<div class="iv-empty">'+h(key)+'</div>';
  function renderHome(){
    return M.KINDS.map(kind=>shelf(kind,categoriesFor(kind).map(([category,items])=>categoryRow(kind,category,items)).join('')||emptyView('emptyCategory'),'add-item','data-kind="'+kind+'"')).join('')+
      shelf('groups',state.groups.map(groupRow).join('')||emptyView('noGroups'),'add-group');
  }
  function detailHeader(name,actions){return '<div class="iv-detail-header"><button type="button" class="iv-back" data-action="back-library" data-app-back>'+h('back')+'</button><h2>'+esc(name)+'</h2><div class="iv-detail-actions">'+actions+'</div></div>';}
  function stateTag(action,label,id,active,extra=''){
    return '<button type="button" class="techo-tag iv-state-tag" data-action="'+action+'" data-id="'+dataValue(id)+'" aria-pressed="'+active+'" '+extra+'>'+esc(label)+'</button>';
  }
  function card(item,inGroup=false){
    const glow=M.light(item),used=M.isUsing(item),finished=M.isFinished(item);
    const subtitle=inGroup?categoryName(item.category):M.groupById(state,item.groupId)?.name||'';
    return '<article class="iv-slot is-'+glow+'" data-item="'+dataValue(item.id)+'" data-kind="'+item.kind+'"><button type="button" class="iv-tile" data-action="edit-item" data-id="'+dataValue(item.id)+'" aria-label="'+esc(t('editItem')+': '+item.name)+'"><span class="iv-tile-image">'+media(item)+'</span><span class="iv-tile-name">'+esc(item.name)+'</span>'+(subtitle?'<span class="iv-tile-subtitle">'+esc(subtitle)+'</span>':'')+'</button><div class="iv-tile-tags">'+(item.kind==='consumable'?stateTag('open-status',shortLevel(item.remaining),item.id,finished,'aria-label="'+esc(item.name+' · '+t('remaining'))+'"'):'')+(!finished?stateTag('toggle-use',t(used?'using':'idle'),item.id,used):'')+'</div></article>';
  }
  function grid(items,inGroup=false){return items.length?'<div class="iv-grid">'+items.map(item=>card(item,inGroup)).join('')+'</div>':emptyView('noItems');}
  function filters(kind){
    const choices=[['all',t('all')],...(kind==='consumable'?M.LEVELS.map(level=>[level,shortLevel(level)]):[['using',t('using')],['idle',t('idle')]])];
    return '<div class="iv-detail-filters techo-tags" role="group">'+choices.map(([key,label])=>'<button type="button" class="techo-tag" data-action="filter-status" data-status="'+key+'" aria-pressed="'+(key===status)+'">'+esc(label)+'</button>').join('')+'</div>';
  }
  function renderCategory(){
    const {kind,category}=section,all=state.items.filter(item=>item.kind===kind&&(item.category||'')===category);
    const items=all.filter(item=>status==='all'||(kind==='consumable'?item.remaining===status:status==='using'?M.isUsing(item):!M.isUsing(item)));
    return detailHeader(categoryName(category),actionButton('add-item','addItem','data-kind="'+kind+'" data-category="'+dataValue(category)+'"'))+
      '<div class="iv-category-caption"><span>'+h(kind)+'</span><span>'+h('itemCount',{n:all.length})+'</span></div>'+
      (all.length?filters(kind):'')+(items.length?grid(items):emptyView(all.length?'noMatches':'noItems'));
  }
  function groupHeading(key){return '<div class="iv-section-rule"><span>'+h(key)+'</span><i></i></div>';}
  function renderGroup(group){
    const items=M.members(state,group.id),main=items.find(item=>item.id===group.primaryId),others=items.filter(item=>item.id!==group.primaryId);
    return detailHeader(group.name,actionButton('add-to-group','addItem','data-id="'+dataValue(group.id)+'"')+actionButton('edit-group','edit','data-id="'+dataValue(group.id)+'"'))+
      groupHeading('primary')+(main?grid([main],true):emptyView('nonePrimary'))+
      groupHeading('members')+(others.length?grid(others,true):emptyView('noMembers'));
  }
  function render(){
    if(!root)return;
    let html;
    if(unreadable)html=emptyView('readFailed');
    else if(section?.type==='category')html=renderCategory();
    else if(section?.type==='group'){
      const group=M.groupById(state,section.id);if(group)html=renderGroup(group);else{section=null;html=renderHome();}
    }else html=renderHome();
    $('ivContent').innerHTML=html;
  }
  function refresh(){
    if(!root)return;
    try{state=M.read(global.localStorage);unreadable=false;}catch(error){unreadable=true;console.warn('Techo inventory could not be read:',error);}
    render();
  }
  function setSection(next,resetScroll=true){
    if(!section&&next)sectionScroll=global.scrollY||0;
    section=next;linkedFromEvents=false;status='all';render();
    if(resetScroll)global.scrollTo(0,next?0:sectionScroll);
  }
  function back(){if(!section)return false;const returnToEvents=linkedFromEvents;setSection(null);if(returnToEvents&&typeof global.switchTechoTab==='function')global.switchTechoTab('events');return true;}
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
  function openItem(id=null,groupId='',kind='',category=''){
    if(unreadable)return;
    const item=id?M.itemById(state,id):null;if(id&&!item)return toast('stale');
    const initialKind=item?.kind||(M.KINDS.includes(kind)?kind:section?.kind||'consumable');
    itemDraft={id,original:signature(item),groups:state.groups.map(group=>({...group})),kind:initialKind,remaining:item?.remaining||'new',inUse:M.isUsing(item||{}),image:item?.image||'',uploading:false,token:++uploadSequence};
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
      commit(current=>{if(draft.id){if(signature(M.itemById(current,draft.id))!==draft.original)throw new Error('stale');return M.updateItem(current,draft.id,fields);}return M.createItem(current,fields);});
      closeItem();
      if(section?.type==='group'&&fields.groupId===section.id){render();}
      else if(!draft.id&&fields.groupId&&section?.type==='group'){setSection({type:'group',id:fields.groupId});}
      else if(!section||section.type==='group'||section.category!==fields.category||section.kind!==fields.kind){setSection({type:'category',kind:fields.kind,category:fields.category});}
      else{status='all';render();}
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
    if(unreadable)return;const group=id?M.groupById(state,id):null;if(id&&!group)return toast('stale');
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
      closeGroup();setSection({type:'group',id:groupId});toast('saved');
    }catch(error){showError(error,'ivGroupMessage');}
  }
  function deleteGroup(){
    const draft=groupDraft,group=M.groupById(state,draft?.id);if(!group||!global.confirm(t('dissolveConfirm',{name:group.name})))return;
    try{commit(current=>{if(groupSignature(current,draft.id)!==draft.original)throw new Error('stale');return M.removeGroup(current,draft.id);});closeGroup();setSection(null);toast('dissolved');}catch(error){showError(error,'ivGroupMessage');}
  }
  function renderQuickStatus(){
    if(!statusDraft)return;$('ivStatusTitle').textContent=statusDraft.name;
    $('ivQuickLevels').innerHTML=M.LEVELS.map(level=>'<button type="button" class="techo-tag" data-action="set-remaining" data-status="'+level+'" aria-pressed="'+(statusDraft.remaining===level)+'">'+esc(shortLevel(level))+'</button>').join('');
  }
  function openStatus(id){const item=M.itemById(state,id);if(!item||item.kind!=='consumable')return;statusDraft={...item};renderQuickStatus();$('ivStatusDialog').showModal();}
  function closeStatus(){statusDraft=null;$('ivStatusDialog').close();}
  function setRemaining(level){
    const shown=statusDraft;if(!shown||!M.LEVELS.includes(level))return;
    try{commit(current=>{const actual=M.itemById(current,shown.id);if(!actual||actual.kind!=='consumable'||actual.remaining!==shown.remaining)throw new Error('stale');return M.setRemaining(current,shown.id,level);});closeStatus();}catch(error){closeStatus();showError(error);}
  }
  function toggleUse(id){
    const shown=M.itemById(state,id);if(!shown)return;
    try{commit(current=>{const actual=M.itemById(current,id);if(!actual||M.isUsing(actual)!==M.isUsing(shown)||actual.kind!==shown.kind||M.isFinished(actual))throw new Error('stale');return M.setUsing(current,id,!M.isUsing(shown));});}catch(error){showError(error);}
  }
  function onClick(event){
    const button=event.target.closest('[data-action]');if(!button||button.disabled)return;
    const {action,id,kind,category,status:nextStatus}=button.dataset;
    if(action==='fold'){folded.has(id)?folded.delete(id):folded.add(id);render();}
    else if(action==='open-category')setSection({type:'category',kind,category:category||''});
    else if(action==='open-group')setSection({type:'group',id});
    else if(action==='back-library')setSection(null);
    else if(action==='filter-status'){status=nextStatus;render();}
    else if(action==='add-item')openItem(null,'',kind,category||'');
    else if(action==='add-to-group')openItem(null,id);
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
    if(typeof global.switchTechoTab==='function')global.switchTechoTab('inventory');
    setSection({type:'category',kind:item.kind,category:item.category||''});linkedFromEvents=!!fromEvents;openItem(id);return true;
  }
  function openLinkedInventoryItem(){
    if(!linkReady)return;
    const id=new URLSearchParams(global.location.search).get('inventoryItem');if(!id||!openStoredItem(id))return;
    try{const url=new URL(global.location.href);url.searchParams.delete('inventoryItem');global.history.replaceState(global.history.state,'',url.pathname+url.search+url.hash);}catch(error){}
  }
  function refreshLinkedInventory(){refresh();openLinkedInventoryItem();}
  function mount(){
    if(root)return;root=$('viewInventory');if(!root)return;
    root.innerHTML=markup();applyLabels();
    root.addEventListener('click',onClick);root.addEventListener('change',onChange);root.addEventListener('input',onInput);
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
