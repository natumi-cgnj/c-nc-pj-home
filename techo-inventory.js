/* Inventory UI for the first Techo tab. Uses the existing CloudSync and image uploader. */
(function (global) {
  'use strict';
  const M = global.TechoInventoryModel;
  if (!M) return;
  const labels = {
    title: ['持有', '持ち物', 'Inventory'],
    all: ['全部', 'すべて', 'All'],
    consumable: ['消耗品', '消耗品', 'Consumables'],
    durable: ['长期持有品', '長期保有品', 'Long-term items'],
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
    uploadFailed: ['照片上传失败，请重试', '写真のアップロードに失敗しました', 'Photo upload failed. Try again.'],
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
  const option = (value, label, selected = false) => '<option value="' + esc(value) + '"' + (selected ? ' selected' : '') + '>' + esc(label) + '</option>';
  const choice = (value, key, selected) => option(value, t(key), value === selected);
  const imageURL = value => /^https:\/\//i.test(value || '') ? value : '';
  const categoriesSuggested = ['notebookCategory','tapeCategory','stickerCategory','penCategory','refillCategory','charmCategory','accessoryCategory','storageCategory'];
  let root, state = M.empty(), unreadable = false;
  let mode = 'all', query = '', category = '', status = 'all';
  let itemDraft = null, groupDraft = null, uploadSequence = 0;

  function applyLabels(scope = root) {
    for (const node of scope.querySelectorAll('[data-iv-text]')) node.textContent = t(node.dataset.ivText);
    for (const node of scope.querySelectorAll('[data-iv-placeholder]')) node.placeholder = t(node.dataset.ivPlaceholder);
    for (const node of scope.querySelectorAll('[data-iv-aria]')) node.setAttribute('aria-label', t(node.dataset.ivAria));
  }
  function markup() {
    return `
      <div class="iv-shell">
        <header class="iv-heading">
          <h2 data-iv-text="title"></h2>
          <div class="iv-heading-actions">
            <button type="button" class="iv-btn iv-add" data-action="add-item" data-iv-text="addItem"></button>
            <button type="button" class="iv-btn" data-action="add-group" data-iv-text="addGroup"></button>
          </div>
        </header>
        <div class="iv-stats" id="ivStats"></div>
        <div class="iv-modes" id="ivModes" role="group"></div>
        <div class="iv-filters">
          <input type="search" id="ivQuery" data-iv-placeholder="search" data-iv-aria="search" autocomplete="off">
          <div class="iv-filter-selects" id="ivFilterSelects">
            <select id="ivCategory" data-iv-aria="category"></select>
            <select id="ivStatus" data-iv-aria="usage"></select>
          </div>
        </div>
        <div class="iv-results" id="ivResults" aria-live="polite"></div>
        <div class="iv-content" id="ivContent"></div>
      </div>
      <dialog class="iv-dialog" id="ivItemDialog" data-app-back-layer aria-labelledby="ivItemTitle">
        <form id="ivItemForm" class="iv-form" autocomplete="off">
          <div class="iv-dialog-head">
            <h2 id="ivItemTitle"></h2>
            <button type="button" class="iv-close" data-action="close-item" data-close data-iv-aria="cancel">×</button>
          </div>
          <label class="iv-label" for="ivItemName">${mark('name')}</label>
          <input type="text" id="ivItemName" maxlength="120" required autofocus data-iv-placeholder="nameHint">
          <div class="iv-field-row">
            <div>
              <label class="iv-label" for="ivItemCategory">${mark('category')}</label>
              <input type="text" id="ivItemCategory" list="ivCategorySuggestions" maxlength="60" data-iv-placeholder="categoryHint">
              <datalist id="ivCategorySuggestions"></datalist>
            </div>
            <div>
              <label class="iv-label" for="ivItemKind">${mark('kind')}</label>
              <select id="ivItemKind"></select>
            </div>
          </div>
          <div class="iv-field-row">
            <div id="ivItemRemainingField">
              <label class="iv-label" for="ivItemRemaining">${mark('remaining')}</label>
              <select id="ivItemRemaining"></select>
            </div>
            <div>
              <label class="iv-label" for="ivItemUse">${mark('usage')}</label>
              <select id="ivItemUse"></select>
            </div>
          </div>
          <label class="iv-label" for="ivItemGroup">${mark('group')}</label>
          <select id="ivItemGroup"></select>
          <label class="iv-label" for="ivItemNote">${mark('note')}</label>
          <textarea id="ivItemNote" rows="2" maxlength="1200"></textarea>
          <div class="iv-label">${mark('image')}</div>
          <div class="iv-image-field">
            <img id="ivEditPhoto" alt="" hidden>
            <div class="iv-image-actions">
              <button type="button" class="iv-btn" data-action="select-image" data-iv-text="selectImage"></button>
              <button type="button" class="iv-text-btn" id="ivRemovePhoto" data-action="remove-image" data-iv-text="removeImage" hidden></button>
              <input type="file" id="ivItemPhoto" accept="image/*" hidden>
            </div>
          </div>
          <p class="iv-form-message" id="ivItemMessage" role="alert"></p>
          <div class="iv-form-actions">
            <button type="button" id="ivDeleteItem" class="iv-btn iv-danger" data-action="delete-item" data-iv-text="deleteItem"></button>
            <button type="button" class="iv-btn" data-action="close-item" data-close data-iv-text="cancel"></button>
            <button type="submit" class="iv-btn iv-add" id="ivSaveItem" data-iv-text="save"></button>
          </div>
        </form>
      </dialog>
      <dialog class="iv-dialog" id="ivGroupDialog" data-app-back-layer aria-labelledby="ivGroupTitle">
        <form id="ivGroupForm" class="iv-form" autocomplete="off">
          <div class="iv-dialog-head">
            <h2 id="ivGroupTitle"></h2>
            <button type="button" class="iv-close" data-action="close-group" data-close data-iv-aria="cancel">×</button>
          </div>
          <label class="iv-label" for="ivGroupName">${mark('groupName')}</label>
          <input type="text" id="ivGroupName" maxlength="120" required autofocus>
          <label class="iv-label" for="ivGroupPrimary">${mark('primary')}</label>
          <select id="ivGroupPrimary"></select>
          <label class="iv-label" for="ivMemberQuery">${mark('members')}</label>
          <input type="search" id="ivMemberQuery" data-iv-placeholder="searchMembers" autocomplete="off">
          <div class="iv-member-count" id="ivMemberCount"></div>
          <div class="iv-member-picker" id="ivMemberPicker"></div>
          <p class="iv-form-message" id="ivGroupMessage" role="alert"></p>
          <div class="iv-form-actions">
            <button type="button" class="iv-btn iv-danger" id="ivDeleteGroup" data-action="delete-group" data-iv-text="deleteGroup"></button>
            <button type="button" class="iv-btn" data-action="close-group" data-close data-iv-text="cancel"></button>
            <button type="submit" class="iv-btn iv-add" data-iv-text="save"></button>
          </div>
        </form>
      </dialog>`;
  }
  function statButton(key, count, filter, tone = '') {
    return `<button type="button" class="iv-stat ${tone}" data-action="stat" data-status="${filter}" aria-pressed="${mode === 'all' && status === filter && !category && !query}"><strong>${count}</strong><span>${h(key)}</span></button>`;
  }
  function renderStats() {
    const counts = M.stats(state);
    $('ivStats').innerHTML = [
      statButton('unfinished', counts.unfinished, 'unfinished'),
      statButton('using', counts.using, 'using', 'iv-stat-using'),
      statButton('low', counts.low, 'low'),
      statButton('finished', counts.finished, 'finished', 'iv-stat-finished')
    ].join('');
  }
  function renderFilters() {
    const counts = M.stats(state);
    $('ivModes').innerHTML = [['all',counts.total], ['consumable',counts.consumables], ['durable',counts.durables], ['groups',counts.groups]]
      .map(([key,count]) => `<button type="button" data-action="mode" data-mode="${key}" class="${key === mode ? 'active' : ''}" aria-pressed="${key === mode}">${h(key)} <span>${count}</span></button>`).join('');
    $('ivQuery').value = query;
    const searchLabel = mode === 'groups' ? 'searchGroups' : 'search';
    $('ivQuery').placeholder = t(searchLabel);
    $('ivQuery').setAttribute('aria-label', t(searchLabel));
    $('ivFilterSelects').hidden = mode === 'groups';
    const available = M.categories(state);
    if (category && !available.includes(category)) category = '';
    $('ivCategory').innerHTML = option('', t('allCategories'), !category) + available.map(value => option(value,value,value === category)).join('');
    const statuses = [
      ['all','allStatuses'], ['using','using'], ['idle','idle'],
      ...(mode === 'durable' ? [] : [['unfinished','unfinished'], ...M.LEVELS.map(level => [level,level])])
    ];
    if (!statuses.some(pair => pair[0] === status)) status = 'all';
    $('ivStatus').innerHTML = statuses.map(([value,key]) => choice(value,key,status)).join('');
    renderStats();
  }
  function media(item, small = false) {
    const url = imageURL(item.image);
    const initial = esc(Array.from(item.name)[0] || '');
    return `<span class="iv-media${small ? ' iv-media-small' : ''}" aria-hidden="true">${url ? '<img loading="lazy" alt="" src="' + esc(url) + '">' : '<span class="iv-monogram">' + initial + '</span>'}</span>`;
  }
  function meter(item) {
    const bars = M.levelBars(item);
    return '<span class="iv-meter" aria-hidden="true">' + Array.from({length: 4}, (_, index) => '<i' + (index < bars ? ' class="filled"' : '') + '></i>').join('') + '</span>';
  }
  function groupName(item) {
    return M.groupById(state, item.groupId)?.name || '';
  }
  function card(item) {
    const glow = M.light(item), used = M.isUsing(item), finished = M.isFinished(item), primary = M.groupById(state, item.groupId)?.primaryId === item.id;
    const detail = [item.category, groupName(item)].filter(Boolean).map(esc).join(' · ');
    const badge = glow === 'unlit' ? '' : `<span class="iv-badge">${h(glow === 'finished' ? 'finished' : 'using')}</span>`;
    return `<article class="iv-card is-${glow}" data-item="${esc(item.id)}" data-kind="${item.kind}">
      <button type="button" class="iv-card-main" data-action="edit-item" data-id="${esc(item.id)}" aria-label="${esc(t('editItem') + ': ' + item.name)}">
        <span class="iv-card-image">${media(item)}${badge}</span>
        <span class="iv-card-name">${esc(item.name)}</span>
        <span class="iv-card-meta">${detail || '&nbsp;'}${primary ? ' · ' + h('primary') : ''}</span>
      </button>
      <div class="iv-card-footer">
        ${item.kind === 'consumable' ? `<div class="iv-remaining">${meter(item)}<select data-item-status="${esc(item.id)}" aria-label="${esc(item.name + ' · ' + t('remaining'))}">${M.LEVELS.map(level => choice(level,level,item.remaining)).join('')}</select></div>` : ''}
        ${finished ? '' : `<button type="button" class="iv-use ${used ? 'active' : ''}" data-action="toggle-use" data-id="${esc(item.id)}" aria-pressed="${used}" aria-label="${esc(item.name + ' · ' + t(used ? 'using' : 'idle'))}"><span class="iv-use-dot"></span>${h(used ? 'using' : 'idle')}</button>`}
      </div>
    </article>`;
  }
  function memberRow(item, isPrimary) {
    const stateLabel = item.kind === 'consumable'
      ? [t(item.remaining), M.isUsing(item) ? t('using') : ''].filter(Boolean).join(' · ')
      : t(M.isUsing(item) ? 'using' : 'idle');
    return `<button type="button" class="iv-member is-${M.light(item)}" data-action="edit-item" data-id="${esc(item.id)}">${media(item,true)}<span class="iv-member-text"><strong>${esc(item.name)}</strong><small>${esc([isPrimary ? t('primary') : '',item.category,stateLabel].filter(Boolean).join(' · '))}</small></span>${item.kind === 'consumable' ? meter(item) : ''}</button>`;
  }
  function groupCard(group) {
    const items = M.members(state, group.id);
    const primary = items.find(item => item.id === group.primaryId);
    const others = items.filter(item => item.id !== group.primaryId);
    return `<article class="iv-group" data-group="${esc(group.id)}">
      <div class="iv-group-head">
        <button type="button" class="iv-group-name" data-action="edit-group" data-id="${esc(group.id)}"><strong>${esc(group.name)}</strong><small>${h('itemCount',{n:items.length})}</small></button>
        <div class="iv-group-actions"><button type="button" class="iv-btn" data-action="add-to-group" data-id="${esc(group.id)}">${h('addItem')}</button><button type="button" class="iv-btn" data-action="edit-group" data-id="${esc(group.id)}">${h('edit')}</button></div>
      </div>
      <div class="iv-group-primary">${primary ? memberRow(primary,true) : '<div class="iv-group-none">' + h('nonePrimary') + '</div>'}</div>
      ${others.length ? '<div class="iv-group-members">' + others.map(item => memberRow(item,false)).join('') + '</div>' : '<div class="iv-group-none">' + h('noMembers') + '</div>'}
    </article>`;
  }
  function emptyView(key, action = '') {
    return `<div class="iv-empty"><span>${h(key)}</span>${action ? `<button type="button" class="iv-btn" data-action="${action}">${h(action === 'add-group' ? 'addGroup' : 'addItem')}</button>` : ''}</div>`;
  }
  function renderContent() {
    if (unreadable) {
      $('ivResults').textContent = '';
      $('ivContent').innerHTML = emptyView('readFailed');
      return;
    }
    if (mode === 'groups') {
      const groups = M.filterGroups(state,query);
      $('ivResults').textContent = t('groupCount',{n:groups.length});
      $('ivContent').innerHTML = groups.length ? '<div class="iv-groups">' + groups.map(groupCard).join('') + '</div>' : emptyView(state.groups.length ? 'noMatches' : 'noGroups',state.groups.length ? '' : 'add-group');
      return;
    }
    const items = M.filterItems(state,{kind:mode,category,status,query});
    $('ivResults').textContent = t('itemCount',{n:items.length});
    if (!items.length) {
      $('ivContent').innerHTML = emptyView(state.items.length ? 'noMatches' : 'noItems',state.items.length ? '' : 'add-item');
      return;
    }
    $('ivContent').innerHTML = M.KINDS.map(kind => {
      const list = items.filter(item => item.kind === kind);
      if (!list.length) return '';
      return `<section class="iv-section"><div class="iv-section-heading"><h3>${h(kind)}</h3><span>${list.length}</span></div><div class="iv-grid">${list.map(card).join('')}</div></section>`;
    }).join('');
  }
  function render() {
    renderFilters();
    root.querySelectorAll('.iv-heading [data-action]').forEach(button => {button.disabled = unreadable;});
    renderContent();
  }
  function refresh() {
    if (!root) return;
    try {
      state = M.read(global.localStorage);
      unreadable = false;
    } catch (error) {
      console.warn('Techo inventory could not be read:', error);
      unreadable = true;
    }
    render();
  }
  function commit(change) {
    // Read again before every write, without touching Item/List or creating empty records on boot.
    const current = M.read(global.localStorage);
    const next = change(current);
    global.localStorage.setItem(M.KEY, JSON.stringify(next));
    state = next;
    unreadable = false;
    render();
    return next;
  }
  function toast(key) {
    const message = t(key);
    if (typeof global.toast === 'function') global.toast(message);
    else console.info(message);
  }
  const isStale = error => ['stale','missing-item','missing-group','invalid-status'].includes(error?.message);
  function showError(error, messageId) {
    const key = isStale(error) ? 'stale' : 'writeFailed';
    if (messageId) {
      $(messageId).textContent = t(key);
      $(messageId).dataset.message = key;
    } else {
      toast(key);
      refresh();
    }
  }
  function message(id, key = '') {
    $(id).textContent = key ? t(key) : '';
    $(id).dataset.message = key;
  }
  function signature(item) {return JSON.stringify(item || null);}
  function groupSignature(data,id) {
    return signature([M.groupById(data,id) || null, M.members(data,id).map(item => item.id).sort()]);
  }

  function itemOptions() {
    const draft = itemDraft;
    if (!draft) return;
    const kind = $('ivItemKind').value || draft.kind;
    const remaining = $('ivItemRemaining').value || draft.remaining;
    const use = $('ivItemUse').value || (draft.inUse ? 'using' : 'idle');
    const selectedGroup = $('ivItemGroup').value || '';
    $('ivItemKind').innerHTML = M.KINDS.map(value => choice(value,value,kind)).join('');
    $('ivItemRemaining').innerHTML = M.LEVELS.map(value => choice(value,value,remaining)).join('');
    $('ivItemUse').innerHTML = ['idle','using'].map(value => choice(value,value,use)).join('');
    $('ivItemGroup').innerHTML = option('',t('noneGroup'),!selectedGroup) + draft.groups.map(group => option(group.id,group.name,group.id === selectedGroup)).join('');
    $('ivCategorySuggestions').innerHTML = [...new Set([...M.categories(state),...categoriesSuggested.map(key => t(key))])].map(value => option(value,value)).join('');
    updateUsageFields();
  }
  function updateUsageFields() {
    const consumable = $('ivItemKind').value === 'consumable';
    const finished = consumable && $('ivItemRemaining').value === 'finished';
    $('ivItemRemainingField').hidden = !consumable;
    $('ivItemUse').disabled = finished;
    if (finished) $('ivItemUse').value = 'idle';
  }
  function renderEditPhoto() {
    const draft = itemDraft;
    if (!draft) return;
    const url = imageURL(draft.image);
    const photo = $('ivEditPhoto');
    if (url) photo.src = url; else photo.removeAttribute('src');
    photo.hidden = !url;
    $('ivRemovePhoto').hidden = !url && !draft.uploading;
    $('ivSaveItem').disabled = !!draft.uploading;
    photo.classList.toggle('uploading',!!draft.uploading);
  }
  function openItem(id = null, groupId = '') {
    if (unreadable) return;
    const item = id ? M.itemById(state,id) : null;
    if (id && !item) return toast('stale');
    // Form keeps its own snapshot: changes made on other devices aren't overwritten.
    itemDraft = {
      id, original: signature(item), groups: state.groups.map(group => ({...group})),
      kind: item?.kind || (mode === 'durable' ? 'durable' : 'consumable'),
      remaining: item?.remaining || 'new', inUse: M.isUsing(item || {}),
      image: item?.image || '', uploading: false, token: ++uploadSequence
    };
    $('ivItemTitle').textContent = t(id ? 'editItem' : 'newItem');
    $('ivItemName').value = item?.name || '';
    $('ivItemCategory').value = item?.category || '';
    $('ivItemNote').value = item?.note || '';
    $('ivItemKind').innerHTML = '';
    $('ivItemRemaining').innerHTML = '';
    $('ivItemUse').innerHTML = '';
    $('ivItemGroup').innerHTML = '';
    itemOptions();
    $('ivItemGroup').value = item?.groupId || groupId || '';
    $('ivItemPhoto').value = '';
    $('ivDeleteItem').hidden = !id;
    message('ivItemMessage');
    renderEditPhoto();
    $('ivItemDialog').showModal();
  }
  function closeItem() {
    ++uploadSequence;
    itemDraft = null;
    $('ivItemDialog').close();
  }
  async function uploadPhoto() {
    const draft = itemDraft, file = $('ivItemPhoto').files?.[0];
    if (!draft || !file) return;
    const token = draft.token = ++uploadSequence;
    draft.uploading = true;
    message('ivItemMessage','uploading');
    renderEditPhoto();
    try {
      if (!global.CloudinaryAssets) throw new Error('no-image-service');
      const url = await global.CloudinaryAssets.uploadImage(file);
      if (itemDraft !== draft || draft.token !== token) return;
      if (!imageURL(url)) throw new Error('invalid-image');
      draft.image = url;
      message('ivItemMessage');
    } catch (error) {
      if (itemDraft !== draft || draft.token !== token) return;
      console.warn('Techo inventory image upload failed:',error);
      message('ivItemMessage','uploadFailed');
    } finally {
      if (itemDraft === draft && draft.token === token) {
        draft.uploading = false;
        $('ivItemPhoto').value = '';
        renderEditPhoto();
      }
    }
  }
  function clearPhoto() {
    if (!itemDraft) return;
    itemDraft.token = ++uploadSequence;
    itemDraft.image = '';
    itemDraft.uploading = false;
    $('ivItemPhoto').value = '';
    message('ivItemMessage');
    renderEditPhoto();
  }
  function saveItem(event) {
    event.preventDefault();
    const draft = itemDraft;
    if (!draft) return;
    if (draft.uploading) return message('ivItemMessage','waitUpload');
    const fields = {
      name: $('ivItemName').value.trim(), category: $('ivItemCategory').value.trim(),
      kind: $('ivItemKind').value, remaining: $('ivItemRemaining').value,
      inUse: $('ivItemUse').value === 'using', note: $('ivItemNote').value,
      image: draft.image, groupId: $('ivItemGroup').value || null
    };
    if (!fields.name) {$('ivItemName').focus();return;}
    try {
      commit(current => {
        if (draft.id) {
          if (signature(M.itemById(current,draft.id)) !== draft.original) throw new Error('stale');
          return M.updateItem(current,draft.id,fields);
        }
        return M.createItem(current,fields);
      });
      closeItem();
      if (!draft.id) {
        query = ''; category = ''; status = 'all';
        if (mode === 'groups' && fields.groupId) mode = 'groups';
        else if (mode !== 'all') mode = fields.kind;
        render();
      }
      toast('saved');
    } catch (error) {showError(error,'ivItemMessage');}
  }
  function deleteItem() {
    const draft = itemDraft, item = M.itemById(state,draft?.id);
    if (!item || !global.confirm(t('deleteConfirm',{name:item.name}))) return;
    try {
      commit(current => {
        if (signature(M.itemById(current,draft.id)) !== draft.original) throw new Error('stale');
        return M.removeItem(current,draft.id);
      });
      closeItem();toast('deleted');
    } catch (error) {showError(error,'ivItemMessage');}
  }

  function primaryOptions() {
    if (!groupDraft) return;
    const selected = $('ivGroupPrimary').value || groupDraft.primary || '';
    $('ivGroupPrimary').innerHTML = option('',t('nonePrimary'),!selected) + groupDraft.items.map(item => {
      const assigned = groupDraft.groupNames.get(item.groupId);
      return option(item.id,item.name + (assigned && item.groupId !== groupDraft.id ? ' · ' + assigned : ''),item.id === selected);
    }).join('');
  }
  function renderPicker() {
    const draft = groupDraft;
    if (!draft) return;
    const primary = $('ivGroupPrimary').value;
    if (primary) draft.selected.add(primary);
    const term = $('ivMemberQuery').value.trim().toLocaleLowerCase();
    const list = draft.items.filter(item => !term || [item.name,item.category,draft.groupNames.get(item.groupId)].join(' ').toLocaleLowerCase().includes(term));
    $('ivMemberCount').textContent = t('selected',{n:draft.selected.size});
    $('ivMemberPicker').innerHTML = list.length ? list.map(item => {
      const isPrimary = item.id === primary;
      const assigned = draft.groupNames.get(item.groupId);
      const meta = [item.category,assigned,isPrimary ? t('primary') : ''].filter(Boolean).map(esc).join(' · ');
      return `<label class="iv-picker-row"><input type="checkbox" data-member-id="${esc(item.id)}"${draft.selected.has(item.id) ? ' checked' : ''}${isPrimary ? ' disabled' : ''}>${media(item,true)}<span><strong>${esc(item.name)}</strong><small>${meta}</small></span></label>`;
    }).join('') : '<div class="iv-picker-empty">' + h(draft.items.length ? 'noMatches' : 'noItems') + '</div>';
  }
  function openGroup(id = null) {
    if (unreadable) return;
    const group = id ? M.groupById(state,id) : null;
    if (id && !group) return toast('stale');
    groupDraft = {
      id, original: id ? groupSignature(state,id) : null,
      primary: group?.primaryId || '',
      items: state.items.map(item => ({...item})),
      assignments: new Map(state.items.map(item => [item.id,item.groupId])),
      groupNames: new Map(state.groups.map(group => [group.id,group.name])),
      selected: new Set(id ? M.members(state,id).map(item => item.id) : [])
    };
    $('ivGroupTitle').textContent = t(id ? 'editGroup' : 'newGroup');
    $('ivGroupName').value = group?.name || '';
    $('ivGroupPrimary').innerHTML = '';
    primaryOptions();
    $('ivMemberQuery').value = '';
    $('ivDeleteGroup').hidden = !id;
    message('ivGroupMessage');
    renderPicker();
    $('ivGroupDialog').showModal();
  }
  function closeGroup() {
    groupDraft = null;
    $('ivGroupDialog').close();
  }
  function saveGroup(event) {
    event.preventDefault();
    const draft = groupDraft;
    if (!draft) return;
    const fields = {
      name: $('ivGroupName').value.trim(), primaryId: $('ivGroupPrimary').value || null,
      memberIds: [...draft.selected]
    };
    if (!fields.name) {$('ivGroupName').focus();return;}
    try {
      commit(current => {
        if (draft.id && groupSignature(current,draft.id) !== draft.original) throw new Error('stale');
        for (const id of fields.memberIds) {
          const item = M.itemById(current,id);
          if (!item || draft.assignments.get(id) !== item.groupId) throw new Error('stale');
        }
        return M.saveGroup(current,fields,draft.id);
      });
      closeGroup();mode = 'groups';query = '';render();toast('saved');
    } catch (error) {showError(error,'ivGroupMessage');}
  }
  function deleteGroup() {
    const draft = groupDraft, group = M.groupById(state,draft?.id);
    if (!group || !global.confirm(t('dissolveConfirm',{name:group.name}))) return;
    try {
      commit(current => {
        if (groupSignature(current,draft.id) !== draft.original) throw new Error('stale');
        return M.removeGroup(current,draft.id);
      });
      closeGroup();toast('dissolved');
    } catch (error) {showError(error,'ivGroupMessage');}
  }
  function setMode(next) {
    if (!['all','consumable','durable','groups'].includes(next)) return;
    if (mode === 'groups' || next === 'groups') {query = '';category = '';status = 'all';}
    mode = next;
    render();
  }
  function onClick(event) {
    const button = event.target.closest('[data-action]');
    if (!button || button.disabled) return;
    const action = button.dataset.action, id = button.dataset.id;
    if (action === 'mode') setMode(button.dataset.mode);
    else if (action === 'stat') {
      const next = button.dataset.status;
      status = mode === 'all' && status === next && !category && !query ? 'all' : next;
      mode = 'all'; category = ''; query = ''; render();
    } else if (action === 'add-item') openItem();
    else if (action === 'add-to-group') openItem(null,id);
    else if (action === 'edit-item') openItem(id);
    else if (action === 'add-group') openGroup();
    else if (action === 'edit-group') openGroup(id);
    else if (action === 'close-item') closeItem();
    else if (action === 'close-group') closeGroup();
    else if (action === 'select-image') $('ivItemPhoto').click();
    else if (action === 'remove-image') clearPhoto();
    else if (action === 'delete-item') deleteItem();
    else if (action === 'delete-group') deleteGroup();
    else if (action === 'toggle-use') {
      const shown = M.itemById(state,id);
      if (!shown) return;
      try {
        commit(current => {
          const actual = M.itemById(current,id);
          if (!actual || M.isUsing(actual) !== M.isUsing(shown) || actual.kind !== shown.kind) throw new Error('stale');
          return M.setUsing(current,id,!M.isUsing(shown));
        });
      } catch (error) {showError(error);}
    }
  }
  function onChange(event) {
    const target = event.target;
    if (target.id === 'ivCategory') {category = target.value;renderStats();renderContent();}
    else if (target.id === 'ivStatus') {status = target.value;render();}
    else if (target.id === 'ivItemKind' || target.id === 'ivItemRemaining') updateUsageFields();
    else if (target.id === 'ivItemPhoto') uploadPhoto();
    else if (target.id === 'ivGroupPrimary' && groupDraft) {
      const id = target.value;
      groupDraft.primary = id;
      const item = groupDraft.items.find(item => item.id === id);
      if (item && !$('ivGroupName').value.trim()) $('ivGroupName').value = item.name;
      renderPicker();
    } else if (target.dataset.memberId && groupDraft) {
      if (target.checked) groupDraft.selected.add(target.dataset.memberId);
      else groupDraft.selected.delete(target.dataset.memberId);
      $('ivMemberCount').textContent = t('selected',{n:groupDraft.selected.size});
    } else if (target.dataset.itemStatus) {
      const id = target.dataset.itemStatus, shown = M.itemById(state,id);
      try {
        commit(current => {
          const actual = M.itemById(current,id);
          if (!shown || !actual || actual.remaining !== shown.remaining) throw new Error('stale');
          return M.setRemaining(current,id,target.value);
        });
      } catch (error) {showError(error);}
    }
  }
  function onInput(event) {
    if (event.target.id === 'ivQuery') {query = event.target.value;renderStats();renderContent();}
    else if (event.target.id === 'ivMemberQuery') renderPicker();
  }
  function languageChange() {
    applyLabels();
    render();
    if (itemDraft) {
      $('ivItemTitle').textContent = t(itemDraft.id ? 'editItem' : 'newItem');
      itemOptions();
      message('ivItemMessage',$('ivItemMessage').dataset.message);
    }
    if (groupDraft) {
      $('ivGroupTitle').textContent = t(groupDraft.id ? 'editGroup' : 'newGroup');
      primaryOptions();renderPicker();
      message('ivGroupMessage',$('ivGroupMessage').dataset.message);
    }
  }
  let linkReady=typeof global.CloudSync?.whenReady!=='function';
  function openStoredItem(id) {
    if (!root || !linkReady || itemDraft || groupDraft) return false;
    refresh();
    if (unreadable || !M.itemById(state,id)) return false;
    if (typeof global.switchTechoTab === 'function') global.switchTechoTab('inventory');
    openItem(id);
    return true;
  }
  function openLinkedInventoryItem() {
    if(!linkReady)return;
    const id = new URLSearchParams(global.location.search).get('inventoryItem');
    if (!id || !openStoredItem(id)) return;
    try {
      const url = new URL(global.location.href);
      url.searchParams.delete('inventoryItem');
      global.history.replaceState(global.history.state,'',url.pathname+url.search+url.hash);
    } catch (error) {}
  }
  function refreshLinkedInventory() {refresh();openLinkedInventoryItem();}
  function mount() {
    if (root) return;
    root = $('viewInventory');
    if (!root) return;
    root.innerHTML = markup();
    applyLabels();
    root.addEventListener('click',onClick);
    root.addEventListener('change',onChange);
    root.addEventListener('input',onInput);
    $('ivItemForm').addEventListener('submit',saveItem);
    $('ivGroupForm').addEventListener('submit',saveGroup);
    $('ivItemDialog').addEventListener('close',() => {if (!$('ivItemDialog').open) {++uploadSequence;itemDraft = null;}});
    $('ivGroupDialog').addEventListener('close',() => {if (!$('ivGroupDialog').open) groupDraft = null;});
    global.addEventListener('storage',event => {if (event.key === M.KEY || event.key === null) refreshLinkedInventory();});
    const releaseLink=()=>{linkReady=true;refreshLinkedInventory();};
    global.addEventListener('liminal-cloud-ready',releaseLink);
    if(!linkReady)Promise.resolve().then(()=>global.CloudSync.whenReady()).then(releaseLink,releaseLink);
    global.addEventListener('omniverse:languagechange',languageChange);
    refreshLinkedInventory();
  }
  global.TechoInventoryPage = {mount, refresh, openStoredItem};
})(window);
