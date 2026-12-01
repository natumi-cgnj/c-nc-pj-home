/* Earn and Learn share the existing Archive row / fold visual language. */
(function () {
  'use strict';
  const M = window.TopicWorkspaceModel;
  const mode = document.body.dataset.workspace;
  const cfg = M.config(mode), key = cfg.key, selectionKey = key + '_category';
  const root = document.getElementById('seRoot'), dialog = document.getElementById('topicDialog');
  const header = document.getElementById('topicHeader');
  const params = window.location ? new URLSearchParams(window.location.search) : null;
  const pageTabs = cfg.tabs || [];
  const isTab = value => pageTabs.some(([key]) => key === value);
  const requestedTab = params?.get('tab');
  const t = value => window.AppLanguage ? window.AppLanguage.ui(value) : value;
  const h = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const id = () => window.crypto?.randomUUID?.() || 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
  const button = (action, label, attrs='', cls='se-btn') => '<button type="button" class="'+cls+'" data-action="'+action+'" '+attrs+'>'+label+'</button>';
  const data = (name,value) => 'data-'+name+'="'+h(value)+'"';
  const openTopics = new Set(), openSections = new Set(), openRecords = new Set();
  let tab = pageTabs.length ? (isTab(requestedTab) ? requestedTab : 'active') : '';
  let db, dbRaw, invalid = false, selected = '', arranging = false, gesture = null, ignoreClickUntil = 0, lastTap = null, dialogToken = 0;
  let toastTimer;
  let syncPending=!!window.CloudSync?.whenReady && !window.__LIMINAL_REDIRECTING;
  try { selected = localStorage.getItem(selectionKey) || ''; } catch (_) {}
  if (tab && params?.has('category')) selected = params.get('category');
  function raw() { return localStorage.getItem(key); }
  function remember() {
    if (!tab || !window.location?.href) return;
    const url = new URL(window.location.href);
    url.searchParams.set('tab',tab);
    if (selected) url.searchParams.set('category',selected);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state,'',url.href);
  }
  function choose(categoryId) {
    selected = categoryId;
    try { localStorage.setItem(selectionKey,selected); } catch (_) {}
  }
  function switchTab(next) {
    if (!isTab(next) || tab === next) return;
    tab = next;
    arranging = false;
    lastTap = null;
    render();
    window.scrollTo?.(0,0);
  }
  function refresh() {
    try { dbRaw = raw(); db = M.parse(dbRaw,mode); invalid = false; }
    catch (_) { db = null; invalid = true; }
    if (db && !M.category(db,selected)) choose(db.categories[0].id);
    render();
  }
  function mutate(fn, expectedRaw, after) {
    if(syncPending)throw new Error('连接云端…');
    const current = raw();
    if (expectedRaw !== undefined && expectedRaw !== current) throw new Error('存档已在别处更新，请关闭后重新打开编辑');
    const next = M.parse(current,mode);
    const result = fn(next);
    M.validate(next,mode);
    const serialized=JSON.stringify(next);
    localStorage.setItem(key,serialized);
    dbRaw=serialized; db = next; invalid = false;
    if (after) after(result);
    if (!M.category(db,selected)) choose(db.categories[0].id);
    render();
    return result;
  }
  function toast(message) {
    const box = document.getElementById('topicToast');
    box.textContent = t(message);
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; },2600);
  }
  function fail(error) { toast(error?.message || '保存失败'); }
  function setSticky() {
    root.style.setProperty('--se-sticky-top',header.getBoundingClientRect().height + 'px');
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(setSticky).observe(header);
  window.addEventListener('resize',setSticky);
  function render() {
    if (gesture) clearGesture(gesture);
    if (invalid) {
      root.innerHTML = '<div class="se-shell"><p class="se-empty">'+h(t('无法读取栏目存档'))+'</p></div>';
      return;
    }
    const scroll = root.querySelector('.se-tabs')?.scrollLeft || 0;
    const category = M.category(db,selected) || db.categories[0];
    const topics = M.topicsIn(db,category.id,tab);
    const count = topics.reduce((total,topic) => total + topic.records.length,0);
    const bottom = tab ? '<nav class="tw-bottom tab-bar" aria-label="'+cfg.title+'">'+pageTabs.map(([key,label]) =>
      button('tab',label,data('tab',key)+' aria-current="'+(key===tab?'page':'false')+'"',key===tab?'active':'')).join('')+'</nav>' : '';
    root.innerHTML =
      '<nav class="se-subnav" aria-label="Categories"><div class="se-tabs'+(arranging?' arranging':'')+'">'+
      db.categories.map(c => '<div class="se-tab-wrap" '+data('category-wrap',c.id)+'>'+
        button('category',h(c.name),data('category',c.id)+' aria-pressed="'+(c.id===category.id)+'" title="'+h(t('双击编辑'))+'"',
          'se-custom-tab'+(c.id===category.id?' active':''))+
        (db.categories.length>1?button('remove-category','×',data('category',c.id)+' aria-label="'+h(t('删除分类'))+'"','se-tab-delete'):'')+
        '</div>').join('')+
      '</div>'+button('new-category','+ Category','','se-btn se-add-category')+'</nav>'+
      '<div class="se-shell"><div class="se-list-toolbar"><div class="se-heading">'+
        button('heading','<strong>'+h(category.heading)+'</strong>',data('category',category.id)+' title="'+h(t('双击编辑'))+'"','tw-heading')+
        '<span class="se-count">'+(tab ? topics.length+' 栏 · '+count+' 条' : topics.length)+'</span></div>'+
        button('new-topic','+ '+cfg.noun)+'</div>'+
      '<div class="se-event-list">'+(topics.length ? topics.map(topicRow).join('') : '<div class="tw-empty"></div>')+'</div></div>'+bottom;
    const tabs = root.querySelector('.se-tabs');
    tabs.scrollLeft = scroll;
    setSticky();
    remember();
  }
  function topicRow(topic) {
    const expanded = openTopics.has(topic.id);
    const url = cfg.cover===false?'':M.webUrl(topic.cover);
    return '<article class="se-event-entry tw-topic" '+data('topic-row',topic.id)+'>'+
      button('topic',''+(url?'<span class="tw-cover"><img src="'+h(url)+'" alt="" loading="lazy"></span>':'')+
        '<span class="se-event-info"><span class="se-event-name">'+h(topic.title)+'</span>'+
        (topic.summary?'<span class="se-event-location tw-summary">'+h(topic.summary)+'</span>':'')+'</span>',
        data('topic',topic.id)+' data-sort-handle aria-expanded="'+expanded+'" aria-keyshortcuts="F2" title="'+h(t('双击编辑'))+'"','se-event-card tw-topic-row')+
      (expanded ? '<div class="se-event-expanded tw-expanded">'+
        (topic.summary?'<div class="tw-description">'+h(topic.summary)+'</div>':'')+
        cfg.sections.map(([kind,label])=>sectionRow(topic,kind,label)).join('')+'</div>' : '')+
      '</article>';
  }
  function sectionRow(topic,kind,label) {
    const sectionKey = topic.id+'/'+kind;
    const expanded = openSections.has(sectionKey);
    const records = topic.records.filter(r=>r.kind===kind);
    return '<section class="se-section se-fold-section tw-section"><div class="se-section-head"><div class="se-section-title">'+
      button('section','<span class="tw-section-label">'+label+'</span>',data('topic',topic.id)+' '+data('kind',kind)+' aria-expanded="'+expanded+'"','se-fold-toggle')+'</div>'+
      button('new-record','+',data('topic',topic.id)+' '+data('kind',kind)+' aria-label="'+h(t('添加记录'))+'"','se-btn se-section-add')+'</div>'+
      (expanded?'<div class="se-section-body tw-records">'+(records.length ? records.map(r=>recordRow(topic,r)).join('') : '<p class="se-empty small">—</p>')+'</div>':'')+'</section>';
  }
  function recordRow(topic,r) {
    const k = topic.id+'/'+r.id, expanded = openRecords.has(k);
    const link = M.webUrl(r.link);
    const name = r.title || String(r.body || '').split(/\r?\n/)[0] || link || t('无标题');
    return '<div class="tw-record" '+data('record-row',r.id)+'>'+
      '<div class="se-item-row">'+button('record','<span class="se-row-text"><span class="se-row-name">'+h(name)+'</span>'+
        (!expanded && r.title && r.body?'<span class="se-row-meta tw-record-preview">'+h(r.body)+'</span>':'')+'</span>'+
        (r.date?'<span class="se-row-price tw-date">'+h(r.date.replace(/-/g,'.'))+'</span>':''),
        data('topic',topic.id)+' '+data('record',r.id)+' data-sort-handle aria-expanded="'+expanded+'" aria-keyshortcuts="F2"','se-row-main')+
      '</div>'+
      (expanded?'<div class="tw-record-body">'+(r.body?'<div class="tw-record-copy">'+h(r.body)+'</div>':'')+
        '<div class="tw-record-actions">'+(link?'<a class="se-mini" href="'+h(link)+'" target="_blank" rel="noopener noreferrer">Open</a>':'')+
        button('edit-record','Edit',data('topic',topic.id)+' '+data('record',r.id),'se-mini')+'</div></div>':'')+'</div>';
  }
  function input(name,label,value='',options={}) {
    const type = options.type || 'text';
    return '<label class="se-label" for="tw-'+name+'">'+h(t(label))+'</label>'+
      '<input id="tw-'+name+'" name="'+name+'" type="'+type+'" value="'+h(value)+'"'+(options.required?' required':'')+(options.max?' maxlength="'+options.max+'"':'')+' autocomplete="off">';
  }
  function textarea(name,label,value='',rows=4) {
    return '<label class="se-label" for="tw-'+name+'">'+h(t(label))+'</label>'+
      '<textarea id="tw-'+name+'" name="'+name+'" rows="'+rows+'">'+h(value)+'</textarea>';
  }
  function closeDialog() {
    dialogToken++;
    if (dialog.open) dialog.close();
  }
  function openDialog(title,fields,onSave,options={}) {
    if (dialog.open || invalid) return;
    if(syncPending){toast('连接云端…');return;}
    const baseline = raw();
    if (baseline !== dbRaw) { refresh(); toast('存档已在别处更新，请关闭后重新打开编辑'); return; }
    const token = ++dialogToken;
    dialog.innerHTML = '<form class="se-form"><div class="se-dialog-header"><h2>'+h(title)+'</h2>'+
      '<button type="button" class="se-close" data-close aria-label="'+h(t('取消'))+'">×</button></div>'+
      fields+'<div class="se-msg" role="status"></div><div class="se-form-actions">'+
      (options.remove?'<button class="se-btn danger" type="button" data-remove>'+h(t('删除'))+'</button>':'')+
      '<button class="se-btn" type="button" data-close>'+h(t('取消'))+'</button>'+
      '<button class="se-btn primary" type="submit">'+h(t('保存'))+'</button></div></form>';
    const form = dialog.querySelector('form'), msg = form.querySelector('.se-msg');
    const showError = error => { msg.textContent = t(error?.message || '保存失败'); };
    const save = form.querySelector('[type=submit]');
    const by = name => form.elements.namedItem(name);
    const value = name => by(name)?.value || '';
    const context = {form,msg,save,value,baseline,token,isCurrent:()=>dialog.open&&token===dialogToken};
    form.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',closeDialog));
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if(save.disabled) return;
      try { onSave(context); closeDialog(); } catch(error){showError(error);}
    });
    form.querySelector('[data-remove]')?.addEventListener('click',()=>{
      if (save.disabled || !window.confirm(t(options.confirm || '确认删除这条记录？'))) return;
      try { options.remove(context); closeDialog(); } catch(error){showError(error);}
    });
    dialog.showModal();
    options.setup?.(context);
  }
  dialog.addEventListener('close', () => { if (!dialog.open) dialogToken++; });
  dialog.addEventListener('click', e => {
    if(e.target !== dialog) return;
    const rect=dialog.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) closeDialog();
  });
  function categoryEditor(categoryId) {
    const old = categoryId ? M.category(db,categoryId) : null;
    if(categoryId && !old) return;
    const categoryFields = input('name','分类名称',old?.name,{required:true,max:60})+
      input('heading','栏目标题',old?.heading,{max:100});
    const newId=old?.id || id(), index=old?db.categories.indexOf(old):-1;
    const moves=old&&db.categories.length>1?'<div class="tw-category-moves">'+
      (index>0?'<button type="button" class="se-mini" data-move="-1" aria-label="'+h(t('前移'))+'">←</button>':'')+
      (index<db.categories.length-1?'<button type="button" class="se-mini" data-move="1" aria-label="'+h(t('后移'))+'">→</button>':'')+'</div>':'';
    openDialog(old?'Edit Category':'New Category',categoryFields+moves,ctx=>{
      mutate(next=>M.saveCategory(next,{id:newId,edit:!!old,name:ctx.value('name'),heading:ctx.value('heading')}),ctx.baseline,()=>choose(newId));
    },{
      remove:old&&db.categories.length>1?ctx=>mutate(next=>M.removeCategory(next,newId),ctx.baseline,destination=>{if(selected===newId)choose(destination);}):null,
      confirm:'删除分类？其中的栏目会移至第一个分类。',
      setup:ctx=>ctx.form.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>{
        try {
          const move=Number(b.dataset.move);
          mutate(next=>{
            M.saveCategory(next,{id:newId,edit:true,name:ctx.value('name'),heading:ctx.value('heading')});
            const i=next.categories.findIndex(c=>c.id===newId), target=next.categories[i+move];
            if(target)M.moveCategory(next,newId,target.id);
          },ctx.baseline);
          closeDialog();
        } catch(error){ctx.msg.textContent=t(error.message);}
      }))
    });
  }
  function headingEditor(categoryId) {
    const c=M.category(db,categoryId);
    if(!c)return;
    openDialog('Edit Title',input('heading','栏目标题',c.heading,{required:true,max:100}),ctx=>
      mutate(next=>M.renameHeading(next,categoryId,ctx.value('heading')),ctx.baseline));
  }
  function imageFields(value) {
    const u = M.webUrl(value);
    return '<div class="se-label">'+h(t('封面'))+'</div><input type="hidden" name="cover" value="'+h(u)+'">'+
      '<input type="file" name="coverFile" accept="image/*" hidden>'+
      '<div class="se-image-field"><img class="tw-image-preview" alt=""'+(u?' src="'+h(u)+'"':' hidden')+'>'+
      '<div class="se-image-actions"><button type="button" class="se-btn" data-choose-cover>'+h(t('选择图片'))+'</button>'+
      '<button type="button" class="se-btn remove" data-clear-cover'+(u?'':' hidden')+'>'+h(t('移除图片'))+'</button></div></div>';
  }
  function setupCover(ctx) {
    const file=ctx.form.elements.namedItem('coverFile'), value=ctx.form.elements.namedItem('cover');
    const preview=ctx.form.querySelector('.tw-image-preview'), choose=ctx.form.querySelector('[data-choose-cover]'), clear=ctx.form.querySelector('[data-clear-cover]');
    function show(url) {
      value.value=url;
      preview.hidden=!url; clear.hidden=!url;
      if(url)preview.src=url;else preview.removeAttribute('src');
    }
    choose.addEventListener('click',()=>file.click());
    clear.addEventListener('click',()=>show(''));
    file.addEventListener('change',async()=>{
      const picked=file.files?.[0];file.value='';
      if(!picked)return;
      ctx.save.disabled=choose.disabled=clear.disabled=true;
      ctx.msg.textContent=t('上传中…');
      try {
        const uploader=window.CloudinaryAssets;
        if(!uploader)throw new Error('图片上传暂不可用');
        const url=M.webUrl(await uploader.uploadImage(picked));
        if(!url)throw new Error('图片链接无效');
        if(ctx.isCurrent()){show(url);ctx.msg.textContent='';}
      } catch(error) {
        if(ctx.isCurrent())ctx.msg.textContent=window.CloudinaryAssets?.describeError(error,window.AppLanguage?.uiLanguage)||t(error.message);
      } finally {if(ctx.isCurrent())ctx.save.disabled=choose.disabled=clear.disabled=false;}
    });
  }
  function topicEditor(topicId) {
    const old=topicId?M.topic(db,topicId):null;
    if(topicId&&!old)return;
    const newId=old?.id||id(), currentCategory=old?.categoryId||selected;
    const stage=old?M.topicStage(old):tab;
    const stageField=tab?'<div class="se-label">'+h(t('归属页面'))+'</div><div class="tw-tags" role="group" aria-label="'+h(t('归属页面'))+'">'+
      pageTabs.map(([key,label])=>'<label class="tw-tag"><input type="radio" name="stage" value="'+key+'"'+(key===stage?' checked':'')+'><span>'+label+'</span></label>').join('')+'</div>':'';
    const fields=input('title',cfg.nameLabel,old?.title,{required:true,max:180})+
      textarea('summary','备注',old?.summary,3)+(cfg.cover===false?'':imageFields(old?.cover))+
      '<div class="se-label">'+h(t('归属分类'))+'</div><div class="tw-tags" role="group" aria-label="'+h(t('归属分类'))+'">'+
      db.categories.map(c=>'<label class="tw-tag"><input type="radio" name="category" value="'+h(c.id)+'"'+(c.id===currentCategory?' checked':'')+'><span>'+h(c.name)+'</span></label>').join('')+'</div>'+stageField;
    openDialog((old?'Edit ':'New ')+cfg.noun,fields,ctx=>{
      mutate(next=>M.saveTopic(next,{id:newId,edit:!!old,categoryId:ctx.value('category'),title:ctx.value('title'),summary:ctx.value('summary'),cover:ctx.value('cover'),stage:tab?ctx.value('stage')||stage:undefined}),ctx.baseline,
        item=>{
          if (tab && tab!==M.topicStage(item)) {tab=M.topicStage(item);window.scrollTo?.(0,0);}
          choose(item.categoryId);openTopics.add(newId);
        });
    },{
      remove:old?ctx=>mutate(next=>M.removeTopic(next,newId),ctx.baseline,()=>openTopics.delete(newId)):null,
      confirm:'删除栏目及其中的记录？',setup:cfg.cover===false?undefined:setupCover
    });
  }
  function localDate() {
    const d=new Date(), two=n=>String(n).padStart(2,'0');
    return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
  }
  function recordEditor(topicId,kind,recordId) {
    const parent=M.topic(db,topicId), existing=recordId?M.record(db,topicId,recordId):null;
    if(!parent || (recordId&&!existing))return;
    const type=existing?.kind||kind, section=cfg.sections.find(s=>s[0]===type);
    if(!section)return;
    const newId=existing?.id||id();
    const fields=input('title','标题',existing?.title,{max:240})+
      input('date','日期',existing?.date||(!existing&&type==='log'?localDate():''),{type:'date'})+
      input('link','网址',existing?.link,{type:'url'})+textarea('body','内容',existing?.body,7);
    openDialog((existing?'Edit · ':'New · ')+section[1],fields,ctx=>{
      mutate(next=>M.saveRecord(next,mode,topicId,{id:newId,edit:!!existing,kind:type,title:ctx.value('title'),date:ctx.value('date'),link:ctx.value('link'),body:ctx.value('body')}),ctx.baseline,
        ()=>{openTopics.add(topicId);openSections.add(topicId+'/'+type);openRecords.add(topicId+'/'+newId);});
    },{
      remove:existing?ctx=>mutate(next=>M.removeRecord(next,topicId,newId),ctx.baseline,()=>openRecords.delete(topicId+'/'+newId)):null,
      confirm:'确认删除这条记录？'
    });
  }
  function toggle(set,key) { if(set.has(key))set.delete(key);else set.add(key);render(); }
  function previousTap(event,action,id,wasOpen) {
    const now=Number.isFinite(event.timeStamp)?event.timeStamp:Date.now(), previous=lastTap;
    const paired=previous?.action===action&&previous.id===id&&now>=previous.time;
    if (event.detail!==0 && paired && now-previous.time<=450) {
      lastTap=null;
      return previous;
    }
    lastTap=event.detail===0?null:{action,id,time:now,wasOpen};
    return null;
  }
  function foldOrEdit(event,action,id,set,edit) {
    const previous=previousTap(event,action,id,set.has(id));
    if(!previous){toggle(set,id);return;}
    if(previous.wasOpen)set.add(id);else set.delete(id);
    render();
    edit();
  }
  function settleCategoryArrangement(event){
    if(!arranging||gesture)return;
    const action=event.target?.closest?.('button[data-action]')?.dataset?.action;
    if(action==='category'||action==='remove-category')return;
    arranging=false;lastTap=null;
    root.querySelector('.se-tabs')?.classList.remove('arranging');
  }
  // The reorder is saved upon release. A new press outside the page tags
  // exits arrangement mode, without interpreting the release click as a tap.
  window.addEventListener('pointerdown',event=>{
    if(gesture||event.button!==0)return;
    ignoreClickUntil=0;settleCategoryArrangement(event);
  },true);
  window.addEventListener('click',event=>{
    if(Date.now()>=ignoreClickUntil)settleCategoryArrangement(event);
  },true);
  root.addEventListener('click',event=>{
    const control=event.target.closest('button[data-action]');
    if(!control || invalid)return;
    const {action,category,topic,kind,record,tab:nextTab}=control.dataset;
    if(event.detail!==0&&Date.now()<ignoreClickUntil){event.preventDefault();return;}
    if(!['category','heading','topic','record'].includes(action))lastTap=null;
    try {
      if(action==='tab')switchTab(nextTab);
      else if(action==='category'){
        if(previousTap(event,action,category)){categoryEditor(category);return;}
        arranging=false;
        if(selected!==category){choose(category);render();}
        else root.querySelector('.se-tabs')?.classList.remove('arranging');
      }else if(action==='heading'){
        if(previousTap(event,action,category))headingEditor(category);
      }
      else if(action==='new-category')categoryEditor();
      else if(action==='remove-category'){
        if(!arranging || db.categories.length<2 || !window.confirm(t('删除分类？其中的栏目会移至第一个分类。')))return;
        mutate(next=>M.removeCategory(next,category),dbRaw,destination=>{
          arranging=false;
          if(selected===category)choose(destination);
        });
      }else if(action==='new-topic')topicEditor();
      else if(action==='topic')foldOrEdit(event,action,topic,openTopics,()=>topicEditor(topic));
      else if(action==='section')toggle(openSections,topic+'/'+kind);
      else if(action==='new-record')recordEditor(topic,kind);
      else if(action==='record')foldOrEdit(event,action,topic+'/'+record,openRecords,()=>recordEditor(topic,null,record));
      else if(action==='edit-record')recordEditor(topic,null,record);
    }catch(error){fail(error);}
  });
  // Category rename remains available by keyboard as well as double-click / tap.
  root.addEventListener('keydown',event=>{
    const control=event.target.closest('button[data-action]');
    if(!control || event.key!=='F2')return;
    const {action,category,topic,record}=control.dataset;
    if(!['category','heading','topic','record'].includes(action))return;
    event.preventDefault();
    lastTap=null;
    if(action==='category')categoryEditor(category);
    else if(action==='heading')headingEditor(category);
    else if(action==='topic')topicEditor(topic);
    else recordEditor(topic,null,record);
  });
  root.addEventListener('contextmenu',event=>{
    if(event.target.closest('[data-sort-handle],button[data-action=category]'))event.preventDefault();
  });
  root.addEventListener('dragstart',event=>{
    if(event.target.closest('[data-sort-handle]'))event.preventDefault();
  });
  const sortRows={
    category:['[data-category-wrap]','categoryWrap'],
    topic:['[data-topic-row]','topicRow'],
    record:['[data-record-row]','recordRow']
  };
  function beginGesture(control,kind,pointer,x,y) {
    if(!control||gesture||invalid||syncPending||dialog.open)return;
    const action=control.dataset.action;
    if(!Object.hasOwn(sortRows,action))return;
    const horizontal=action==='category';
    const [selector,field]=sortRows[action], row=control.closest(selector);
    const container=horizontal?control.closest('.se-tabs'):row?.parentElement;
    if(!row||!container)return;
    const id=control.dataset[action];
    const move=horizontal? (next,target)=>M.moveCategory(next,id,target)
      :action==='topic'? (next,target)=>M.moveTopic(next,selected,tab,id,target)
      : (next,target)=>M.moveRecord(next,control.dataset.topic,M.record(next,control.dataset.topic,id)?.kind,id,target);
    const g=gesture={kind,pointer,id,target:id,row,container,selector,field,move,horizontal,
      x,y,scroll:container.scrollLeft,baseline:dbRaw,active:false,swipe:false,targetRow:null};
    g.timer=setTimeout(()=>{
      if(gesture!==g)return;
      g.active=true;
      if(horizontal){arranging=true;container.classList.add('arranging');}
      row.classList.add('dragging');
      lastTap=null;
      try {if(kind==='pointer')container.setPointerCapture?.(pointer);} catch (_) {}
    },450);
  }
  root.addEventListener('pointerdown',event=>{
    const control=event.target.closest('button[data-action]');
    if(event.button===0&&(event.pointerType!=='touch'||control?.dataset.action==='category')){
      beginGesture(control,'pointer',event.pointerId,event.clientX,event.clientY);
    }
  });
  function moveGesture(kind,pointer,x,y,event) {
    const g=gesture;if(!g||g.kind!==kind||g.pointer!==pointer)return;
    const dx=x-g.x,dy=y-g.y;
    if(!g.active) {
      if(Math.hypot(dx,dy)>9){clearTimeout(g.timer);g.swipe=true;lastTap=null;}
      if(g.horizontal&&g.swipe&&Math.abs(dx)>Math.abs(dy)){g.container.scrollLeft=g.scroll-dx;event.preventDefault?.();}
      return;
    }
    if(event.cancelable===false){clearGesture(g);return;}
    event.preventDefault?.();
    const candidate=document.elementFromPoint(x,y)?.closest(g.selector);
    g.targetRow?.classList.remove('tw-drop-target');
    g.targetRow=candidate&&g.container.contains(candidate)?candidate:null;
    g.target=g.targetRow?.dataset[g.field]||g.id;
    if(g.target!==g.id)g.targetRow.classList.add('tw-drop-target');
  }
  function clearGesture(g) {
    clearTimeout(g.timer);gesture=null;
    g.row.classList.remove('dragging');
    g.targetRow?.classList.remove('tw-drop-target');
    if(g.active||g.swipe)ignoreClickUntil=Date.now()+500;
    try {if(g.kind==='pointer'&&g.container.hasPointerCapture?.(g.pointer))g.container.releasePointerCapture(g.pointer);} catch (_) {}
  }
  function finishGesture(kind,pointer,cancel=false) {
    const g=gesture;if(!g||g.kind!==kind||g.pointer!==pointer)return;
    clearGesture(g);
    if(!cancel&&g.active&&g.target!==g.id){
      try{mutate(next=>g.move(next,g.target),g.baseline);}catch(error){fail(error);refresh();}
    }
  }
  window.addEventListener('pointermove',event=>moveGesture('pointer',event.pointerId,event.clientX,event.clientY,event),{passive:false});
  window.addEventListener('pointerup',event=>finishGesture('pointer',event.pointerId));
  window.addEventListener('pointercancel',event=>finishGesture('pointer',event.pointerId,true));
  window.addEventListener('blur',()=>{if(gesture)clearGesture(gesture);});
  root.addEventListener('touchstart',event=>{
    if(event.touches.length!==1){if(gesture?.kind==='touch')clearGesture(gesture);return;}
    const control=event.target.closest('button[data-sort-handle]'), point=event.touches[0];
    beginGesture(control,'touch',point.identifier,point.clientX,point.clientY);
  },{passive:true});
  root.addEventListener('touchmove',event=>{
    const point=event.touches[0];
    if(point)moveGesture('touch',point.identifier,point.clientX,point.clientY,event);
  },{passive:false});
  for(const type of ['touchend','touchcancel']){
    root.addEventListener(type,event=>{
      for(const point of event.changedTouches)finishGesture('touch',point.identifier,type==='touchcancel');
    });
  }
  window.addEventListener('storage',event=>{if(event.key===key||event.key===null)refresh();});
  window.addEventListener('liminal-cloud-ready',()=>{syncPending=false;refresh();});
  if(syncPending){window.CloudSync.whenReady().then(()=>{syncPending=false;refresh();},()=>{syncPending=false;refresh();});}
  window.addEventListener('omniverse:languagechange',refresh);
  // Never save a default empty notebook on startup; let the cloud deliver an
  // existing store first. Writes take place only on explicit user mutations.
  refresh();
})();
