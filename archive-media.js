// Shared Book/Cinema home: read-only projections of the existing title lists,
// plus an independent event log. Both media archives keep full lists together
// while FOLLOW and CONTINUE are tracking views. No title is copied or migrated.
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.ArchiveMedia=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  const esc=value=>String(value??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
  const clean=value=>String(value??'').trim();
  const arr=value=>Array.isArray(value)?value:[];
  const copy=value=>JSON.parse(JSON.stringify(value));
  const id=()=>globalThis.crypto?.randomUUID?.()||'m_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2);
  const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
  const unique=values=>[...new Set(values.map(clean).filter(Boolean))];
  const SHELF='shelf:',ALL='all',FOLLOW='follow',CONTINUE='continue',UNSORTED='unsorted',NONE='',DEFAULT='default';
  const defaults=()=>({version:1,eventCategories:[{id:DEFAULT,label:'LOG'}],shelves:[],headings:{},events:[]});
  function metadata(raw){
    const input=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
    const categories=arr(input.eventCategories).filter(c=>c&&clean(c.id)&&clean(c.label));
    const eventCategories=categories.length?categories:defaults().eventCategories;
    return {...input,version:1,eventCategories,shelves:unique(arr(input.shelves)),
      headings:input.headings&&typeof input.headings==='object'&&!Array.isArray(input.headings)?input.headings:{},events:arr(input.events)};
  }
  function read(storage,key){try{return metadata(JSON.parse(storage.getItem(key)));}catch{return defaults();}}
  function ordered(projects){return arr(projects).slice().filter(p=>p&&typeof p==='object').sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));}
  function shelves(projects,extra=[]){return unique([...arr(extra),...ordered(projects).map(p=>p.shelf)]);}
  function sectionAt(project,index){
    let offset=0;
    for(const [i,section] of arr(project.sections).entries()){
      const n=Math.max(0,parseInt(section?.count,10)||0);
      if(index>=offset&&index<offset+n)return {index:i,name:clean(section.name)};
      offset+=n;
    }
    return {index:-1,name:''};
  }
  // Preserve the original section membership and title order without a
  // separate management page. A stale drag never overwrites cloud changes.
  function reorderTitles(projects,projectId,from,to,expected){
    if(!Array.isArray(projects))throw Error('列表无法读取，请刷新');
    const next=copy(projects),project=next.find(p=>p?.id===projectId);
    if(!project||!Array.isArray(project.items)||JSON.stringify(project.items)!==expected)throw Error('列表已更新，请重新打开');
    const items=project.items;
    if(!Number.isInteger(from)||!Number.isInteger(to)||!items[from]||!items[to])throw Error('列表已更新，请重新打开');
    if(from===to)return next;
    const fromSection=sectionAt(project,from).index,toSection=sectionAt(project,to).index;
    if(fromSection>=0&&toSection>=0&&fromSection!==toSection){
      project.sections[fromSection].count=Math.max(0,(parseInt(project.sections[fromSection].count,10)||0)-1);
      project.sections[toSection].count=(parseInt(project.sections[toSection].count,10)||0)+1;
    }
    items.splice(to,0,items.splice(from,1)[0]);
    items.forEach((item,index)=>{if(item&&(!clean(item.name)||/^(?:Title \d+|影片\d+)$/.test(clean(item.name))))item.name='Title '+(index+1);});
    project.count=items.length;return next;
  }
  function groups(projects,tab,category=ALL){
    const shelf=String(category??'').startsWith(SHELF)?String(category).slice(SHELF.length):null;
    // ALL is only the internal projection used by the model and progress
    // summary. It is never offered as a visible category.
    const matches=p=>category===ALL||(category===UNSORTED&&!clean(p.shelf))||(shelf!==null&&clean(p.shelf)===shelf);
    return ordered(projects).filter(matches).map(project=>{
      const items=arr(project.items);
      const rows=items.flatMap((item,index)=>item&&(tab==='list'||((tab==='log')===!!item.collected))?[{item,index,section:sectionAt(project,index)}]:[]);
      return {project,rows,total:items.length,done:items.filter(item=>item?.collected).length};
    }).filter(group=>group.rows.length||((tab==='queue'||tab==='list')&&group.total===0));
  }
  function episodeNumber(value,optional=false){
    if(value===null||value===undefined||clean(value)===''){
      if(optional)return null;
      throw Error('请输入已看到的集数');
    }
    const raw=clean(value);
    if(!/^\d{1,4}$/.test(raw))throw Error('集数请输入 0–9999 的整数');
    return Number(raw);
  }
  function makeProgress(input){
    const episode=episodeNumber(input?.episode),total=episodeNumber(input?.total,true);
    if(total!==null&&(total<1||total<episode))throw Error('总集数不能小于已看到的集数');
    return {episode,total,paused:input?.paused===true||input?.paused==='1'};
  }
  function readProgress(record){
    if(!record||typeof record!=='object'||Array.isArray(record))return null;
    try{return makeProgress(record);}catch{return null;}
  }
  function progressText(record){
    const progress=readProgress(record);if(!progress)return '';
    return 'EP '+String(progress.episode).padStart(2,'0')+(progress.total!==null?' / '+String(progress.total).padStart(2,'0'):'');
  }
  function pageNumber(value,optional=false){
    if(value===null||value===undefined||clean(value)===''){
      if(optional)return null;
      throw Error('请输入已读页码');
    }
    const raw=clean(value);if(!/^\d{1,5}$/.test(raw))throw Error('页码请输入 0–99999 的整数');
    return Number(raw);
  }
  function makeReadingProgress(input){
    const page=pageNumber(input?.page),total=pageNumber(input?.total,true);
    if(total!==null&&(total<1||total<page))throw Error('总页数不能小于已读页码');
    return {page,total,paused:input?.paused===true||input?.paused==='1'};
  }
  function readReadingProgress(record){
    if(!record||typeof record!=='object'||Array.isArray(record))return null;
    try{return makeReadingProgress(record);}catch{return null;}
  }
  function readingProgressText(record){
    const progress=readReadingProgress(record);if(!progress)return '';
    return 'P. '+progress.page+(progress.total!==null?' / '+progress.total:'');
  }
  function progressRows(projects,kind='cinema'){
    return groups(projects,'queue').flatMap(group=>group.rows.flatMap(row=>{
      const progress=kind==='reading'?readReadingProgress(row.item.readingProgress):readProgress(row.item.watchProgress);
      return progress?[{...row,project:group.project,progress}]:[];
    }));
  }
  function readingFollowRows(projects){
    return groups(projects,'queue').flatMap(group=>group.rows.filter(row=>row.item.readingFollow===true).map(row=>({...row,project:group.project})));
  }
  // Identity-safe reading tracking updates merge into the fresh stored list.
  // Older books without IDs are matched conservatively, avoiding ambiguous
  // repeated placeholders or a moved/replaced row.
  const readingIdentity=item=>JSON.stringify([item?.name||'',item?.author||'',item?.publisher||'',item?.format||'',item?.img||'',item?.collectedDate||'']);
  function readingRef(project,index){
    const item=project?.items?.[index];return item&&clean(project.id)?{projectId:project.id,itemId:item.id||'',index,identity:readingIdentity(item)}:null;
  }
  function updateReadingTracking(projects,ref,field,before,value){
    if(!Array.isArray(projects)||!ref||!['readingProgress','readingFollow'].includes(field))throw Error('该记录已更新，请重新打开');
    const next=copy(projects),matchingProjects=next.filter(p=>p?.id===ref.projectId);if(matchingProjects.length!==1)throw Error('该记录已更新，请重新打开');
    const project=matchingProjects[0],items=arr(project.items);
    const matches=items.flatMap((item,index)=>item&&(ref.itemId?item.id===ref.itemId:readingIdentity(item)===ref.identity)?[index]:[]);
    if(matches.length!==1||(!ref.itemId&&matches[0]!==ref.index))throw Error('该记录已更新，请重新打开');
    const index=matches[0],item=items[index];
    if(item.collected)throw Error('该书已读完，请重新打开');
    const current=field==='readingFollow'?item.readingFollow===true:item.readingProgress??null;
    if(JSON.stringify(current)!==before)throw Error('追踪记录已在其他设备更新，请重新打开');
    if(field==='readingFollow'){if(value===true)item.readingFollow=true;else delete item.readingFollow;}
    else if(value===null)delete item.readingProgress;
    else item.readingProgress=makeReadingProgress(value);
    return {projects:next,projectId:project.id,index};
  }
  function eventRows(meta,category){
    const first=meta.eventCategories[0]?.id||DEFAULT;
    const ids=new Set(meta.eventCategories.map(c=>c.id));
    return arr(meta.events).filter(event=>event&&((ids.has(event.categoryId)?event.categoryId:first)===category))
      .slice().sort((a,b)=>clean(b.date).localeCompare(clean(a.date))||clean(b.createdAt).localeCompare(clean(a.createdAt)));
  }
  function tabFrom(value,kind){
    if(['event','events'].includes(value))return 'event';
    if(['queue','stock','watch','watchlist'].includes(value))return 'queue';
    return 'log';
  }
  function imageMarkup(value,placeholder,kind=''){
    const src=clean(value),safe=/^(?:https?:\/\/|cloud:\/\/|data:image\/(?:png|jpe?g|webp|gif);|(?:\.?\.?\/)?[\w.-]+\/)/i.test(src);
    return '<span class="ma-media '+kind+'">'+(safe?'<img src="'+esc(src)+'" alt="" loading="lazy">':'<span>'+esc(placeholder)+'</span>')+'</span>';
  }
  function mount(options){
    const {kind,storage,root,nav}=options;
    const cinema=kind==='cinema',key=kind+'_archive_v1';
    const doc=root.ownerDocument,win=doc.defaultView;
    const params=new URLSearchParams(win.location.search);
    let tab=tabFrom(params.get('tab'),kind),category=params.get('category')||(tab==='event'?DEFAULT:NONE);
    const isListCategory=value=>value===UNSORTED||value===ALL||String(value??'').startsWith(SHELF);
    // An old WATCH LIST shelf URL still lands on that exact complete list.
    if(tab==='queue'&&isListCategory(category))tab='log';
    const fullList=()=>tab==='log',tracking=()=>tab==='queue';
    const projection=()=>fullList()?'list':tab;
    const progressField=cinema?'watchProgress':'readingProgress';
    const progressReader=cinema?readProgress:readReadingProgress;
    const progressFormatter=cinema?progressText:readingProgressText;
    let expanded=new Set(),memory=new Set(),meta=read(storage,key);
    let lastProjectTap=null,titlePress=null,suppressTitleClick=false;
    const selectedByTab={};
    const filterKey=()=>tab+':'+category;
    const labels={event:'EVENT',queue:cinema?'WATCH':'READ',log:'LIST'};
    const titles={event:'Attended Events',queue:cinema?'Watch':'Read',log:'Lists'};
    const dialog=doc.createElement('dialog');dialog.id='mediaArchiveDialog';dialog.className='ma-dialog';dialog.setAttribute?.('data-app-back-layer','');doc.body.append(dialog);
    let working=false;
    const getProjects=()=>arr(options.getProjects());
    const fresh=()=>read(storage,key);
    const saveMeta=value=>{storage.setItem(key,JSON.stringify(value));meta=value;};
    function categories(){
      if(tab==='event')return meta.eventCategories.map(c=>({id:c.id,label:c.label,editable:true}));
      if(tracking())return [{id:FOLLOW,label:'FOLLOW'},{id:CONTINUE,label:'CONTINUE'}];
      const lists=getProjects();
      return [...shelves(lists,meta.shelves).map(name=>({id:SHELF+name,label:name,editable:true})),
        ...(lists.some(p=>p&&!clean(p.shelf))?[{id:UNSORTED,label:'UNSORTED'}]:[])];
    }
    function ensureCategory(){
      const valid=categories();
      if(!valid.some(c=>c.id===category)){
        if(tab==='event')category=valid[0]?.id||DEFAULT;
        else{
          const regular=valid.filter(c=>c.id!==FOLLOW&&c.id!==CONTINUE);
          category=regular.find(c=>groups(getProjects(),projection(),c.id).length)?.id||regular[0]?.id||(tracking()&&!cinema?CONTINUE:valid[0]?.id)||NONE;
        }
      }
      selectedByTab[tab]=category;
    }
    function remember(){
      const url=new URL(win.location.href);
      url.searchParams.set('tab',tab==='queue'?(cinema?'watch':'stock'):tab);
      if(!category||(tab==='event'&&category===meta.eventCategories[0]?.id))url.searchParams.delete('category');
      else url.searchParams.set('category',category);
      win.history.replaceState(win.history.state,'',url.href);
    }
    function navigate(next,selected){
      if(!Object.hasOwn(labels,next))return;
      if(next==='queue'&&isListCategory(selected))next='log';
      clearTimeout(categoryDblclickTimer);lastProjectTap=null;clearTitlePress();
      options.exitArrange?.();
      if(tab!==next){tab=next;category=selected||selectedByTab[next]||(next==='event'?(meta.eventCategories[0]?.id||DEFAULT):NONE);}
      else if(selected)category=selected;
      render();remember();win.scrollTo(0,0);
    }
    function toolbar(title,count,action,label){
      return '<div class="ma-toolbar"><div class="ma-heading"><h2 tabindex="0" title="Double-click to edit" data-ma-heading>'+esc(title)+'</h2><span class="ma-count'+(fullList()?' ma-list-count':'')+'">'+esc(count)+'</span></div>'+
        (action?'<button type="button" class="ma-action" data-ma-action="'+action+'">'+esc(label)+'</button>':'')+'</div>';
    }
    function empty(text){return '<div class="ma-empty">'+esc(text)+'</div>';}
    function eventCard(event){
      const eid=esc(event.id),open=expanded.has('event:'+event.id),memo=memory.has(event.id);
      return '<article class="ma-entry"><button type="button" class="ma-row ma-event" data-ma-action="toggle-event" data-id="'+eid+'" aria-expanded="'+open+'">'+
        imageMarkup(event.poster,'POSTER','ma-event-cover')+'<span class="ma-copy"><small>'+esc(clean(event.date).replace(/-/g,'.'))+'</small><strong>'+esc(event.name)+'</strong>'+
        (event.place?'<span>'+esc(event.place)+'</span>':'')+(event.ticket?'<small>チケット　'+esc(event.ticket)+'</small>':'')+'</span></button>'+
        (open?'<div class="ma-expanded"><div class="ma-tools"><button class="ma-action" type="button" data-ma-action="edit-event" data-id="'+eid+'">Edit Event</button></div>'+
          '<div class="ma-fold"><button class="ma-fold-title" type="button" data-ma-action="toggle-memory" data-id="'+eid+'" aria-expanded="'+memo+'">RECORD &amp; MEMORY</button>'+
          (memo?'<div class="ma-memory"><div class="ma-notes">'+esc(event.notes||'—')+'</div><button class="ma-action" type="button" data-ma-action="edit-memory" data-id="'+eid+'">Edit</button></div>':'')+'</div></div>':'')+'</article>';
    }
    function titleRow(project,row){
      const item=row.item,title=options.getTitle?.(project,item,row.index)||item.name||'—';
      const info=cinema?[item.releaseDate,item.studio,item.duration]:[item.author,item.publisher,item.format];
      const inSummary=tracking()&&(category===CONTINUE||(!cinema&&category===FOLLOW));
      const detail=(tab==='log'&&item.collected?[item.collectedDate,...info]:inSummary?[project.name!==title?project.name:'',...info]:info).map(clean).filter(Boolean).join(' · ');
      const rating=tab==='log'&&item.collected&&item.rating?'<span class="ma-rating" data-rating="'+esc(item.rating)+'">'+esc(item.rating)+'</span>':'';
      const stateLabel=cinema?(item.collected?'Watched':'Unwatched'):(item.collected?'Read':'Unread');
      const watchState=fullList()?'<span class="ma-watch-state'+(item.collected?' is-watched':'')+'" role="img" title="'+stateLabel+'" aria-label="'+stateLabel+'">'+(item.collected?'✓':'')+'</span>':'';
      const main='<button class="ma-title-row" type="button" data-ma-action="open-title" data-id="'+esc(project.id)+'" data-index="'+row.index+'">'+
        imageMarkup(item.img||item.checkinImg,'','ma-title-cover')+'<span class="ma-title-copy"><strong>'+esc(title)+'</strong>'+
        (detail?'<small>'+esc(detail)+'</small>':'')+(item.note?'<small class="ma-item-note">'+esc(item.note)+'</small>':'')+'</span>'+rating+watchState+'</button>';
      if(item.collected||!(tracking()||fullList())||!options.saveProgress)return main;
      const progress=progressReader(item[progressField]);
      if(!cinema&&tracking()&&category===FOLLOW&&!progress)return main;
      const marker='<button class="ma-progress-action'+(progress?' tracked':'')+(progress?.paused?' paused':'')+'" type="button" data-ma-action="edit-progress" data-id="'+esc(project.id)+'" data-index="'+row.index+'" aria-label="'+esc((progress?'Edit progress — ':cinema?'Set episode progress — ':'Set reading progress — ')+title)+'">'+
        '<span>'+esc(progress?progressFormatter(progress):cinema?'EP +':'P. +')+'</span>'+(progress?.paused?'<small>ON HOLD</small>':'')+'</button>';
      return '<div class="ma-title-line">'+main+marker+'</div>';
    }
    function collectionCard(group){
      const {project,rows,total,done}=group,pid=esc(project.id),open=expanded.has(tab+':'+project.id),count=tab==='log'?done:total-done;
      const countMarkup=fullList()?'<span class="ma-total ma-list-progress"><span>'+done+' / '+total+'</span><small>'+Math.max(0,total-done)+' LEFT</small></span>':'<span class="ma-total">'+esc(count)+'</span>';
      let contents='',previous=-2;
      if(open){
        for(const row of rows){
          if(row.section.index!==previous){previous=row.section.index;if(row.section.name&&row.section.name.toLocaleLowerCase()!=='all')contents+='<div class="ma-section-label">'+esc(row.section.name)+'</div>';}
          contents+=titleRow(project,row);
        }
      }
      return '<article class="ma-entry ma-collection"><div class="project-row ma-row ma-collection-row" role="button" tabindex="0" data-ma-action="toggle-project" data-id="'+pid+'" title="Double-click to edit" aria-keyshortcuts="F2" aria-expanded="'+open+'">'+
        imageMarkup(project.icon,clean(project.name).slice(0,1),'ma-collection-cover')+'<span class="ma-copy"><strong>'+esc(project.name||'—')+'</strong>'+
        (project.shelf?'<span>'+esc(project.shelf)+'</span>':'')+(project.note?'<small class="ma-item-note">'+esc(project.note)+'</small>':'')+'</span>'+countMarkup+
        '<button class="project-delete-x" type="button" data-ma-action="delete-project" data-id="'+pid+'" aria-label="Delete">×</button></div>'+
        (open?'<div class="ma-expanded ma-collection-expanded"><div class="ma-child-list">'+
          (tab==='queue'||fullList()?'<div class="ma-tools ma-column-actions"><button type="button" class="ma-action ma-plus" aria-label="Add title" data-ma-action="add-title" data-id="'+pid+'">+</button></div>':'')+
          (contents||empty('—'))+'</div></div>':'')+'</article>';
    }
    function render(){
      clearTitlePress();meta=fresh();ensureCategory();
      nav.innerHTML=Object.entries(labels).map(([value,label])=>'<button type="button" data-ma-tab="'+value+'" '+(tab===value?'class="active" aria-current="page"':'aria-current="false"')+'>'+label+'</button>').join('');
      const cats=categories();
      const tabs=cats.map(c=>'<button type="button" class="'+(category===c.id?'active ':'')+'ma-category" data-ma-action="category" data-id="'+esc(c.id)+'" '+(c.editable?'data-ma-editable="true" title="Double-click to edit"':'')+' aria-pressed="'+(category===c.id)+'">'+esc(c.label)+'</button>').join('');
      let title=meta.headings[filterKey()]||(fullList()?meta.headings['queue:'+category]:null)||(category.startsWith(SHELF)?category.slice(SHELF.length):category===UNSORTED?'Unsorted':tab==='event'&&category!==(meta.eventCategories[0]?.id)?cats.find(c=>c.id===category)?.label:titles[tab]);
      let inner;
      if(tab==='event'){
        const rows=eventRows(meta,category);
        inner=toolbar(title,rows.length+' 场','new-event','+ Event')+'<div class="ma-list">'+(rows.map(eventCard).join('')||empty('暂无活动'))+'</div>';
      }else if(tracking()&&category===FOLLOW){
        if(cinema)inner=toolbar(meta.headings[filterKey()]||'Follow','',null,'')+'<div class="ma-list ma-follow" id="archiveFollowList"></div>';
        else{
          const rows=readingFollowRows(getProjects());
          inner=toolbar(meta.headings[filterKey()]||'Follow',rows.length+' 本',null,'')+'<div class="ma-list ma-continue">'+
            (rows.map(row=>titleRow(row.project,row)).join('')||empty('暂无追踪书籍'))+'</div>';
        }
      }else if(tracking()&&category===CONTINUE){
        const rows=progressRows(getProjects(),kind);
        inner=toolbar(meta.headings[filterKey()]||'Continue',rows.length+' '+(cinema?'部':'本'),null,'')+'<div class="ma-list ma-continue">'+
          (rows.map(row=>titleRow(row.project,row)).join('')||empty(cinema?'暂无观看进度':'暂无阅读进度'))+'</div>';
      }else{
        const rows=groups(getProjects(),projection(),category),count=rows.reduce((n,g)=>n+g.rows.length,0);
        const done=rows.reduce((n,g)=>n+g.done,0),total=rows.reduce((n,g)=>n+g.total,0);
        const summary=fullList()?done+' / '+total+' '+(cinema?'部':'本')+' · '+Math.max(0,total-done)+' LEFT':count+' 本';
        inner=toolbar(title,summary,'new-project','+ List')+'<div class="ma-list">'+
          (rows.map(collectionCard).join('')||empty(fullList()?(cinema?'暂无片单':'暂无书单'):tab==='log'?'暂无记录':'暂无待读'))+'</div>';
      }
      root.innerHTML='<div class="ma-subnav"><div class="ma-categories" role="group">'+tabs+'</div>'+(tracking()?'':'<button type="button" class="ma-action" data-ma-action="new-category">+ Category</button>')+'</div><div class="ma-shell">'+inner+'</div>';
      if(tab==='queue'&&category===FOLLOW)options.renderFollow?.();
    }
    function form(title,body,onSave,onDelete){
      if(working)return;
      dialog.innerHTML='<form class="ma-form"><div class="ma-form-head"><h2>'+esc(title)+'</h2><button type="button" class="ma-close" data-close aria-label="Close">×</button></div>'+
        body+'<p class="ma-error" role="status"></p><div class="ma-form-actions">'+(onDelete?'<button type="button" class="ma-delete">Delete</button>':'')+
        '<button type="button" class="ma-cancel" data-close>Cancel</button><button type="submit" class="ma-save">Save</button></div></form>';
      const f=dialog.querySelector('form'),error=dialog.querySelector('.ma-error');
      const close=()=>{if(!working)dialog.close();};
      dialog.querySelector('.ma-close').onclick=close;dialog.querySelector('.ma-cancel').onclick=close;
      f.onsubmit=async event=>{event.preventDefault();if(working)return;working=true;f.querySelector('.ma-save').disabled=true;error.textContent='';
        try{await onSave(f);dialog.close();render();remember();}catch(e){error.textContent=e?.message||'保存失败，请重试';}
        finally{working=false;const button=f.querySelector('.ma-save');if(button)button.disabled=false;}};
      if(onDelete)dialog.querySelector('.ma-delete').onclick=()=>{
        if(working)return;
        const button=f.querySelector('.ma-delete');
        if(button.dataset.armed!=='true'){button.dataset.armed='true';button.textContent='Confirm';error.textContent='再次点击确认删除。';return;}
        try{onDelete();dialog.close();render();remember();}catch(e){error.textContent=e?.message||'保存失败，请重试';}
      };
      if(!dialog.open)dialog.showModal();win.requestAnimationFrame(()=>f.querySelector('input:not([type=hidden]):not([type=file]),textarea')?.focus());
    }
    const input=(name,label,value='',type='text',extra='')=>'<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
    function editCategory(categoryId){
      const eventPage=tab==='event',current=categories().find(c=>c.id===categoryId&&c.editable);
      const old=current?.label||'';
      form(current?'Edit Category':'New Category',input('name','Name',old,'text','maxlength="60" required'),f=>{
        const name=clean(f.elements.name.value);if(!name)throw Error('请输入名称');
        const next=fresh();
        if(eventPage){
          if(next.eventCategories.some(c=>c.label===name&&c.id!==categoryId))throw Error('分类名称已存在');
          if(current){const c=next.eventCategories.find(c=>c.id===categoryId);if(!c)throw Error('分类已更新');c.label=name;category=c.id;}
          else{category=id();next.eventCategories.push({id:category,label:name});}
        }else{
          const existing=shelves(getProjects(),next.shelves);
          if(existing.includes(name)&&name!==old)throw Error('分类名称已存在');
          if(current&&old!==name){getProjects().forEach(p=>{if(clean(p.shelf)===old)p.shelf=name;});options.saveProjects?.();next.shelves=next.shelves.filter(s=>s!==old);
            for(const part of ['queue','log']){const oldKey=part+':'+SHELF+old;if(Object.hasOwn(next.headings,oldKey)){next.headings[part+':'+SHELF+name]=next.headings[oldKey];delete next.headings[oldKey];}}}
          next.shelves=unique([...next.shelves,name]);category=SHELF+name;
        }
        saveMeta(next);
      },current&&(eventPage?meta.eventCategories.length>1:true)?()=>{
        const next=fresh();
        if(eventPage){
          next.eventCategories=next.eventCategories.filter(c=>c.id!==categoryId);
          const first=next.eventCategories[0]?.id||DEFAULT;
          next.events.forEach(e=>{if(e.categoryId===categoryId)e.categoryId=first;});
          delete next.headings['event:'+categoryId];category=first;
        }else{
          // A deleted category never deletes its lists or titles.
          getProjects().forEach(p=>{if(clean(p.shelf)===old)p.shelf='';});options.saveProjects?.();
          next.shelves=next.shelves.filter(s=>s!==old);delete next.headings['queue:'+SHELF+old];delete next.headings['log:'+SHELF+old];category=UNSORTED;
        }
        saveMeta(next);
      }:null);
    }
    function editHeading(){
      const keyForHeading=filterKey(),value=root.querySelector('[data-ma-heading]')?.textContent||'';
      form('Edit Title',input('name','Name',value,'text','maxlength="100" required'),f=>{const name=clean(f.elements.name.value);if(!name)throw Error('请输入名称');const next=fresh();next.headings[keyForHeading]=name;saveMeta(next);});
    }
    function editEvent(eventId){
      const current=meta.events.find(e=>e.id===eventId),stable=eventId||id();
      let poster=current?.poster||'',imagePending=false,draftGeneration=0;
      const categoryId=current?.categoryId||category;
      const tags=meta.eventCategories.map(c=>'<button class="ma-tag '+(c.id===categoryId?'active':'')+'" type="button" data-value="'+esc(c.id)+'" aria-pressed="'+(c.id===categoryId)+'">'+esc(c.label)+'</button>').join('');
      form(current?'Edit Event':'New Event',input('name','活动名称',current?.name||'','text','required maxlength="200"')+
        '<div class="ma-form-grid">'+input('date','参加日期',current?.date||today(),'date','required')+input('place','地点',current?.place||'')+'</div>'+
        input('ticket','チケット',current?.ticket||'')+'<label>海报</label><div class="ma-image-field"><img class="ma-preview" alt="" '+(poster?'src="'+esc(poster)+'"':'hidden')+'><button type="button" class="ma-action ma-image-choose">Select image</button><button class="ma-action ma-image-clear" type="button" '+(poster?'':'hidden')+'>Clear</button><input type="file" accept="image/*" class="ma-image-input" hidden></div>'+
        '<label>归属分类</label><input type="hidden" name="eventCategory" value="'+esc(categoryId)+'"><div class="ma-tags">'+tags+'</div>',async f=>{
        if(imagePending)throw Error('图片仍在读取，请稍等');
        const name=clean(f.elements.name.value);if(!name)throw Error('请输入活动名称');
        let uploaded=poster;
        if(poster.startsWith('data:')&&options.uploadImage)uploaded=await options.uploadImage(poster,stable);
        const next=fresh(),index=next.events.findIndex(e=>e.id===stable);
        if(current&&index<0)throw Error('该记录已更新，请重新打开');
        const selected=f.elements.eventCategory.value,categoryId=next.eventCategories.some(c=>c.id===selected)?selected:next.eventCategories[0].id;
        const record={...(index>=0?next.events[index]:{id:stable,createdAt:new Date().toISOString(),notes:''}),name,date:f.elements.date.value,place:clean(f.elements.place.value),
          ticket:clean(f.elements.ticket.value),poster:uploaded,categoryId};
        if(index>=0)next.events[index]=record;else next.events.push(record);
        saveMeta(next);category=categoryId;expanded.add('event:'+stable);
      },current?()=>{const next=fresh();next.events=next.events.filter(e=>e.id!==stable);saveMeta(next);expanded.delete('event:'+stable);memory.delete(stable);}:null);
      const f=dialog.querySelector('form');
      if(!f)return;
      const file=f.querySelector('.ma-image-input'),pic=f.querySelector('.ma-preview'),clear=f.querySelector('.ma-image-clear');
      const refresh=()=>{pic.hidden=!poster;clear.hidden=!poster;if(poster)pic.src=poster;else pic.removeAttribute('src');};
      f.querySelector('.ma-image-choose').onclick=()=>file.click();
      clear.onclick=()=>{draftGeneration++;imagePending=false;poster='';file.value='';refresh();};
      file.onchange=async()=>{if(!file.files?.[0])return;const generation=++draftGeneration;imagePending=true;
        try{const data=await options.readImage(file.files[0]);if(generation===draftGeneration){poster=data;refresh();}}
        catch{f.querySelector('.ma-error').textContent='图片读取失败';}finally{if(generation===draftGeneration)imagePending=false;}};
      f.querySelectorAll('.ma-tag').forEach(button=>{button.onclick=()=>{f.elements.eventCategory.value=button.dataset.value;f.querySelectorAll('.ma-tag').forEach(tag=>{tag.classList.toggle('active',tag===button);tag.setAttribute('aria-pressed',String(tag===button));});};});
    }
    function editMemory(eventId){
      const current=meta.events.find(e=>e.id===eventId);if(!current)return;
      form('RECORD & MEMORY','<textarea name="notes" rows="7">'+esc(current.notes||'')+'</textarea>',f=>{
        const next=fresh(),event=next.events.find(e=>e.id===eventId);if(!event)throw Error('该记录已更新，请重新打开');
        event.notes=clean(f.elements.notes.value);saveMeta(next);memory.add(eventId);
      });
    }
    function editProgress(projectId,index){
      if(!options.progressRef||!options.saveProgress)return;
      const project=getProjects().find(p=>p?.id===projectId),item=project?.items?.[index];
      if(!item||item.collected)return;
      const ref=options.progressRef(project,index);if(!ref)return;
      const before=JSON.stringify(item[progressField]??null),progress=progressReader(item[progressField]);
      const paused=progress?.paused?'1':'0',title=options.getTitle?.(project,item,index)||item.name||'—',field=cinema?'episode':'page',max=cinema?9999:99999;
      form(cinema?'Episode Progress':'Reading Progress','<p class="ma-progress-title">'+esc(title)+'</p><div class="ma-form-grid">'+
        input(field,cinema?'已看到第几集':'已读到第几页',progress?.[field]??'','number','min="0" max="'+max+'" step="1" inputmode="numeric" required')+
        input('total',cinema?'总集数（可空）':'总页数（可空）',progress?.total??'','number','min="1" max="'+max+'" step="1" inputmode="numeric"')+'</div>'+
        '<label>Status</label><input type="hidden" name="paused" value="'+paused+'"><div class="ma-tags">'+
        [['0',cinema?'WATCHING':'READING'],['1','ON HOLD']].map(([value,label])=>'<button type="button" class="ma-tag '+(value===paused?'active':'')+'" data-value="'+value+'" aria-pressed="'+(value===paused)+'">'+label+'</button>').join('')+'</div>',
        f=>{const data={[field]:f.elements[field].value,total:f.elements.total.value,paused:f.elements.paused.value};return options.saveProgress(ref,before,(cinema?makeProgress:makeReadingProgress)(data));},
        item[progressField]!=null?()=>options.saveProgress(ref,before,null):null);
      const f=dialog.querySelector('form');if(!f)return;
      f.querySelectorAll('.ma-tag').forEach(button=>{button.onclick=()=>{f.elements.paused.value=button.dataset.value;
        f.querySelectorAll('.ma-tag').forEach(tag=>{tag.classList.toggle('active',tag===button);tag.setAttribute('aria-pressed',String(tag===button));});};});
    }
    function toggle(set,key){if(set.has(key))set.delete(key);else set.add(key);render();}
    function doAction(action,value,index,event){
      if(action==='category'){category=value;render();remember();win.scrollTo(0,0);}
      else if(action==='new-category'){if(!tracking())editCategory();}
      else if(action==='new-event')editEvent();
      else if(action==='edit-event')editEvent(value);
      else if(action==='toggle-event')toggle(expanded,'event:'+value);
      else if(action==='toggle-memory')toggle(memory,value);
      else if(action==='edit-memory')editMemory(value);
      else if(action==='new-project')options.addProject?.(category.startsWith(SHELF)?category.slice(SHELF.length):'');
      else if(action==='toggle-project')projectTap(value,event);
      else if(action==='manage-project')options.manageProject?.(value);
      else if(action==='add-title')options.addTitle?.(value);
      else if(action==='open-title')options.openTitle?.(value,Number(index));
      else if(action==='edit-progress')editProgress(value,Number(index));
      else if(action==='delete-project')options.deleteProject?.(event,value);
    }
    function projectTap(value,event){
      if(options.canToggleProject?.()===false){lastProjectTap=null;return;}
      const key=tab+':'+value,now=Number.isFinite(event?.timeStamp)?event.timeStamp:Date.now(),previous=lastProjectTap,wasOpen=expanded.has(key);
      const paired=previous?.key===key&&now>=previous.at;
      if(event?.detail!==0&&paired&&now-previous.at<=450){
        lastProjectTap=null;previous.wasOpen?expanded.add(key):expanded.delete(key);render();options.manageProject?.(value);return;
      }
      lastProjectTap=event?.detail!==0?{key,at:now,wasOpen,paired}:null;toggle(expanded,key);
    }
    function clearTitlePress(){
      const press=titlePress;if(!press)return;
      titlePress=null;clearTimeout(press.timer);
      press.row.classList?.remove('ma-title-dragging');press.target?.classList?.remove('ma-title-drop');
      if(press.held){
        suppressTitleClick=true;
        try{if(press.kind==='pointer'&&root.hasPointerCapture?.(press.pointerId))root.releasePointerCapture(press.pointerId);}catch{}
      }
    }
    function beginTitlePress(target,kind,pointerId,x,y){
      const control=target.closest?.('[data-ma-action]'),dataset=control?.dataset;
      if(!titlePress)suppressTitleClick=false;
      if(titlePress||!fullList()||!options.moveTitle||dataset?.maAction!=='open-title'||options.canToggleProject?.()===false)return;
      const project=getProjects().find(p=>p.id===dataset.id),index=Number(dataset.index);
      if(!project?.items?.[index]||project.items.length<2)return;
      const press=titlePress={row:control,kind,pointerId,id:project.id,index,targetIndex:index,x,y,expected:JSON.stringify(project.items),held:false};
      press.timer=setTimeout(()=>{
        if(titlePress!==press||control.isConnected===false)return;
        press.held=true;lastProjectTap=null;control.classList.add('ma-title-dragging');
        try{if(kind==='pointer')root.setPointerCapture?.(press.pointerId);}catch{}
      },420);
    }
    function moveTitlePress(kind,pointerId,x,y,event){
      const press=titlePress;if(!press||press.kind!==kind||press.pointerId!==pointerId)return;
      if(!press.held){if(Math.hypot(x-press.x,y-press.y)>10)clearTitlePress();return;}
      if(event.cancelable===false){finishTitlePress(kind,pointerId,true);return;}
      event.preventDefault();
      const target=doc.elementFromPoint?.(x,y)?.closest?.('[data-ma-action="open-title"]');
      if(target?.dataset.id!==press.id||!root.contains(target))return;
      press.target?.classList.remove('ma-title-drop');press.target=target;press.targetIndex=Number(target.dataset.index);
      if(target!==press.row)target.classList.add('ma-title-drop');
    }
    function finishTitlePress(kind,pointerId,cancelled=false){
      const press=titlePress;if(!press||press.kind!==kind||press.pointerId!==pointerId)return;
      clearTitlePress();
      if(press.held&&!cancelled&&press.index!==press.targetIndex)options.moveTitle?.(press.id,press.index,press.targetIndex,press.expected);
    }
    root.addEventListener('pointerdown',event=>{
      const dataset=event.target.closest?.('[data-ma-action]')?.dataset;
      if(dataset?.maAction!=='toggle-project'||lastProjectTap?.key!==tab+':'+dataset.id)lastProjectTap=null;
      if(!titlePress)suppressTitleClick=false;
      if(event.pointerType!=='touch'&&event.button===0)beginTitlePress(event.target,'pointer',event.pointerId,event.clientX,event.clientY);
    });
    root.addEventListener('pointermove',event=>moveTitlePress('pointer',event.pointerId,event.clientX,event.clientY,event),{passive:false});
    root.addEventListener('pointerup',event=>finishTitlePress('pointer',event.pointerId));
    root.addEventListener('pointercancel',event=>finishTitlePress('pointer',event.pointerId,true));
    root.addEventListener('touchstart',event=>{
      if(event.touches.length!==1){if(titlePress?.kind==='touch')finishTitlePress('touch',titlePress.pointerId,true);return;}
      const point=event.touches[0];beginTitlePress(event.target,'touch',point.identifier,point.clientX,point.clientY);
    },{passive:true});
    root.addEventListener('touchmove',event=>{
      if(titlePress?.kind!=='touch')return;
      if(event.touches.length!==1){finishTitlePress('touch',titlePress.pointerId,true);return;}
      const point=event.touches[0];moveTitlePress('touch',point.identifier,point.clientX,point.clientY,event);
    },{passive:false});
    const finishTouch=(event,cancelled)=>{if(titlePress?.kind==='touch'&&Array.from(event.changedTouches).some(point=>point.identifier===titlePress.pointerId))finishTitlePress('touch',titlePress.pointerId,cancelled);};
    root.addEventListener('touchend',event=>finishTouch(event,false));root.addEventListener('touchcancel',event=>finishTouch(event,true));
    root.addEventListener('contextmenu',event=>{if(options.moveTitle&&event.target.closest?.('[data-ma-action="open-title"]'))event.preventDefault();});
    let categoryDblclickTimer=null;
    root.addEventListener('click',event=>{
      const element=event.target.closest('[data-ma-action]');if(!element||!root.contains(element)){lastProjectTap=null;return;}
      const {maAction:action,id:value,index}=element.dataset;
      if(action!=='toggle-project')lastProjectTap=null;
      if(action==='open-title'&&suppressTitleClick){suppressTitleClick=false;event.preventDefault();return;}
      if(action==='category'&&element.dataset.maEditable){
        if(value===category)return;
        if(event.detail>1){clearTimeout(categoryDblclickTimer);return;}
        clearTimeout(categoryDblclickTimer);categoryDblclickTimer=setTimeout(()=>doAction(action,value,index,event),350);return;
      }
      doAction(action,value,index,event);
    });
    root.addEventListener('dblclick',event=>{
      const control=event.target.closest('[data-ma-action]');
      if(control?.dataset.maAction==='toggle-project'){
        if(lastProjectTap?.paired&&lastProjectTap.key===tab+':'+control.dataset.id&&options.canToggleProject?.()!==false){lastProjectTap=null;options.manageProject?.(control.dataset.id);}
        return;
      }
      const button=event.target.closest('[data-ma-editable]');if(button){clearTimeout(categoryDblclickTimer);editCategory(button.dataset.id);}
      else if(event.target.closest('[data-ma-heading]'))editHeading();
    });
    root.addEventListener('keydown',event=>{
      if(event.key==='F2'&&event.target.matches('[data-ma-action="toggle-project"]')&&options.canToggleProject?.()!==false){event.preventDefault();lastProjectTap=null;options.manageProject?.(event.target.dataset.id);return;}
      if((event.key==='Enter'||event.key===' ')&&event.target.matches('[role=button]')){event.preventDefault();event.target.click();}
    });
    nav.addEventListener('click',event=>{const button=event.target.closest('[data-ma-tab]');if(button)navigate(button.dataset.maTab);});
    dialog.addEventListener('cancel',e=>{if(working)e.preventDefault();});
    root.closest('#viewHome')?.classList.add('ma-enabled');
    render();remember();
    return {render,navigate,editProgress,isFollowing:()=>tab==='queue'&&category===FOLLOW,
      afterNewProject:shelf=>{navigate('log',clean(shelf)?SHELF+clean(shelf):UNSORTED);},
      exportMetadata:()=>fresh()};
  }
  return {mount,defaults,metadata,groups,shelves,eventRows,sectionAt,reorderTitles,tabFrom,makeProgress,readProgress,progressText,progressRows,makeReadingProgress,readReadingProgress,readingProgressText,readingFollowRows,readingRef,updateReadingTracking};
});
