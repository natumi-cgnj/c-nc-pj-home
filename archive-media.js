// Book and Cinema project their existing title lists and event records.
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
  const SHELF='shelf:',ALL='all',FOLLOW='follow',CONTINUE='continue',UNSORTED='unsorted',SERIES='series',NONE='',DEFAULT='default';
  const cinemaDefaultList='其他';
  const cinemaRatings=Object.freeze({love:'Love',like:'Like',fine:'Fine',dull:'Dull',hate:'Hate'});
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
  const listsOnShelf=(lists,shelf)=>lists.filter(list=>list&&clean(list.shelf)===shelf);
  const emptyList=list=>Array.isArray(list.items)&&list.items.length===0;
  const shelfDeletionPlan=lists=>JSON.stringify(lists.map(list=>[list.id,emptyList(list)]));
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
  function reorderTitles(projects,projectId,from,to,expected,moving=[from]){
    if(!Array.isArray(projects))throw Error('列表无法读取，请刷新');
    const next=copy(projects),project=next.find(p=>p?.id===projectId);
    if(!project||!Array.isArray(project.items)||JSON.stringify(project.items)!==expected)throw Error('列表已更新，请重新打开');
    const items=project.items;
    if(!Number.isInteger(from)||!Number.isInteger(to)||!items[from]||!items[to])throw Error('列表已更新，请重新打开');
    const sources=new Set(moving);
    if(!sources.has(from)||[...sources].some(index=>!Number.isInteger(index)||!items[index]))throw Error('列表已更新，请重新打开');
    if(from===to||sources.has(to))return next;
    const toSection=sectionAt(project,to).index;
    const sourceSections=[...sources].map(index=>sectionAt(project,index).index);
    for(const fromSection of sourceSections){
      if(fromSection===toSection)continue;
      if(fromSection>=0)project.sections[fromSection].count=Math.max(0,(parseInt(project.sections[fromSection].count,10)||0)-1);
      if(toSection>=0)project.sections[toSection].count=(parseInt(project.sections[toSection].count,10)||0)+1;
    }
    const insertion=to-[...sources].filter(index=>index<to).length+(from<to?1:0);
    project.items=items.filter((_item,index)=>!sources.has(index));
    project.items.splice(insertion,0,...items.filter((_item,index)=>sources.has(index)));
    project.items.forEach((item,index)=>{if(item&&(!clean(item.name)||/^(?:Title \d+|影片\d+)$/.test(clean(item.name))))item.name='Title '+(index+1);});
    project.count=project.items.length;return next;
  }
  function groups(projects,tab,category=ALL,showEmpty=tab==='queue'||tab==='list'){
    const shelf=String(category??'').startsWith(SHELF)?String(category).slice(SHELF.length):null;
    const matches=p=>category===ALL||(category===UNSORTED&&!clean(p.shelf))||(shelf!==null&&clean(p.shelf)===shelf);
    return ordered(projects).filter(matches).map(project=>{
      const items=arr(project.items);
      const rows=items.flatMap((item,index)=>item&&(tab==='list'||((tab==='log')===!!item.collected))?[{item,index,section:sectionAt(project,index)}]:[]);
      return {project,rows,total:items.length,done:items.filter(item=>item?.collected).length};
    }).filter(group=>group.rows.length||(showEmpty&&group.total===0));
  }
  const equalOrder=(first,second)=>first.length===second.length&&first.every((key,index)=>key===second[index]);
  function reorderLists(projects,category,from,to,expected){
    const order=groups(projects,'list',category).map(group=>group.project.id);
    const members=new Set(order);
    if(!equalOrder(order,expected)||members.size!==order.length||!Number.isInteger(from)||!Number.isInteger(to)||order[from]===undefined||order[to]===undefined){
      throw Error('列表顺序已更新，请重试');
    }
    const next=copy(projects),byId=new Map(next.map(project=>[project?.id,project]));
    order.splice(to,0,order.splice(from,1)[0]);
    let index=0;
    ordered(next).map(project=>members.has(project.id)?byId.get(order[index++]):project)
      .forEach((project,position)=>{project.order=position;});
    return next;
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
  function episodeProgress(item){
    const saved=readProgress(item?.watchProgress)||{episode:0,total:null,paused:false};
    if(saved.total!==null)return saved;
    // Accept explicit episode counts in existing duration metadata. Running
    // times and episode ranges do not provide a season total.
    const totals=clean(item?.duration).normalize('NFKC').split(/[·・|]/).flatMap(part=>{
      const match=part.trim().match(/^(?:(?:全|共|total)\s*)?([1-9]\d{0,3})\s*(?:[集話话]|episodes?)(?:\s*\((?:官方|official)\))?$/i);
      return match?[Number(match[1])]:[];
    });
    return totals.length===1&&totals[0]>=saved.episode?{...saved,total:totals[0]}:saved;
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
    if(kind==='cinema'&&value==='favorites')return 'favorites';
    if(kind==='cinema'&&value==='list')return 'queue';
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
    const doc=root.ownerDocument,win=doc.defaultView,home=root.closest('#viewHome');
    const params=new URLSearchParams(win.location.search);
    let tab=tabFrom(params.get('tab'),kind),category=params.get('category')||NONE;
    const isListCategory=value=>value===UNSORTED||value===ALL||String(value??'').startsWith(SHELF);
    // Older shelf links still open their category. Follow bookmarks use Favorites.
    if(cinema&&tab==='queue'&&category===FOLLOW)tab='favorites';
    if(tab==='queue'&&params.get('tab')!=='list'&&isListCategory(category))tab='log';
    const cinemaList=()=>cinema&&tab==='queue';
    const viewingTimeline=()=>cinema&&tab==='log'&&category===ALL;
    const fullList=()=>tab==='log'||cinemaList();
    const tracking=()=>!cinema&&tab==='queue';
    const projection=()=>!cinema&&fullList()?'list':tab;
    const editableCategories=()=>tab==='event'||tab==='log';
    const progressField=cinema?'watchProgress':'readingProgress';
    const expanded=new Set(arr(options.folds?.expanded)),memory=new Set(arr(options.folds?.memory));
    let meta=read(storage,key);
    let lastProjectTap=null,lastCategoryTap=null,categoryPress=null,rowPress=null,pendingTitleTap=null;
    let categoryArranging=false,projectArranging=false,suppressCategoryClick=false,suppressRowClick=false;
    const selectedByTab={};
    let lastEventView=cinemaList()?'queue':'event';
    const filterKey=()=>tab+':'+category;
    const labels=cinema?{event:'EVENT',log:'WATCHED',favorites:'FAVORITES'}:{event:'EVENT',queue:'READ',log:'LIST'};
    const titles=cinema?{event:'Attended Events',queue:'List',log:'Watched',favorites:'Favorites'}:{event:'Attended Events',queue:'Read',log:'Lists'};
    const dialog=doc.createElement('dialog');dialog.id='mediaArchiveDialog';dialog.className='ma-dialog';dialog.setAttribute?.('data-app-back-layer','');doc.body.append(dialog);
    let working=false;
    const getProjects=()=>arr(options.getProjects());
    const fresh=()=>read(storage,key);
    const saveMeta=value=>{storage.setItem(key,JSON.stringify(value));meta=value;};
    function freshProjects(){
      const raw=storage.getItem(kind+'_db');
      if(raw===null)return getProjects().slice();
      const lists=JSON.parse(raw);
      if(!Array.isArray(lists))throw Error('列表无法读取，请刷新');
      return lists;
    }
    function categories(data=meta,lists=getProjects()){
      if(cinemaList())return [];
      if(tab==='event')return data.eventCategories.map(c=>({id:c.id,label:c.label,editable:true}));
      if(tracking())return [{id:FOLLOW,label:'FOLLOW'},{id:CONTINUE,label:'CONTINUE'}];
      if(tab==='favorites')return [{id:SERIES,label:'SERIES'},{id:FOLLOW,label:'FOLLOW'}];
      return [...(cinema&&tab==='log'?[{id:ALL,label:'ALL',pinned:true}]:[]),
        ...shelves(lists,data.shelves).map(name=>({id:SHELF+name,label:name,editable:true})),
        ...(lists.some(p=>p&&!clean(p.shelf))?[{id:UNSORTED,label:'UNSORTED'}]:[])];
    }
    function ensureCategory(){
      if(cinemaList()){category=ALL;return;}
      const valid=categories();
      if(!valid.some(c=>c.id===category)){
        if(tab==='event')category=valid[0]?.id||DEFAULT;
        else if(tab==='favorites')category=SERIES;
        else{
          const regular=valid.filter(c=>c.id!==FOLLOW&&c.id!==CONTINUE&&!c.pinned);
          category=regular.find(c=>groups(getProjects(),projection(),c.id).length)?.id||regular[0]?.id||(tracking()&&!cinema?CONTINUE:valid[0]?.id)||NONE;
        }
      }
      selectedByTab[tab]=category;
    }
    function remember(){
      const url=new URL(win.location.href);
      url.searchParams.set('tab',tab==='queue'?(cinema?'list':'stock'):tab);
      if(cinemaList()||!category||(tab==='event'&&category===meta.eventCategories[0]?.id))url.searchParams.delete('category');
      else url.searchParams.set('category',category);
      win.history.replaceState(win.history.state,'',url.href);
    }
    function navigate(next,selected){
      if(cinema&&next==='queue'&&selected===FOLLOW)next='favorites';
      if(!Object.hasOwn(labels,next)&&!(cinema&&next==='queue'))return;
      if(!cinema&&next==='queue'&&isListCategory(selected))next='log';
      finishCategoryPress(true);
      clearRowPress();
      clearTitleTap();
      setCategoryArranging(false);
      setProjectArranging(false);
      if(tab!==next){tab=next;category=selected??selectedByTab[next]??(next==='event'?(meta.eventCategories[0]?.id||DEFAULT):NONE);}
      else if(selected!==undefined)category=selected;
      if(cinema&&(tab==='event'||cinemaList()))lastEventView=tab;
      render();remember();win.scrollTo(0,0);
    }
    function categoryMarkup(c,canDelete){
      const selected=category===c.id;
      const button='<button type="button" class="'+(selected?'active ':'')+'ma-category'+(c.pinned?' ma-pinned-category':'')+'" data-ma-action="category" data-id="'+esc(c.id)+'" '+
        (c.editable?(cinema?'data-ma-editable="true" aria-keyshortcuts="F2" ':'data-ma-editable="true" title="Double-click to edit" aria-keyshortcuts="F2" '):c.pinned?'':'data-ma-fixed ')+
        'aria-pressed="'+selected+'">'+esc(c.label)+'</button>';
      if(!c.editable)return button;
      const remove=canDelete?'<button type="button" class="ma-category-delete" data-ma-action="delete-category" data-id="'+esc(c.id)+
        '" aria-label="Delete '+esc(c.label)+'">×</button>':'';
      return '<span class="ma-category-wrap" data-ma-category="'+esc(c.id)+'">'+button+remove+'</span>';
    }
    function toolbar(title,count,action,label){
      const addViewing=cinema&&fullList()&&options.saveViewing?
        '<button type="button" class="ma-action" data-ma-action="'+(cinemaList()?'add-pending':'log-viewing')+'">+ Title</button>':'';
      return '<div class="ma-toolbar"><div class="ma-heading"><h2 tabindex="0" '+(cinema?'':'title="Double-click to edit" ')+'data-ma-heading>'+esc(title)+'</h2><span class="ma-count'+(fullList()?' ma-list-count':'')+'">'+esc(count)+'</span></div>'+
        (addViewing?'<div class="ma-toolbar-actions">':'')+addViewing+
        (action?'<button type="button" class="ma-action" data-ma-action="'+action+'">'+esc(label)+'</button>':'')+(addViewing?'</div>':'')+'</div>';
    }
    function empty(text){return '<div class="ma-empty">'+esc(text)+'</div>';}
    const eventFoldKey=(eventId,section)=>'event-'+section+':'+eventId;
    function eventSection(event,section,title,action,label,body){
      const open=section==='memory'?memory.has(event.id):expanded.has(eventFoldKey(event.id,section));
      const panel='ma-event-'+section+'-'+encodeURIComponent(event.id),eid=esc(event.id);
      return '<section class="ma-fold ma-event-section"><div class="ma-event-section-head"><h3>'+
        '<button type="button" class="ma-fold-title" data-ma-action="toggle-event-section" data-id="'+eid+'" data-index="'+section+
        '" aria-expanded="'+open+'" aria-controls="'+panel+'">'+title+'</button></h3>'+
        '<button type="button" class="ma-action ma-event-section-action" data-ma-action="'+action+'" data-id="'+eid+
        '" aria-label="'+label+'">'+(section==='memory'?'Edit':'+')+'</button></div>'+
        '<div class="ma-event-section-body" id="'+panel+'"'+(open?'':' hidden')+'>'+(open?body():'')+'</div></section>';
    }
    function eventViewings(event){
      const linked=getProjects().flatMap(project=>arr(project?.items).flatMap((item,index)=>
        item?.collected&&arr(item.viewingEvents).includes(event.id)?titleRow(project,{item,index}):[]));
      return linked.join('')||empty('No viewings yet');
    }
    function eventPurchases(event){
      return arr(event.purchases).filter(item=>item?.id).map(item=>{
        const price=clean(item.price);
        const yen=price.normalize('NFKC').match(/^(?:¥\s*)?(\d+|\d{1,3}(?:,\d{3})+)(?:\s*円)?$/);
        const numeric=yen?Number(yen[1].replace(/,/g,'')):NaN;
        const amount=Number.isSafeInteger(numeric)?'¥'+numeric.toLocaleString('ja-JP'):price;
        return '<button type="button" class="ma-title-row ma-purchase-row" data-ma-action="edit-purchase" data-id="'+esc(event.id)+'" data-index="'+esc(item.id)+'">'+
          imageMarkup(item.image,clean(item.name).slice(0,1),'ma-purchase-cover')+
          '<span class="ma-title-copy"><strong>'+esc(item.name)+'</strong>'+(item.note?'<small class="ma-item-note">'+esc(item.note)+'</small>':'')+'</span>'+
          (amount?'<span class="ma-purchase-price">'+esc(amount)+'</span>':'')+'</button>';
      }).join('')||empty('No purchases yet');
    }
    function eventSections(event){
      if(cinema)return eventSection(event,'watched','WATCHED','event-viewing','Add watched title',()=>eventViewings(event))+
        eventSection(event,'shopping','SHOPPING','add-purchase','Add purchase',()=>eventPurchases(event))+
        eventSection(event,'memory','RECORD &amp; MEMORY','edit-memory','Edit record and memory',()=>
          '<div class="ma-notes">'+esc(event.notes||'—')+'</div>');
      const eid=esc(event.id),memo=memory.has(event.id);
      return '<div class="ma-fold"><button class="ma-fold-title" type="button" data-ma-action="toggle-memory" data-id="'+eid+'" aria-expanded="'+memo+'">RECORD &amp; MEMORY</button>'+
        (memo?'<div class="ma-memory"><div class="ma-notes">'+esc(event.notes||'—')+'</div><button class="ma-action" type="button" data-ma-action="edit-memory" data-id="'+eid+'">Edit</button></div>':'')+'</div>';
    }
    function eventCard(event){
      const eid=esc(event.id),open=expanded.has('event:'+event.id);
      return '<article class="ma-entry"><button type="button" class="ma-row ma-event" data-ma-action="toggle-event" data-id="'+eid+'" aria-expanded="'+open+'">'+
        imageMarkup(event.poster,'POSTER','ma-event-cover')+'<span class="ma-copy"><small>'+esc(clean(event.date).replace(/-/g,'.'))+'</small><strong>'+esc(event.name)+'</strong>'+
        (event.place?'<span>'+esc(event.place)+'</span>':'')+(event.ticket?'<small>チケット　'+esc(event.ticket)+'</small>':'')+'</span></button>'+
        (open?'<div class="ma-expanded"><div class="ma-tools"><button class="ma-action" type="button" data-ma-action="edit-event" data-id="'+eid+'">Edit Event</button></div>'+
          eventSections(event)+'</div>':'')+'</article>';
    }
    function episodeControl(item,rowAttrs,name){
      const {episode,total,paused}=episodeProgress(item);
      const angle=total?Math.min(345,360*episode/total):episode?90:0;
      const progress=total?episode+' of '+total+' episodes watched':episode+' episodes watched';
      return '<button type="button" class="ma-episode-space ma-episode-button'+(paused?' is-paused':'')+'" data-ma-action="add-episode"'+rowAttrs+
        ' aria-label="'+esc('Add episode — '+name+' · '+progress+(paused?' · On hold':''))+'">'+
        '<span class="ma-episode-ring" style="--ma-episode-angle:'+angle+'deg" aria-hidden="true">'+
        (episode&&total===null?'<span class="ma-episode-number">'+episode+'</span>':'')+'</span></button>';
    }
    function ratingControls(item,rowAttrs,name){
      const collapsed=Object.hasOwn(cinemaRatings,item.rating)?' data-rating-collapsed':'';
      return '<div class="ma-rating-options"'+collapsed+' role="group" aria-label="'+esc('Rating — '+name)+'">'+Object.entries(cinemaRatings).map(([rating,label])=>{
        const selected=item.rating===rating;
        return '<button type="button" class="rating-btn r-'+rating+(selected?' active':'')+'" data-ma-action="rate-title"'+rowAttrs+
          ' data-rating="'+rating+'" aria-pressed="'+selected+'"'+(selected?' aria-expanded="false"':'')+'>'+label+'</button>';
      }).join('')+'</div>';
    }
    function titleRow(project,row,series){
      const timeline=viewingTimeline(),grouped=series?.seasons.length>1;
      let displayed=row;
      if(grouped){
        const seasons=series.seasons.filter(season=>season.project===project);
        displayed=cinemaList()?seasons.find(season=>!season.item.collected)||row:seasons.reduce((recent,season)=>
          season.item.collected&&clean(season.item.collectedDate)>=clean(recent.item.collectedDate)?season:recent,row);
      }
      const item=displayed.item,itemName=options.getTitle?.(project,item,displayed.index)||item.name||'—';
      const seriesDisplay=grouped||series?.details;
      const title=seriesDisplay?win.CinemaSeries.displayName(series):itemName;
      const season=grouped?series.seasons.find(season=>season.item===item):null;
      const assignment=timeline?win.CinemaSeries?.readAssignment(item.series):null;
      const info=grouped?[season?.number?'Season '+season.number:itemName]:
        cinema?[...(timeline?[]:[item.releaseDate]),
          assignment&&!win.CinemaSeries.splitTitle(itemName)?'Season '+assignment.number:'',item.studio,item.duration]:[item.author,item.publisher,item.format];
      const inSummary=tracking()&&(category===CONTINUE||category===FOLLOW);
      const detail=(tab==='log'&&item.collected&&!timeline?[item.collectedDate,...info]:
        inSummary?[project.name!==title?project.name:'',...info]:info).map(clean).filter(Boolean).join(' · ');
      const rating=!cinema&&tab==='log'&&item.collected&&item.rating?'<span class="ma-rating" data-rating="'+esc(item.rating)+'">'+esc(item.rating)+'</span>':'';
      const stateLabel=item.collected?'Read':'Unread';
      const watchState=!cinema&&fullList()?'<span class="ma-watch-state'+(item.collected?' is-watched':'')+'" role="img" title="'+stateLabel+'" aria-label="'+stateLabel+'">'+(item.collected?'✓':'')+'</span>':'';
      const projectAttr=' data-id="'+esc(project.id)+'"';
      const main='<button class="ma-title-row" type="button" data-ma-action="open-title"'+projectAttr+' data-index="'+row.index+'"'+
        (displayed.index!==row.index?' data-open-index="'+displayed.index+'"':'')+'>'+
        imageMarkup((seriesDisplay?win.CinemaSeries.cover(series):item.img)||item.checkinImg,'','ma-title-cover')+'<span class="ma-title-copy"><strong>'+esc(title)+'</strong>'+
        (detail?'<small>'+esc(detail)+'</small>':'')+(!grouped&&item.note?'<small class="ma-item-note">'+esc(item.note)+'</small>':'')+'</span>'+rating+watchState+'</button>';
      if(cinema){
        const attrs=projectAttr+' data-index="'+displayed.index+'"';
        const control=cinemaList()?episodeControl(item,attrs,itemName):tab==='log'?ratingControls(item,attrs,itemName):'';
        return control?'<div class="ma-title-line">'+main+control+'</div>':main;
      }
      if(item.collected||!(tracking()||fullList())||!options.saveProgress)return main;
      const progress=readReadingProgress(item[progressField]);
      if(tracking()&&category===FOLLOW&&!progress)return main;
      const marker='<button class="ma-progress-action'+(progress?' tracked':'')+(progress?.paused?' paused':'')+'" type="button" data-ma-action="edit-progress"'+projectAttr+' data-index="'+row.index+'" aria-label="'+esc((progress?'Edit progress — ':'Set reading progress — ')+title)+'">'+
        '<span>'+esc(progress?readingProgressText(progress):'P. +')+'</span>'+(progress?.paused?'<small>ON HOLD</small>':'')+'</button>';
      return '<div class="ma-title-line">'+main+marker+'</div>';
    }
    function collectionCard(group,seriesByItem){
      const {project,rows,total,done}=group,pid=esc(project.id),open=expanded.has(tab+':'+project.id),count=tab==='log'?done:total-done;
      const countMarkup=cinemaList()?'<span class="ma-total ma-list-progress ma-collection-completion"><span>'+done+' / '+total+'</span>'+
        '<progress value="'+done+'" max="'+Math.max(1,total)+'" aria-label="Watched titles"></progress></span>':
        fullList()&&!cinema?'<span class="ma-total ma-list-progress"><span>'+done+' / '+total+'</span><small>'+Math.max(0,total-done)+' LEFT</small></span>':'<span class="ma-total">'+esc(count)+'</span>';
      let contents='',previous=-2;
      if(open){
        const shown=new Set();
        for(const row of rows){
          const series=seriesByItem?.get(row.item),multiple=series?.seasons.length>1;
          if(multiple&&shown.has(series))continue;
          if(row.section.index!==previous){previous=row.section.index;if(row.section.name&&row.section.name.toLocaleLowerCase()!=='all')contents+='<div class="ma-section-label">'+esc(row.section.name)+'</div>';}
          contents+=titleRow(project,row,series);
          if(multiple)shown.add(series);
        }
      }
      return '<article class="ma-entry ma-collection">'+
        '<div class="project-row ma-row ma-collection-row" role="button" tabindex="0" data-ma-action="toggle-project" data-id="'+pid+'" '+(cinema?'':'title="Double-click to edit" ')+'aria-keyshortcuts="F2" aria-expanded="'+open+'">'+
        imageMarkup(project.icon,clean(project.name).slice(0,1),'ma-collection-cover')+'<span class="ma-copy"><strong>'+esc(project.name||'—')+'</strong>'+
        (project.shelf?'<span>'+esc(project.shelf)+'</span>':'')+(project.note?'<small class="ma-item-note">'+esc(project.note)+'</small>':'')+'</span>'+countMarkup+
        (cinema?'':'<button class="project-delete-x" type="button" data-ma-action="delete-project" data-id="'+pid+'" aria-label="Delete">×</button>')+'</div>'+
        (open?'<div class="ma-expanded ma-collection-expanded"><div class="ma-child-list">'+
          (tab==='queue'||fullList()?'<div class="ma-tools ma-column-actions"><button type="button" class="ma-action ma-plus" aria-label="Add title" data-ma-action="add-title" data-id="'+pid+'">+</button></div>':'')+
          (contents||empty('—'))+'</div></div>':'')+'</article>';
    }
    function favoriteRows(){
      const model=win.CinemaSeries;if(!model)return '';
      const lists=getProjects(),index=model.index(lists,options.getTitle,meta.seriesDetails);
      const following=new Map((win.CinemaFollow?.list(lists)||[]).map(row=>[index.get(row.item),row.item]));
      return [...new Set(index.values())].map(group=>{
        const favorite=model.favoriteFor(meta.favorites,group),follow=following.get(group);
        if(!favorite&&!follow)return '';
        const row=group.seasons.find(season=>season.item===follow)||group.seasons.find(season=>season.item.collected)||group.seasons[0];
        const name=model.displayName(group)||'—';
        const interests=[...(follow?['Follow']:[]),...(favorite?.reasons||[]).map(reason=>model.favoriteLabels[reason])];
        return '<article class="ma-entry"><button type="button" class="ma-row ma-favorite" data-ma-action="open-title" data-id="'+esc(row.project.id)+'" data-index="'+row.index+'">'+
          imageMarkup(model.cover(group),name.slice(0,1),'ma-favorite-cover')+'<span class="ma-copy"><strong>'+esc(name)+'</strong>'+
          (interests.length?'<small class="ma-favorite-interests">'+esc(interests.join(' · '))+'</small>':'')+
          (favorite?.note?'<span class="ma-item-note">'+esc(favorite.note)+'</span>':'')+'</span></button></article>';
      }).join('');
    }
    function listTab(active){
      return '<button type="button" class="ma-category ma-pinned-category'+(active?' active':'')+'" data-ma-action="watch-list" aria-pressed="'+active+'">LIST</button>';
    }
    function timelineContent(title){
      const dates=new Map(),validDate=win.CinemaFollow?.validDate;
      const rows=groups(getProjects(),'log').flatMap(({project,rows})=>rows.map(row=>{
        const recorded=clean(row.item.collectedDate);
        const date=validDate?.('day',recorded)||validDate?.('month',recorded)?recorded:'';
        return {...row,project,date};
      })).sort((a,b)=>b.date.localeCompare(a.date));
      for(const row of rows){
        if(!dates.has(row.date))dates.set(row.date,[]);
        dates.get(row.date).push(row);
      }
      const days=[...dates].map(([date,entries])=>{
        const dateLabel=date?'<time datetime="'+date+'">'+(date.length===7?'≈ ':'')+date.replace(/-/g,'.')+'</time>':'Undated';
        return '<section class="ma-timeline-day"><h3 class="ma-timeline-date">'+dateLabel+'</h3>'+
          '<div class="ma-timeline-titles">'+entries.map(row=>titleRow(row.project,row)).join('')+'</div></section>';
      }).join('');
      return toolbar(title,rows.length+' 部')+'<div class="ma-list ma-timeline">'+(days||empty('暂无记录'))+'</div>';
    }
    function render(){
      const scrollLeft=root.querySelector('.ma-categories')?.scrollLeft||0;
      clearTitleTap();
      finishCategoryPress(true);
      clearRowPress();
      meta=fresh();ensureCategory();
      const activeTab=cinemaList()?'event':tab;
      nav.innerHTML=Object.entries(labels).map(([value,label])=>'<button type="button" data-ma-tab="'+value+'" '+(activeTab===value?'class="active" aria-current="page"':'aria-current="false"')+'>'+label+'</button>').join('');
      const cats=categories();
      const deletableGroup=cats.filter(c=>c.editable||c.id===UNSORTED);
      const tabs=cinemaList()?listTab(true)+meta.eventCategories.map(c=>
        '<button type="button" class="ma-category" data-ma-action="event-category" data-id="'+esc(c.id)+'" aria-pressed="false">'+esc(c.label)+'</button>').join(''):
        (cinema&&tab==='event'?listTab(false):'')+cats.map(c=>categoryMarkup(c,deletableGroup.length>1||
        (cinema&&fullList()&&listsOnShelf(getProjects(),c.label).every(emptyList)))).join('');
      const eventLabel=cats.find(c=>c.id===category)?.label;
      const eventHeading=category===DEFAULT&&eventLabel==='LOG'?titles.event:eventLabel||titles.event;
      const title=meta.headings[filterKey()]||(fullList()&&tab==='log'?meta.headings['queue:'+category]:null)||
        (category.startsWith(SHELF)?category.slice(SHELF.length):category===UNSORTED?'Unsorted':tab==='event'?eventHeading:titles[tab]);
      let inner;
      if(tab==='event'){
        const rows=eventRows(meta,category);
        inner=toolbar(title,rows.length+' 场','new-event','+ Event')+'<div class="ma-list">'+(rows.map(eventCard).join('')||empty('暂无活动'))+'</div>';
      }else if(viewingTimeline()){
        inner=timelineContent(title);
      }else if(tab==='favorites'){
        inner=category===FOLLOW?
          toolbar(meta.headings[filterKey()]||'Follow','',null,'')+'<div class="ma-list ma-follow" id="archiveFollowList"></div>':
          toolbar(title,'',null,'')+'<div class="ma-list">'+(favoriteRows()||empty('No favorites yet'))+'</div>';
      }else if(tracking()&&category===FOLLOW){
        const rows=readingFollowRows(getProjects());
        inner=toolbar(meta.headings[filterKey()]||'Follow',rows.length+' 本',null,'')+'<div class="ma-list ma-continue">'+
          (rows.map(row=>titleRow(row.project,row)).join('')||empty('暂无追踪书籍'))+'</div>';
      }else if(tracking()&&category===CONTINUE){
        const rows=progressRows(getProjects(),kind);
        inner=toolbar(meta.headings[filterKey()]||'Continue',rows.length+' 本',null,'')+'<div class="ma-list ma-continue">'+
          (rows.map(row=>titleRow(row.project,row)).join('')||empty('暂无阅读进度'))+'</div>';
      }else{
        const lists=getProjects(),rows=groups(lists,projection(),category,fullList()&&!cinemaList()),count=rows.reduce((n,g)=>n+g.rows.length,0);
        const seriesByItem=cinema?win.CinemaSeries?.index(lists,options.getTitle,meta.seriesDetails):null;
        const done=rows.reduce((n,g)=>n+g.done,0),total=rows.reduce((n,g)=>n+g.total,0);
        const summary=cinema?count+' 部':fullList()?done+' / '+total+' 本 · '+Math.max(0,total-done)+' LEFT':count+' 本';
        inner=toolbar(title,summary,'new-project','+ List')+'<div class="ma-list">'+
          (rows.map(group=>collectionCard(group,seriesByItem)).join('')||
          empty(cinemaList()?'暂无待看片目':fullList()?(cinema?'暂无片单':'暂无书单'):tab==='log'?'暂无记录':'暂无待读'))+'</div>';
      }
      const categoryNav='<div class="ma-subnav"><div class="ma-categories'+(categoryArranging?' arranging':'')+'" role="group">'+tabs+'</div>'+
        (editableCategories()?'<button type="button" class="ma-action" data-ma-action="new-category">+ Category</button>':'')+'</div>';
      root.innerHTML=categoryNav+'<div class="ma-shell">'+inner+'</div>';
      const strip=root.querySelector('.ma-categories');
      if(strip)strip.scrollLeft=scrollLeft;
      if(tab==='favorites'&&category===FOLLOW)options.renderFollow?.();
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
    function imageField(label,initial,clearLabel='Clear',fallback=''){
      let image=initial,pending=false,generation=0;
      const markup='<label>'+esc(label)+'</label><div class="ma-image-field"><img class="ma-preview" alt="" '+
        (image||fallback?'src="'+esc(image||fallback)+'"':'hidden')+'><button type="button" class="ma-action ma-image-choose">Select image</button>'+
        '<button type="button" class="ma-action ma-image-clear" '+(image?'':'hidden')+'>'+esc(clearLabel)+'</button><input type="file" accept="image/*" class="ma-image-input" hidden></div>';
      function bind(f){
        const file=f.querySelector('.ma-image-input'),picture=f.querySelector('.ma-preview'),clear=f.querySelector('.ma-image-clear');
        function refresh(){
          const src=image||fallback;
          picture.hidden=!src;clear.hidden=!image;
          if(src)picture.src=src;else picture.removeAttribute('src');
        }
        f.querySelector('.ma-image-choose').onclick=()=>file.click();
        clear.onclick=()=>{generation++;pending=false;image='';file.value='';refresh();};
        file.onchange=async()=>{
          const selected=file.files?.[0];if(!selected)return;
          const attempt=++generation;pending=true;
          try{
            const data=await options.readImage(selected);
            if(attempt===generation){image=data;refresh();}
          }catch{if(attempt===generation)f.querySelector('.ma-error').textContent='图片读取失败';}
          finally{if(attempt===generation)pending=false;}
        };
      }
      return {markup,bind,value:()=>{if(pending)throw Error('图片仍在读取，请稍等');return image;}};
    }
    function editSeries(projectId,index){
      const model=win.CinemaSeries,link=win.CinemaFollow;if(!cinema||!model||!link||working)return;
      const lists=getProjects(),project=lists.find(p=>p?.id===projectId),ref=link.sourceRef(project,index);
      const series=model.index(lists,options.getTitle,fresh().seriesDetails).get(project?.items?.[index]);
      if(!ref||!model.canEdit(series))return;
      const original=series.details??null,shownName=model.displayName(series),shownCover=original?.cover||'';
      const picker=imageField('Cover',shownCover,'Use Season Cover',model.seasonCover(series));
      form('Edit Series',input('seriesName','Name',shownName,'text','required')+picker.markup,async f=>{
        const name=clean(f.elements.seriesName.value),image=picker.value();
        if(!name)throw Error('Enter a series name.');
        if(name===shownName&&image===shownCover)return;
        const cover=image!==shownCover&&image.startsWith('data:')&&options.uploadSeriesImage?
          await options.uploadSeriesImage(image,id()):image;
        const next=fresh(),latest=freshProjects(),found=link.locate(latest,ref);
        const group=found&&model.index(latest,options.getTitle,next.seriesDetails).get(found.item);
        if(!model.canEdit(group)||JSON.stringify(group.details??null)!==JSON.stringify(original)){
          throw Error('Series changed. Reopen it to edit.');
        }
        const nameOverride=name===shownName?original?.name||'':name===model.defaultName(group)?'':name;
        next.seriesDetails=model.updateDetails(next.seriesDetails,group,{name:nameOverride,cover});
        saveMeta(next);options.seriesSaved?.();
      });
      picker.bind(dialog.querySelector('form'));
    }
    function editFavorite(projectId,index){
      const model=win.CinemaSeries,link=win.CinemaFollow;if(!cinema||!model||!link||working)return;
      const lists=getProjects(),project=lists.find(list=>list.id===projectId),ref=link.sourceRef(project,index);
      const group=ref&&model.index(lists,options.getTitle,fresh().seriesDetails).get(project.items[index]);
      if(!group)return;
      const original=model.favoriteFor(fresh().favorites,group),reasons=new Set(original?.reasons||[]);
      const name=model.displayName(group);
      function save(favorite){
        const next=fresh(),latest=freshProjects(),found=link.locate(latest,ref);
        const live=found&&model.index(latest,options.getTitle,next.seriesDetails).get(found.item);
        if(!live||JSON.stringify(model.favoriteFor(next.favorites,live))!==JSON.stringify(original)){
          throw Error('Favorite changed. Reopen it to edit.');
        }
        next.favorites=model.updateFavorite(next.favorites,live,favorite);
        saveMeta(next);options.seriesSaved?.();
      }
      const tags=Object.entries(model.favoriteLabels).map(([reason,label])=>
        '<button type="button" class="techo-tag" data-reason="'+reason+'" aria-pressed="'+reasons.has(reason)+'">'+label+'</button>').join('');
      form(original?'Edit Favorite':'Add Favorite','<p class="ma-progress-title">'+esc(name)+'</p>'+
        '<div class="techo-tags" role="group" aria-label="Interests">'+tags+'</div>'+
        '<label>Notes<textarea name="note" rows="3" maxlength="500">'+esc(original?.note||'')+'</textarea></label>',
        f=>save({reasons:[...reasons],note:f.elements.note.value}),original?()=>save(null):null);
      dialog.querySelector('form').querySelectorAll('[data-reason]').forEach(button=>{button.onclick=()=>{
        const reason=button.dataset.reason,selected=!reasons.has(reason);
        if(selected)reasons.add(reason);else reasons.delete(reason);
        button.setAttribute('aria-pressed',String(selected));
      };});
      if(original)dialog.querySelector('.ma-delete').textContent='Remove Favorite';
    }
    function saveShelfChange(next,lists,from,to,remove=new Set()){
      const changed=lists.filter(project=>!remove.has(project)).map(project=>project&&clean(project.shelf)===from?{...project,shelf:to}:project);
      if(changed.length===lists.length&&changed.every((project,index)=>project===lists[index])){
        saveMeta(next);
        return;
      }
      options.saveProjects(changed);
      try{
        saveMeta(next);
      }catch(error){
        options.saveProjects(lists);
        throw error;
      }
    }
    function editCategory(categoryId){
      const eventPage=tab==='event';
      const current=categories().find(c=>c.id===categoryId&&c.editable);
      if(!editableCategories()||(categoryId&&!current))return;
      setCategoryArranging(false);
      const old=current?.label||'';
      form(current?'Edit Category':'New Category',input('name','Name',old,'text','maxlength="60" required'),f=>{
        const name=clean(f.elements.name.value);if(!name)throw Error('请输入名称');
        const next=fresh();
        if(eventPage){
          if(next.eventCategories.some(c=>c.label===name&&c.id!==categoryId))throw Error('分类名称已存在');
          const saved=current?next.eventCategories.find(c=>c.id===categoryId):{id:id(),label:name};
          if(!saved||(current&&saved.label!==old))throw Error('分类已更新');
          saved.label=name;
          if(!current)next.eventCategories.push(saved);
          saveMeta(next);
          category=saved.id;
          return;
        }
        const lists=freshProjects(),existing=shelves(lists,next.shelves);
        if(current&&!existing.includes(old))throw Error('分类已更新');
        if(existing.includes(name)&&name!==old)throw Error('分类名称已存在');
        next.shelves=current?existing.map(value=>value===old?name:value):[...existing,name];
        if(current&&old!==name){
          for(const part of ['queue','log']){
            const oldKey=part+':'+SHELF+old;
            if(!Object.hasOwn(next.headings,oldKey))continue;
            next.headings[part+':'+SHELF+name]=next.headings[oldKey];
            delete next.headings[oldKey];
          }
          saveShelfChange(next,lists,old,name);
        }else saveMeta(next);
        category=SHELF+name;
      });
    }
    function deleteCategory(categoryId){
      if(!categoryArranging||!editableCategories()||working||dialog.open)return;
      try{
        const cinemaLists=cinema&&fullList();
        const before=fullList()?freshProjects():getProjects();
        const original=categories(fresh(),before);
        const current=original.find(c=>c.id===categoryId&&c.editable);
        const target=original.find(c=>c.id!==categoryId&&(c.editable||c.id===UNSORTED));
        if(!current)return;
        const owned=cinemaLists?listsOnShelf(before,current.label):[];
        const emptyCount=owned.filter(emptyList).length;
        const keepCount=owned.length-emptyCount;
        if(!target&&(!cinemaLists||keepCount))return;
        let prompt='删除「'+current.label+'」？';
        if(cinemaLists){
          const changes=[];
          if(emptyCount)changes.push(emptyCount+' 个空片单会一起删除');
          if(keepCount)changes.push(keepCount+' 个有片目的片单会移到「'+target.label+'」');
          if(changes.length)prompt+=changes.join('，')+'。';
        }else{
          prompt+='其中的'+(tab==='event'?'活动':'书单')+'会移到「'+target.label+'」。';
        }
        if(!win.confirm?.(prompt))return;
        const next=fresh(),lists=fullList()?freshProjects():getProjects();
        const latest=categories(next,lists);
        if(!equalOrder(latest.map(c=>c.id),original.map(c=>c.id)))throw Error('分类已更新，请重试');
        if(tab==='event'){
          const ids=new Set(next.eventCategories.map(c=>c.id));
          const wasFirst=next.eventCategories[0].id===categoryId;
          next.eventCategories=next.eventCategories.filter(c=>c.id!==categoryId);
          for(const event of next.events){
            if(event&&(event.categoryId===categoryId||(wasFirst&&!ids.has(event.categoryId))))event.categoryId=target.id;
          }
          delete next.headings['event:'+categoryId];
          saveMeta(next);
        }else{
          const ownedNow=cinemaLists?listsOnShelf(lists,current.label):[];
          if(shelfDeletionPlan(owned)!==shelfDeletionPlan(ownedNow))throw Error('片单已更新，请重试');
          const remove=new Set(ownedNow.filter(emptyList));
          next.shelves=shelves(lists,next.shelves).filter(name=>name!==current.label);
          delete next.headings['queue:'+categoryId];
          delete next.headings['log:'+categoryId];
          saveShelfChange(next,lists,current.label,target?.id===UNSORTED?'':target?.label||'',remove);
          for(const list of remove){expanded.delete('log:'+list.id);expanded.delete('queue:'+list.id);}
        }
        if(category===categoryId)category=target?.id||NONE;
        setCategoryArranging(false);
        render();remember();
      }catch(error){
        options.toast?.(error.message||'分类删除失败，请重试');
        render();remember();
      }
    }
    function editHeading(){
      const keyForHeading=filterKey(),value=root.querySelector('[data-ma-heading]')?.textContent||'';
      form('Edit Title',input('name','Name',value,'text','maxlength="100" required'),f=>{const name=clean(f.elements.name.value);if(!name)throw Error('请输入名称');const next=fresh();next.headings[keyForHeading]=name;saveMeta(next);});
    }
    function editEvent(eventId){
      const current=meta.events.find(e=>e.id===eventId),stable=eventId||id();
      const picker=imageField('海报',current?.poster||'');
      const categoryId=current?.categoryId||category;
      const tags=meta.eventCategories.map(c=>'<button class="ma-tag '+(c.id===categoryId?'active':'')+'" type="button" data-value="'+esc(c.id)+'" aria-pressed="'+(c.id===categoryId)+'">'+esc(c.label)+'</button>').join('');
      form(current?'Edit Event':'New Event',input('name','活动名称',current?.name||'','text','required maxlength="200"')+
        '<div class="ma-form-grid">'+input('date','参加日期',current?.date||today(),'date','required')+input('place','地点',current?.place||'')+'</div>'+
        input('ticket','チケット',current?.ticket||'')+picker.markup+
        '<label>归属分类</label><input type="hidden" name="eventCategory" value="'+esc(categoryId)+'"><div class="ma-tags">'+tags+'</div>',async f=>{
        const poster=picker.value();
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
      },current?()=>{
        const next=fresh();
        next.events=next.events.filter(e=>e.id!==stable);
        saveMeta(next);
        expanded.delete('event:'+stable);
        expanded.delete(eventFoldKey(stable,'watched'));
        expanded.delete(eventFoldKey(stable,'shopping'));
        memory.delete(stable);
      }:null);
      const f=dialog.querySelector('form');
      if(!f)return;
      picker.bind(f);
      f.querySelectorAll('.ma-tag').forEach(button=>{button.onclick=()=>{f.elements.eventCategory.value=button.dataset.value;f.querySelectorAll('.ma-tag').forEach(tag=>{tag.classList.toggle('active',tag===button);tag.setAttribute('aria-pressed',String(tag===button));});};});
    }
    function editMemory(eventId){
      const current=meta.events.find(e=>e.id===eventId);if(!current)return;
      form('RECORD & MEMORY','<textarea name="notes" rows="7">'+esc(current.notes||'')+'</textarea>',f=>{
        const next=fresh(),event=next.events.find(e=>e.id===eventId);if(!event)throw Error('该记录已更新，请重新打开');
        event.notes=clean(f.elements.notes.value);saveMeta(next);memory.add(eventId);
      });
    }
    function editPurchase(eventId,purchaseId){
      if(!cinema||working)return;
      const event=fresh().events.find(entry=>entry?.id===eventId);
      const current=purchaseId?arr(event?.purchases).find(item=>item?.id===purchaseId):null;
      if(!event||(purchaseId&&!current))return;
      const stable=purchaseId||id(),original=JSON.stringify(current??null);
      const picker=imageField('Photo',current?.image||'');
      function save(fields){
        const next=fresh(),live=next.events.find(entry=>entry?.id===eventId);
        const purchases=arr(live?.purchases).slice(),index=purchases.findIndex(item=>item?.id===stable);
        if(!live||JSON.stringify(purchases[index]??null)!==original)throw Error('Purchase changed. Reopen the event to edit it.');
        if(fields){
          const entry={...purchases[index],...fields,id:stable};
          if(index<0)purchases.push(entry);else purchases[index]=entry;
        }else purchases.splice(index,1);
        live.purchases=purchases;
        saveMeta(next);
        expanded.add(eventFoldKey(eventId,'shopping'));
      }
      form(current?'Edit Purchase':'New Purchase',input('name','Name',current?.name||'','text','required maxlength="200"')+
        input('price','Price',current?.price??'','text','maxlength="60"')+picker.markup+
        '<label>Notes<textarea name="note" rows="3" maxlength="1000">'+esc(current?.note||'')+'</textarea></label>',async f=>{
          const name=clean(f.elements.name.value),price=clean(f.elements.price.value),note=clean(f.elements.note.value);
          if(!name)throw Error('Enter an item name.');
          let image=picker.value();
          if(image!==current?.image&&image.startsWith('data:')&&options.uploadImage)image=await options.uploadImage(image,'purchase_'+stable+'_'+id());
          save({name,price,image,note});
        },current?()=>save(null):null);
      picker.bind(dialog.querySelector('form'));
    }
    function logViewing({eventId='',listId='',pending=false}={}){
      if(!cinema||!options.saveViewing||!win.CinemaFollow||working)return;
      const event=eventId&&fresh().events.find(record=>record.id===eventId);
      if(eventId&&!event)return;
      const lists=ordered(getProjects()),explicitList=lists.find(list=>list.id===listId);
      let shelf=explicitList?clean(explicitList.shelf):!eventId&&category.startsWith(SHELF)?category.slice(SHELF.length):'';
      let destination=explicitList?.id||'';
      let selected=null;
      const candidates=pending?[]:lists.flatMap(project=>arr(project.items).flatMap((item,index)=>{
        const name=clean(item?.name);
        return name&&!/^(?:Title \d+|影片\d+)$/i.test(name)&&(event||!item.collected)?[{project,item,index,name}]:[];
      }));
      const labelFor=list=>list.name+(list.shelf?' · '+list.shelf:'');
      const date=win.CinemaFollow.validDate('day',event?.date)?event.date:win.CinemaFollow.today();
      form(event?'Watched at Event':pending?'Add to List':'Log Viewing',input('viewTitle','Title','','text','required autocomplete="off"')+
        '<div class="techo-tags" role="group" aria-label="Existing titles" data-view-matches hidden></div>'+
        '<div data-view-location><label>Category</label><div class="techo-tags techo-tags-scroll" role="group" aria-label="Category" data-view-categories></div>'+
        '<label>List</label><div class="techo-tags techo-tags-scroll" role="group" aria-label="List" data-view-lists></div></div>'+
        '<div data-view-record>'+(pending?'':input('viewDate','Date',date,'date','required'))+
        '<label>'+(pending?'Notes':'Review')+'<textarea name="viewReview" rows="3" maxlength="500"></textarea></label></div>',f=>{
        const ref=selected&&win.CinemaFollow.sourceRef(selected.project,selected.index);
        const row=options.saveViewing({title:f.elements.viewTitle.value,date:f.elements.viewDate?.value,review:f.elements.viewReview.value,
          eventId,ref,listId:destination,shelf,pending});
        if(event)expanded.add(eventFoldKey(eventId,'watched'));
        else if(!viewingTimeline()){
          if(!cinemaList())category=clean(row.project.shelf)?SHELF+clean(row.project.shelf):UNSORTED;
          expanded.add(tab+':'+row.project.id);
        }
      });
      const f=dialog.querySelector('form'),field=f.elements.viewTitle,matches=f.querySelector('[data-view-matches]');
      function renderTags(container,choices,active,onSelect){
        container.innerHTML=choices.map(({value,name})=>'<button type="button" class="techo-tag" aria-pressed="'+(value===active)+'">'+esc(name)+'</button>').join('');
        const buttons=container.querySelectorAll('button');
        buttons.forEach((button,index)=>{button.onclick=()=>{
          if(button.getAttribute('aria-pressed')==='true')return;
          buttons.forEach(tag=>tag.setAttribute('aria-pressed',String(tag===button)));
          onSelect(choices[index].value);
        };});
      }
      function renderLists(){
        const local=listsOnShelf(lists,shelf),other=local.find(list=>clean(list.name)===cinemaDefaultList);
        const choices=[{value:'',name:cinemaDefaultList},...local.filter(list=>list!==other).map(list=>({value:list.id,name:list.name}))];
        renderTags(f.querySelector('[data-view-lists]'),choices,destination===other?.id?'':destination,value=>{destination=value;});
      }
      renderTags(f.querySelector('[data-view-categories]'),['',...shelves(lists,fresh().shelves)].map(value=>({value,name:value||'Unsorted'})),shelf,value=>{
        shelf=value;
        destination='';
        renderLists();
      });
      renderLists();
      function renderMatches(){
        const query=field.value.trim().normalize('NFKC').toLowerCase();
        const found=selected?[selected]:query?candidates.filter(row=>row.name.normalize('NFKC').toLowerCase().includes(query)).slice(0,8):[];
        matches.hidden=!found.length;
        matches.innerHTML=found.map((row,index)=>'<button type="button" class="techo-tag" data-match="'+index+'" aria-pressed="'+(row===selected)+'">'+
          esc(row.name+' · '+labelFor(row.project))+'</button>').join('');
        matches.querySelectorAll('[data-match]').forEach(button=>{button.onclick=()=>{
          selected=found[Number(button.dataset.match)];field.value=selected.name;renderMatches();
          field.focus({preventScroll:true});
        };});
        f.querySelector('[data-view-location]').hidden=!!selected;
        f.querySelector('[data-view-record]').hidden=!!selected?.item.collected;
      }
      field.oninput=()=>{selected=null;renderMatches();};
    }
    function editProgress(projectId,index){
      if(!options.progressRef||!options.saveProgress)return;
      const project=getProjects().find(p=>p?.id===projectId),item=project?.items?.[index];
      if(!item||item.collected)return;
      const ref=options.progressRef(project,index);if(!ref)return;
      const before=JSON.stringify(item[progressField]??null),progress=cinema?episodeProgress(item):readReadingProgress(item[progressField]);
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
    function setRatingExpanded(button,expanded){
      button.closest('.ma-rating-options').toggleAttribute('data-rating-collapsed',!expanded);
      button.setAttribute('aria-expanded',String(expanded));
    }
    function updateCinemaRow(projectId,index,control){
      const project=getProjects().find(entry=>entry?.id===projectId),item=project?.items?.[index];
      const ref=item&&options.progressRef?.(project,index);
      if(!ref)return;
      const {maAction:action,rating}=control.dataset;
      const focused=doc.activeElement===control;
      try{
        if(action==='add-episode')options.addEpisode?.(ref);
        else options.rateTitle?.(ref,item.rating??null,rating);
      }catch(error){options.toast?.(error.message||'Could not save the viewing record.');}
      const title=focused?control.closest('.ma-title-line')?.querySelector('.ma-title-row'):null;
      render();
      if(focused){
        const next=[...root.querySelectorAll('[data-ma-action="'+action+'"]')].find(button=>
          button.dataset.id===projectId&&Number(button.dataset.index)===index&&button.dataset.rating===rating);
        const row=title&&[...root.querySelectorAll('.ma-title-row')].find(button=>
          button.dataset.id===projectId&&button.dataset.index===title.dataset.index);
        const target=next||row;
        if(target)target.focus({preventScroll:true});
        else if(action==='add-episode'){
          const list=[...root.querySelectorAll('[data-ma-action="toggle-project"]')].find(button=>button.dataset.id===projectId);
          (list||root.querySelector('[data-ma-action="add-pending"]'))?.focus({preventScroll:true});
        }
      }
    }
    function toggle(set,key){if(set.has(key))set.delete(key);else set.add(key);render();}
    function doAction(action,value,index,event){
      if(action==='category'){category=value;render();remember();win.scrollTo(0,0);}
      else if(action==='watch-list')navigate('queue');
      else if(action==='event-category')navigate('event',value);
      else if(action==='new-category')editCategory();
      else if(action==='delete-category')deleteCategory(value);
      else if(action==='new-event')editEvent();
      else if(action==='edit-event')editEvent(value);
      else if(action==='event-viewing')logViewing({eventId:value});
      else if(action==='log-viewing')logViewing();
      else if(action==='add-pending')logViewing({pending:true});
      else if(action==='toggle-event')toggle(expanded,'event:'+value);
      else if(action==='toggle-event-section'){
        if(index==='memory')toggle(memory,value);
        else if(index==='watched'||index==='shopping')toggle(expanded,eventFoldKey(value,index));
      }
      else if(action==='toggle-memory')toggle(memory,value);
      else if(action==='edit-memory')editMemory(value);
      else if(action==='add-purchase')editPurchase(value);
      else if(action==='edit-purchase')editPurchase(value,index);
      else if(action==='new-project')options.addProject?.(category.startsWith(SHELF)?category.slice(SHELF.length):'');
      else if(action==='toggle-project')projectTap(value,event);
      else if(action==='add-title'){
        if(cinema&&tab==='log'&&options.saveViewing)logViewing({listId:value});
        else options.addTitle?.(value);
      }
      else if(action==='open-title')titleTap(value,Number(index),event);
      else if(action==='edit-progress')editProgress(value,Number(index));
      else if(action==='delete-project'&&projectArranging)options.deleteProject?.(event,value);
    }
    function clearTitleTap(){
      const pending=pendingTitleTap;
      if(pending)clearTimeout(pending.timer);
      pendingTitleTap=null;
      return pending;
    }
    function titleTap(projectId,index,event){
      if(!options.manageTitle||!fullList()||event?.detail===0){
        options.openTitle?.(projectId,index);return;
      }
      const previous=clearTitleTap();
      if(previous?.projectId===projectId&&previous.index===index){
        options.manageTitle(projectId,index);return;
      }
      pendingTitleTap={projectId,index,timer:setTimeout(()=>{
        clearTitleTap();
        options.openTitle?.(projectId,index);
      },330)};
    }
    function projectTap(value,event){
      if(projectArranging){lastProjectTap=null;return;}
      const key=tab+':'+value,now=Number.isFinite(event?.timeStamp)?event.timeStamp:Date.now(),previous=lastProjectTap,wasOpen=expanded.has(key);
      const paired=previous?.key===key&&now>=previous.at;
      if(event?.detail!==0&&paired&&now-previous.at<=450){
        lastProjectTap=null;previous.wasOpen?expanded.add(key):expanded.delete(key);render();options.manageProject?.(value);return;
      }
      lastProjectTap=event?.detail!==0?{key,at:now,wasOpen,paired}:null;toggle(expanded,key);
    }
    const categoryNodes=strip=>Array.from(strip.children).filter(node=>node.dataset.maCategory);
    function setCategoryArranging(active){
      categoryArranging=active;
      if(!active)lastCategoryTap=null;
      root.querySelector('.ma-categories')?.classList.toggle('arranging',active);
    }
    function setProjectArranging(active){
      projectArranging=active;
      if(!active)lastProjectTap=null;
      home?.classList.toggle('project-arrange-mode',active);
    }
    function settleArrangement(event){
      const action=event.target.closest?.('[data-ma-action]')?.dataset.maAction;
      if(categoryArranging&&!categoryPress&&!suppressCategoryClick&&action!=='category'&&action!=='delete-category'){
        setCategoryArranging(false);
      }
      if(projectArranging&&!rowPress&&!suppressRowClick&&action!=='toggle-project'&&action!=='delete-project'){
        setProjectArranging(false);
      }
    }
    function beginCategoryPress(control,event){
      const strip=root.querySelector('.ma-categories'),wrap=control.closest('.ma-category-wrap');
      if(categoryPress||rowPress||dialog.open||!strip||!wrap)return;
      const order=categoryNodes(strip).map(node=>node.dataset.maCategory);
      const press={strip,wrap,order,pointerId:event.pointerId,x:event.clientX,y:event.clientY,scrollLeft:strip.scrollLeft,held:false,moved:false};
      categoryPress=press;
      press.timer=setTimeout(()=>{
        if(categoryPress!==press||press.moved||wrap.isConnected===false)return;
        press.held=true;lastCategoryTap=null;
        setCategoryArranging(true);
        wrap.classList.add('dragging');
        try{strip.setPointerCapture?.(press.pointerId);}catch{}
      },460);
    }
    function moveCategoryPress(event){
      const press=categoryPress;
      if(!press||press.pointerId!==event.pointerId)return;
      const dx=event.clientX-press.x,dy=event.clientY-press.y;
      if(!press.held){
        if(Math.hypot(dx,dy)>8){
          press.moved=true;clearTimeout(press.timer);lastCategoryTap=null;
        }
        if(press.moved&&Math.abs(dx)>Math.abs(dy)){
          press.strip.scrollLeft=press.scrollLeft-dx;
          event.preventDefault();
        }
        return;
      }
      if(Math.abs(dx)<4&&!press.moved)return;
      press.moved=true;
      event.preventDefault();
      const bounds=press.strip.getBoundingClientRect();
      if(event.clientX>bounds.right-20)press.strip.scrollLeft+=16;
      else if(event.clientX<bounds.left+20)press.strip.scrollLeft-=16;
      const before=categoryNodes(press.strip).find(node=>{
        if(node===press.wrap)return false;
        const rect=node.getBoundingClientRect();
        return event.clientX<rect.left+rect.width/2;
      })||press.strip.querySelector('[data-ma-fixed]');
      if(press.wrap.nextElementSibling!==before)press.strip.insertBefore(press.wrap,before);
    }
    function finishCategoryPress(cancelled=false){
      const press=categoryPress;
      if(!press)return;
      categoryPress=null;
      clearTimeout(press.timer);
      if(press.held||press.moved)suppressCategoryClick=true;
      if(!press.held)return;
      press.wrap.classList.remove('dragging');
      try{if(press.strip.hasPointerCapture?.(press.pointerId))press.strip.releasePointerCapture(press.pointerId);}catch{}
      const nodes=categoryNodes(press.strip),order=nodes.map(node=>node.dataset.maCategory);
      if(equalOrder(order,press.order))return;
      if(cancelled){
        const fixed=press.strip.querySelector('[data-ma-fixed]');
        for(const id of press.order){
          const node=nodes.find(entry=>entry.dataset.maCategory===id);
          if(node)press.strip.insertBefore(node,fixed);
        }
        return;
      }
      try{
        const next=fresh(),lists=fullList()?freshProjects():getProjects();
        const current=categories(next,lists).filter(c=>c.editable).map(c=>c.id);
        if(!equalOrder(current,press.order)||new Set(order).size!==current.length||order.some(id=>!current.includes(id))){
          throw Error('分类顺序已更新，请重试');
        }
        if(tab==='event'){
          const byId=new Map(next.eventCategories.map(c=>[c.id,c]));
          const first=next.eventCategories[0].id;
          for(const event of next.events){
            if(event&&!byId.has(event.categoryId))event.categoryId=first;
          }
          next.eventCategories=order.map(id=>byId.get(id));
        }else next.shelves=order.map(id=>id.slice(SHELF.length));
        saveMeta(next);
      }catch(error){
        options.toast?.(error.message||'排序保存失败，请重试');
      }
      render();remember();
    }
    function categoryTap(value,event){
      const now=Number.isFinite(event.timeStamp)?event.timeStamp:Date.now();
      const key=tab+':'+value,previous=lastCategoryTap;
      const paired=previous?.key===key&&now>=previous.at;
      if(event.detail!==0&&paired&&now-previous.at<=450){
        editCategory(value);
        return;
      }
      if(categoryArranging)setCategoryArranging(false);
      lastCategoryTap=event.detail!==0?{key,at:now,paired}:null;
      if(value!==category)doAction('category',value,undefined,event);
    }
    function clearRowPress(){
      const press=rowPress;if(!press)return;
      rowPress=null;clearTimeout(press.timer);
      if(press.frame!==undefined)win.cancelAnimationFrame?.(press.frame);
      press.row.classList.remove(press.list?'dragging':'ma-title-dragging');
      press.target?.classList.remove(press.list?'drag-over':'ma-title-drop','ma-drop-after');
      if(press.held){
        suppressRowClick=true;
        try{if(press.kind==='pointer'&&root.hasPointerCapture?.(press.pointerId))root.releasePointerCapture(press.pointerId);}catch{}
      }
    }
    function beginRowPress(target,kind,pointerId,x,y){
      const control=target.closest?.('[data-ma-action]'),dataset=control?.dataset;
      const list=dataset?.maAction==='toggle-project';
      const title=dataset?.maAction==='open-title'&&options.moveTitle&&!projectArranging;
      if(rowPress||categoryPress||dialog.open||!fullList()||viewingTimeline()||(!list&&!title))return;
      const project=getProjects().find(p=>p?.id===dataset.id);
      if(!project)return;
      const expected=list?groups(getProjects(),'list',category).map(group=>group.project.id):JSON.stringify(project.items);
      const index=list?expected.indexOf(project.id):Number(dataset.index);
      if(index<0||(!list&&(!project.items?.[index]||project.items.length<2)))return;
      const scope=cinema?control.closest(list?'.ma-list':'.ma-child-list'):null;
      const press={row:control,kind,pointerId,id:project.id,index,targetIndex:index,x,y,lastY:y,expected,list,category,scope,held:false};
      rowPress=press;
      press.timer=setTimeout(()=>holdRow(press),list&&projectArranging?170:440);
    }
    function holdRow(press){
      if(rowPress!==press||press.row.isConnected===false)return;
      clearTimeout(press.timer);
      press.held=true;lastProjectTap=null;clearTitleTap();
      if(press.list&&!cinema)setProjectArranging(true);
      press.row.classList.add(press.list?'dragging':'ma-title-dragging');
      try{if(press.kind==='pointer')root.setPointerCapture?.(press.pointerId);}catch{}
      if(press.scope?.querySelectorAll&&win.scrollBy&&win.requestAnimationFrame)scrollHeldRow(press);
    }
    function scrollHeldRow(press){
      if(rowPress!==press||!press.held)return;
      const y=press.lastY,height=win.innerHeight,nav=root.querySelector('.ma-subnav');
      const top=Math.max(58,(nav?.getBoundingClientRect().bottom||0)+12),bottom=height-64;
      if(press.moved&&(y<top||y>bottom)){
        const delta=y<top?y-top:y-bottom;
        win.scrollBy(0,Math.max(-16,Math.min(16,Math.round(delta/4))));
        updateRowTarget(press,null,y);
      }
      press.frame=win.requestAnimationFrame(()=>scrollHeldRow(press));
    }
    function moveRowPress(kind,pointerId,x,y,event){
      const press=rowPress;if(!press||press.kind!==kind||press.pointerId!==pointerId)return;
      const distance=Math.hypot(x-press.x,y-press.y);
      if(!press.held){
        if(distance<=8)return;
        if(cinema&&kind==='pointer'&&Math.abs(y-press.y)>=Math.abs(x-press.x))holdRow(press);
        else{clearRowPress();return;}
      }
      if(event.cancelable===false){finishRowPress(kind,pointerId,true);return;}
      event.preventDefault();
      press.lastY=y;press.moved=press.moved||distance>4;
      if(press.moved)updateRowTarget(press,x,y);
    }
    function updateRowTarget(press,x,y){
      const selector=press.list?'[data-ma-action="toggle-project"]':'[data-ma-action="open-title"]';
      let target;
      if(press.scope?.querySelectorAll){
        const rows=Array.from(press.scope.querySelectorAll(selector)),from=rows.indexOf(press.row);
        const peers=rows.filter(row=>row!==press.row);
        const before=peers.findIndex(row=>{const bounds=row.getBoundingClientRect();return y<bounds.top+bounds.height/2;});
        const at=before<0?peers.length:before;
        target=at===from?press.row:peers[at>from?at-1:at];
      }else{
        const hit=doc.elementFromPoint?.(x,y);
        target=(press.list?hit?.closest('.ma-collection')?.querySelector(selector):hit?.closest('.ma-title-line')?.querySelector?.(selector))||hit?.closest(selector);
      }
      if(!target||!root.contains(target)||(!press.list&&target.dataset.id!==press.id))return;
      const index=press.list?press.expected.indexOf(target.dataset.id):Number(target.dataset.index);
      if(index<0||!Number.isInteger(index))return;
      const dropClass=press.list?'drag-over':'ma-title-drop';
      press.target?.classList.remove(dropClass,'ma-drop-after');
      press.target=target;press.targetIndex=index;
      if(target!==press.row){
        target.classList.add(dropClass);
        if(cinema&&index>press.index)target.classList.add('ma-drop-after');
      }
    }
    function finishRowPress(kind,pointerId,cancelled=false){
      const press=rowPress;if(!press||press.kind!==kind||press.pointerId!==pointerId)return;
      clearRowPress();
      if(!press.held||cancelled||press.index===press.targetIndex)return;
      if(!press.list){
        options.moveTitle(press.id,press.index,press.targetIndex,press.expected);
        return;
      }
      try{
        const next=reorderLists(freshProjects(),press.category,press.index,press.targetIndex,press.expected);
        options.saveProjects(next);
      }catch(error){options.toast?.(error.message||'排序保存失败，请重试');}
      render();
    }
    win.addEventListener?.('pointerdown',event=>{
      if(event.button!==0||categoryPress||rowPress)return;
      suppressCategoryClick=false;suppressRowClick=false;
      settleArrangement(event);
    },true);
    win.addEventListener?.('click',settleArrangement,true);
    win.addEventListener?.('pointermove',moveCategoryPress,{passive:false});
    const finishPointer=(event,cancelled)=>{
      if(categoryPress?.pointerId===event.pointerId)finishCategoryPress(cancelled);
      finishRowPress('pointer',event.pointerId,cancelled);
    };
    win.addEventListener?.('pointerup',event=>finishPointer(event,false));
    win.addEventListener?.('pointercancel',event=>finishPointer(event,true));
    win.addEventListener?.('blur',()=>{finishCategoryPress(true);clearRowPress();});
    root.addEventListener('pointerdown',event=>{
      const control=event.target.closest?.('[data-ma-action]'),dataset=control?.dataset;
      if(dataset?.maAction!=='toggle-project'||lastProjectTap?.key!==tab+':'+dataset.id)lastProjectTap=null;
      if(dataset?.maAction!=='category'||lastCategoryTap?.key!==tab+':'+dataset.id)lastCategoryTap=null;
      if(event.button!==0)return;
      if(!rowPress)suppressRowClick=false;
      if(!categoryPress)suppressCategoryClick=false;
      if(dataset?.maAction==='category'&&dataset.maEditable)beginCategoryPress(control,event);
      else if(event.pointerType!=='touch')beginRowPress(event.target,'pointer',event.pointerId,event.clientX,event.clientY);
    });
    root.addEventListener('pointermove',event=>moveRowPress('pointer',event.pointerId,event.clientX,event.clientY,event),{passive:false});
    root.addEventListener('touchstart',event=>{
      if(event.touches.length!==1){if(rowPress?.kind==='touch')finishRowPress('touch',rowPress.pointerId,true);return;}
      const point=event.touches[0];beginRowPress(event.target,'touch',point.identifier,point.clientX,point.clientY);
    },{passive:true});
    root.addEventListener('touchmove',event=>{
      if(rowPress?.kind!=='touch')return;
      if(event.touches.length!==1){finishRowPress('touch',rowPress.pointerId,true);return;}
      const point=event.touches[0];moveRowPress('touch',point.identifier,point.clientX,point.clientY,event);
    },{passive:false});
    const finishTouch=(event,cancelled)=>{if(rowPress?.kind==='touch'&&Array.from(event.changedTouches).some(point=>point.identifier===rowPress.pointerId))finishRowPress('touch',rowPress.pointerId,cancelled);};
    root.addEventListener('touchend',event=>finishTouch(event,false));root.addEventListener('touchcancel',event=>finishTouch(event,true));
    const sortableControl='[data-ma-editable],[data-ma-action="open-title"],[data-ma-action="toggle-project"]';
    root.addEventListener('contextmenu',event=>{if(event.target.closest?.(sortableControl))event.preventDefault();});
    root.addEventListener('dragstart',event=>{if(event.target.closest?.(sortableControl))event.preventDefault();});
    root.addEventListener('click',event=>{
      const element=event.target.closest('[data-ma-action]');if(!element||!root.contains(element)){lastProjectTap=null;return;}
      const {maAction:action,id:value,index}=element.dataset;
      if(action!=='open-title')clearTitleTap();
      if(action!=='toggle-project')lastProjectTap=null;
      if(action!=='category')lastCategoryTap=null;
      if((suppressCategoryClick||suppressRowClick)&&event.detail!==0){
        suppressCategoryClick=false;suppressRowClick=false;event.preventDefault();return;
      }
      if(action==='category'&&element.dataset.maEditable){categoryTap(value,event);return;}
      if(action==='rate-title'&&element.getAttribute('aria-expanded')==='false'){
        setRatingExpanded(element,true);
        element.focus({preventScroll:true});
        return;
      }
      if(action==='add-episode'||action==='rate-title'){updateCinemaRow(value,Number(index),element);return;}
      doAction(action,value,element.dataset.openIndex??index,event);
    });
    root.addEventListener('dblclick',event=>{
      const control=event.target.closest('[data-ma-action]');
      if(control?.dataset.maAction==='toggle-project'){
        if(lastProjectTap?.paired&&lastProjectTap.key===tab+':'+control.dataset.id&&!projectArranging){lastProjectTap=null;options.manageProject?.(control.dataset.id);}
        return;
      }
      const button=event.target.closest('[data-ma-editable]');
      if(button){
        if(lastCategoryTap?.paired&&lastCategoryTap.key===tab+':'+button.dataset.id&&!dialog.open)editCategory(button.dataset.id);
      }
      else if(event.target.closest('[data-ma-heading]'))editHeading();
    });
    root.addEventListener('focusout',event=>{
      const group=event.target.closest('.ma-rating-options');
      if(!group||group.contains(event.relatedTarget))return;
      const button=group.querySelector('[aria-expanded="true"]');
      if(button)setRatingExpanded(button,false);
    });
    root.addEventListener('keydown',event=>{
      if(event.key==='Escape'){
        const button=event.target.closest('.ma-rating-options')?.querySelector('[aria-expanded="true"]');
        if(button){
          event.preventDefault();
          setRatingExpanded(button,false);
          button.focus({preventScroll:true});
          return;
        }
      }
      if(event.key==='F2'){
        if(event.target.matches('[data-ma-editable]')){event.preventDefault();editCategory(event.target.dataset.id);return;}
        if(event.target.matches('[data-ma-heading]')){event.preventDefault();editHeading();return;}
        if(event.target.matches('[data-ma-action="toggle-project"]')&&!projectArranging){event.preventDefault();lastProjectTap=null;options.manageProject?.(event.target.dataset.id);return;}
        if(options.manageTitle&&event.target.matches('[data-ma-action="open-title"]')){
          const {id,index,openIndex}=event.target.dataset;
          event.preventDefault();clearTitleTap();options.manageTitle(id,Number(openIndex??index));return;
        }
      }
      if((event.key==='Enter'||event.key===' ')&&event.target.matches('[role=button]')){event.preventDefault();event.target.click();}
    });
    nav.addEventListener('click',event=>{
      const button=event.target.closest('[data-ma-tab]');if(!button)return;
      const target=button.dataset.maTab;
      navigate(cinema&&target==='event'?lastEventView:target);
    });
    dialog.addEventListener('cancel',e=>{if(working)e.preventDefault();});
    home?.classList.add('ma-enabled');
    render();remember();
    return {render,navigate,editProgress,editSeries,editFavorite,
      isFollowing:()=>tab==='favorites'&&category===FOLLOW,
      afterNewProject:shelf=>{navigate(cinemaList()?'queue':'log',clean(shelf)?SHELF+clean(shelf):UNSORTED);},
      showList:(id,shelf,watched=true)=>{
        const view=cinema&&(cinemaList()||!watched)?'queue':'log';
        expanded.add(view+':'+id);navigate(view,view==='log'&&viewingTimeline()?ALL:clean(shelf)?SHELF+clean(shelf):UNSORTED);
      },
      readFolds:()=>({expanded:[...expanded],memory:[...memory]}),
      exportMetadata:()=>fresh()};
  }
  return {mount,defaults,metadata,groups,shelves,eventRows,sectionAt,reorderTitles,tabFrom,makeProgress,readProgress,episodeProgress,progressText,progressRows,cinemaDefaultList,cinemaRatings,makeReadingProgress,readReadingProgress,readingProgressText,readingFollowRows,readingRef,updateReadingTracking};
});
