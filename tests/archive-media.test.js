const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {groups,metadata,defaults,shelves,eventRows,sectionAt,tabFrom,makeProgress,readProgress,episodeProgress,progressText,progressRows,makeReadingProgress,readReadingProgress,readingProgressText,readingFollowRows,readingRef,updateReadingTracking}=require('../archive-media.js');
const root=path.join(__dirname,'..');

const projects=[
 {id:'series',name:'Series',shelf:'TV',order:1,icon:'cloud://cover',sections:[{name:'A',count:2},{name:'B',count:2}],
  items:[{id:'watched',name:'A1',collected:true,checkinNote:'keep review',checkinImg:'cloud://review',nextSeason:{title:'A2',linkedItemId:'pending'}},
   {id:'pending',name:'A2',collected:false,note:'keep note'},{id:'placeholder',name:'Title 3',collected:false},{id:'last',name:'B2',collected:true,rating:'love'}]},
 {id:'empty',name:'New',shelf:'Film',order:0,items:[]},
 {id:'completed',name:'Completed',shelf:'Film',order:2,items:[{id:'c',name:'C',collected:true,collectedDate:'2026-11-28'}]}
];

test('underlying pending and completed projections retain identity, order, sections and history',()=>{
 const before=JSON.stringify(projects);
 const pending=groups(projects,'queue'),done=groups(projects,'log');
 assert.deepEqual(pending.map(g=>g.project.id),['empty','series']);
 assert.deepEqual(done.map(g=>g.project.id),['series','completed']);
 assert.deepEqual(pending[1].rows.map(r=>[r.item.id,r.index,r.section.name]),[['pending',1,'A'],['placeholder',2,'B']]);
 assert.deepEqual(done[0].rows.map(r=>[r.item.id,r.index,r.section.name]),[['watched',0,'A'],['last',3,'B']]);
 assert.equal(done[0].rows[0].item,projects[0].items[0]);
 assert.equal(JSON.stringify(projects),before,'viewing either page never migrates or writes existing lists');
 assert.deepEqual(groups(projects,'queue','shelf:TV').map(g=>g.project.id),['series']);
 assert.deepEqual(groups(projects,'log','shelf:Film').map(g=>g.project.id),['completed']);
 assert.deepEqual(shelves(projects,['New shelf','TV']),['New shelf','TV','Film']);
 assert.deepEqual(sectionAt({sections:[]},3),{index:-1,name:''});
});

test('check-in changes the underlying pending and completed projections without losing fields',()=>{
 const draft=JSON.parse(JSON.stringify(projects));
 const original=draft[0].items[1];
 original.collected=true;original.collectedDate='2026-11-30';
 assert.ok(groups(draft,'log')[0].rows.some(r=>r.item===original));
 assert.ok(!groups(draft,'queue').flatMap(g=>g.rows).some(r=>r.item===original));
 assert.equal(original.note,'keep note');assert.equal(draft[0].items[0].nextSeason.linkedItemId,'pending');
});

test('an empty module starts with only LOG event category, editable shelves and no generated content',()=>{
 const empty=defaults();
 assert.deepEqual(empty.eventCategories,[{id:'default',label:'LOG'}]);
 assert.deepEqual(empty.events,[]);assert.deepEqual(empty.shelves,[]);
 assert.deepEqual(groups([],'queue'),[]);assert.deepEqual(groups([],'log'),[]);
 assert.deepEqual(metadata(null),empty);
 const state=metadata({version:1,eventCategories:[{id:'a',label:'In Person'},{id:'b',label:'From Afar'}],
  events:[{id:'old',date:'2026-01-03',categoryId:'a'},{id:'moved',date:'2026-11-01',categoryId:'missing'},{id:'other',date:'2026-11-29',categoryId:'b'}]});
 assert.deepEqual(eventRows(state,'a').map(x=>x.id),['moved','old']);
 assert.deepEqual(eventRows(state,'b').map(x=>x.id),['other']);
 assert.equal(tabFrom(null,'reading'),'log');assert.equal(tabFrom('stock','reading'),'queue');assert.equal(tabFrom('watch','cinema'),'queue');
});

test('Book and Cinema share the new three-tab layout and their cloud/backup state remains separated',()=>{
 for(const [page,key] of [['reading','reading'],['cinema','cinema']]){
  const html=fs.readFileSync(path.join(root,page+'.html'),'utf8');
  assert.match(html,/archive-media\.css\?v=/);
  assert.match(html,/archive-media\.js\?v=/);
  assert.match(html,/id="mediaArchiveNav"/);
  assert.match(html,page==='cinema'?/const SK=mediaKind\+'_db'/:new RegExp("const SK='"+key+"_db'"));
  assert.match(html,/ArchiveMedia\.mount/);
  assert.match(html,page==='cinema'?/if\(archiveItemOrigin\|\|archiveHomeActive\(\)\)\{goHome\(\);return;\}/:/archiveItemOrigin\?goHome:returnToDetail/);
  assert.match(html,/JSON\.stringify\(mediaArchive\?\{version:1,projects,archive:mediaArchive\.exportMetadata\(\)\}/);
 }
 const sync=fs.readFileSync(path.join(root,'cloud-sync.js'),'utf8');
 assert.match(sync,/'reading\.html': \['reading_db', 'reading_archive_v1'\]/);
 assert.match(sync,/'cinema\.html': \['cinema_db', 'cinema_archive_v1'\]/);
 const backup=fs.readFileSync(path.join(root,'backup.html'),'utf8');
 for(const key of ['reading_db','reading_archive_v1','cinema_db','cinema_archive_v1','animation_db','animation_archive_v1'])assert.ok(backup.includes("key:'"+key+"'"));
});

test('Archive vertical pairs retain Book above Cinema, Doll above Techo and Animation above Fandom; media icons remain line icons',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const archive=html.split('<div class="entry-grid" data-section="collect">')[1].split('</div>\n</div>')[0];
 assert.deepEqual([...archive.matchAll(/data-entry-id="([^"]+)"/g)].map(m=>m[1]),['book','doll','collect-topic-2','cinema','techo','food-archive']);
 for(const key of ['book','cinema'])assert.match(archive,new RegExp('data-entry-id="'+key+'"><div class="entry-icon" data-icon="'+key+'-line"><svg[^>]+stroke="currentColor"'));
 assert.match(archive,/href="cinema\.html\?module=animation" data-entry-id="collect-topic-2"><div class="entry-icon" data-icon="animation-line"><svg[^>]+stroke="currentColor"/);
 assert.ok(html.includes("\"entry-icon\">'+shortcutIconMarkup(s)"));
 assert.match(html,/section==='collect'\?'entry_order_v6_':'entry_order_v3_'/);
 assert.match(html,/if\(first>second\)\{var other=saved\[first\];saved\[first\]=saved\[second\];saved\[second\]=other;\}/);
});

// Exercise the real shared renderer and event handlers, without a logged-in
// browser, live data, or a dependency on a platform-specific display server.
function surface(kind,seed=[],archive=null,url='https://unit.test/'+kind+'.html',CinemaSeries){
  const writes=[],values=new Map(),actions=[],listeners={},confirmations=[];
  if(archive)values.set(kind+'_archive_v1',JSON.stringify(archive));
  let current=new URL(url),dialog,dropTarget=null,html='',strip;
  const classes=(initial=[])=>{
    const names=new Set(initial);
    return {add:name=>names.add(name),remove:name=>names.delete(name),
      contains:name=>names.has(name),toggle:(name,on)=>on?names.add(name):names.delete(name)};
  };
  const home={classList:classes()};
  const win={CinemaSeries,CinemaFollow:require('../cinema-follow.js'),get location(){return current;},history:{state:null,replaceState(_state,_title,url){current=new URL(url);}},
    requestAnimationFrame:fn=>fn(),scrollTo(){},confirm:message=>{confirmations.push(message);return true;},addEventListener(name,cb){listeners['win:'+name]=cb;}};
  class Control{
    constructor(value=''){this.value=value;this.dataset={};this.hidden=false;this.disabled=false;this.textContent='';}
    focus(){}click(){this.onclick?.({});}removeAttribute(){}setAttribute(){}
  }
  class FakeDialog{
    constructor(){this.open=false;this.controls=new Map();}
    set innerHTML(value){
      this.html=value;this.controls=new Map();
      const elements={};
      for(const m of value.matchAll(/<input\b[^>]*>/g)){
        const name=m[0].match(/\bname="([^"]+)"/),value=m[0].match(/\bvalue="([^"]*)"/);
        if(name)elements[name[1]]=new Control(value?.[1]||'');
      }
      for(const m of value.matchAll(/<textarea name="([^"]+)"[^>]*>([\s\S]*?)<\/textarea>/g))elements[m[1]]=new Control(m[2]);
      const eventCategory=value.match(/name="eventCategory" value="([^"]+)"/);if(eventCategory)elements.eventCategory=new Control(eventCategory[1]);
      this.form={elements,querySelector:q=>this.querySelector(q),querySelectorAll:()=>[]};
    }
    querySelector(q){if(q==='form')return this.form;if(!this.controls.has(q))this.controls.set(q,new Control());return this.controls.get(q);}
    showModal(){this.open=true;}close(){this.open=false;}addEventListener(){}
  }
  const doc={defaultView:win,createElement(){dialog=new FakeDialog();return dialog;},body:{append(){}},elementFromPoint:()=>dropTarget};
  const root={ownerDocument:doc,addEventListener(name,cb){listeners['root:'+name]=cb;},contains(){return true;},closest(){return home;},
    get innerHTML(){return html;},
    set innerHTML(value){
      html=value;
      const children=[];
      strip={children,scrollLeft:0,classList:classes(value.includes('ma-categories arranging')?['arranging']:[]),
        getBoundingClientRect:()=>({left:0,right:600}),
        insertBefore(node,before){
          children.splice(children.indexOf(node),1);
          children.splice(before===null?children.length:children.indexOf(before),0,node);
        },
        querySelector:()=>children.find(node=>node.dataset.maFixed)||null};
      for(const [,id] of value.matchAll(/data-ma-category="([^"]+)"/g)){
        children.push({dataset:{maCategory:id},classList:classes(),
          getBoundingClientRect(){return {left:children.indexOf(this)*80,width:60};},
          get nextElementSibling(){return children[children.indexOf(this)+1]||null;}});
      }
      if(value.includes('data-ma-fixed '))children.push({dataset:{maFixed:true}});
    },
    querySelector(selector){
      if(selector==='.ma-categories')return strip;
      if(selector==='[data-ma-heading]')return {textContent:html.match(/data-ma-heading>([^<]*)</)?.[1]||''};
      return null;
    }};
  const nav={innerHTML:'',addEventListener(name,cb){listeners['nav:'+name]=cb;}};
  const storage={getItem:k=>values.get(k)??null,setItem(k,v){writes.push(k);values.set(k,v);}};
  const controller=require('../archive-media.js').mount({kind,storage,root,nav,getProjects:()=>seed,
    addProject:shelf=>actions.push(['add-project',shelf]),addTitle:id=>actions.push(['add-title',id]),
    manageProject:id=>actions.push(['manage-project',id]),openTitle:(id,i)=>actions.push(['open-title',id,i]),
    readImage:file=>Promise.resolve(file.data),
    moveTitle:(id,from,to,expected)=>{const next=require('../archive-media.js').reorderTitles(seed,id,from,to,expected);seed.splice(0,seed.length,...next);actions.push(['move-title',id,from,to]);storage.setItem(kind+'_db',JSON.stringify(seed));controller.render();},
    renderFollow:()=>actions.push(['follow']),saveProjects:next=>{seed.splice(0,seed.length,...next);storage.setItem(kind+'_db',JSON.stringify(seed));},
    toast:message=>actions.push(['toast',message]),
    ...(kind==='cinema'?{
      progressRef:(project,index)=>({projectId:project.id,itemId:project.items[index].id}),
      saveProgress:(ref,before,record)=>{
        const item=seed.find(p=>p.id===ref.projectId)?.items.find(i=>i.id===ref.itemId);
        if(!item||item.collected||JSON.stringify(item.watchProgress??null)!==before)throw Error('changed');
        if(record===null)delete item.watchProgress;else item.watchProgress=record;
        storage.setItem('cinema_db',JSON.stringify(seed));
      }
    }:{
      progressRef:readingRef,
      saveProgress:(ref,before,record)=>{
        const result=updateReadingTracking(seed,ref,'readingProgress',before,record);
        seed.splice(0,seed.length,...result.projects);
        storage.setItem('reading_db',JSON.stringify(seed));
      }
    })});
  const targetFor=(action,id,index)=>({
    dataset:{maAction:action,id,index,maEditable:action==='category'&&strip.children.some(node=>node.dataset.maCategory===id)},
    closest(selector){
      if(selector==='.ma-category-wrap')return strip.children.find(node=>node.dataset.maCategory===id)||null;
      if(selector==='.ma-collection')return null;
      return action?this:null;
    },
    classList:classes()
  });
  const gesture=(type,target,props={})=>{
    const event={type,target,detail:1,preventDefault(){},...props};
    listeners['win:'+type]?.(event);
    listeners['root:'+type]?.(event);
  };
  const dispatch=(action,id,index,props={})=>gesture('click',targetFor(action,id,index),props);
  const submit=async(fields)=>{for(const [name,value] of Object.entries(fields))dialog.form.elements[name].value=value;await dialog.form.onsubmit({preventDefault(){}});assert.equal(dialog.open,false,dialog.querySelector('.ma-error').textContent);};
  return {root,nav,controller,dispatch,gesture,targetFor,dropOn:target=>{dropTarget=target;},submit,storage,writes,actions,confirmations,
    dialog:()=>dialog,url:()=>current.href,meta:()=>JSON.parse(storage.getItem(kind+'_archive_v1'))};
}

test('Cinema shows pending lists under one Events navigation row, ratings in Watched, and Follow under Favorites',()=>{
 const pendingFilm={id:'films',name:'Film Night',shelf:'Film',items:[{id:'future',name:'Next Film'}]};
 const s=surface('cinema',[...projects,pendingFilm],null,'https://unit.test/cinema.html?tab=log&category=shelf%3ATV');
 assert.match(s.nav.innerHTML,/>EVENT<\/button>[\s\S]*>WATCHED<\/button>[\s\S]*>FAVORITES<\/button>/);
 assert.equal(s.writes.length,0);
 s.dispatch('toggle-project','series');
 assert.match(s.root.innerHTML,/<strong>A1<\/strong>[\s\S]*<strong>B2<\/strong>/);
 assert.doesNotMatch(s.root.innerHTML,/<strong>A2<\/strong>|<strong>Title 3<\/strong>/);
 assert.equal((s.root.innerHTML.match(/class="ma-rating-options"/g)||[]).length,2);
 assert.match(s.root.innerHTML,/class="ma-rating-options" role="group" aria-label="Rating — A1"/);
 assert.match(s.root.innerHTML,/class="ma-rating-options" data-rating-collapsed role="group" aria-label="Rating — B2"/);
 assert.match(s.root.innerHTML,/data-rating="love" aria-pressed="true" aria-expanded="false">Love/);
 assert.doesNotMatch(s.root.innerHTML,/ma-episode-ring|ma-watch-state/);
 s.controller.navigate('event');
 assert.match(s.root.innerHTML,/>LIST<\/button>[\s\S]*>LOG<\/button>/);
 s.dispatch('watch-list');s.controller.navigate('queue','shelf:TV');
 assert.match(s.nav.innerHTML,/data-ma-tab="event" class="active"/);
 assert.equal((s.root.innerHTML.match(/class="ma-subnav"/g)||[]).length,1);
 assert.match(s.root.innerHTML,/>LIST<\/button>[^]*>LOG<\/button>/);
 assert.doesNotMatch(s.root.innerHTML,/data-id="shelf:|data-id="continue"|\+ Category/);
 assert.match(s.root.innerHTML,/<strong>Film Night<\/strong>/);
 assert.doesNotMatch(s.root.innerHTML,/<strong>(?:Completed|New)<\/strong>/);
 s.dispatch('toggle-project','series');
 assert.match(s.root.innerHTML,/<strong>A2<\/strong>[\s\S]*<strong>Title 3<\/strong>/);
 assert.match(s.root.innerHTML,/>2 \/ 4<\/span><progress value="2" max="4"/);
 assert.equal((s.root.innerHTML.match(/data-ma-action="add-episode"/g)||[]).length,2);
 assert.doesNotMatch(s.root.innerHTML,/<strong>(?:A1|B2)<\/strong>|ma-rating-options|EP \+/);
 s.dispatch('open-title','series','1');assert.deepEqual(s.actions.at(-1),['open-title','series',1]);
 s.dispatch('add-title','series');assert.deepEqual(s.actions.at(-1),['add-title','series']);
 assert.match(s.root.innerHTML,/data-ma-action="add-title"/);
 s.controller.navigate('queue','follow');assert.equal(s.controller.isFollowing(),true);assert.deepEqual(s.actions.at(-1),['follow']);
 assert.match(s.root.innerHTML,/archiveFollowList/);
 assert.match(s.nav.innerHTML,/data-ma-tab="favorites" class="active"/);
 assert.match(s.root.innerHTML,/>SERIES<[^]*>FOLLOW</);
 assert.doesNotMatch(s.root.innerHTML,/data-id="shelf:TV"|\+ Category|\+ List/);
 s.controller.navigate('log');
 assert.match(s.url(),/tab=log&category=shelf%3ATV/);
 assert.match(s.root.innerHTML,/>A1</);assert.doesNotMatch(s.root.innerHTML,/>A2</);
 const reopened=surface('cinema',projects,null,s.url());
 assert.match(reopened.nav.innerHTML,/data-ma-tab="log" class="active"/);
 assert.match(reopened.root.innerHTML,/data-id="shelf:TV"/);
 s.controller.navigate('queue','shelf:TV');assert.equal(s.url(),'https://unit.test/cinema.html?tab=list');
 assert.equal(s.writes.length,0,'view navigation/folding is not stored as shared data');
});

test('activity basic information and separate folded memory persist without writing title lists',async()=>{
 const s=surface('reading');
 s.controller.navigate('event');
 s.dispatch('new-category');await s.submit({name:'签名会'});
 const category=s.meta().eventCategories.at(-1).id;
 s.dispatch('new-event');await s.submit({name:'Author signing',date:'2026-11-30',place:'Osaka',ticket:'無料'});
 const event=s.meta().events[0];assert.equal(event.categoryId,category);assert.equal(event.ticket,'無料');assert.equal(event.notes,'');
 assert.match(s.root.innerHTML,/Author signing/);assert.match(s.root.innerHTML,/RECORD &amp; MEMORY/);
 s.dispatch('toggle-memory',event.id);s.dispatch('edit-memory',event.id);await s.submit({notes:'Memory text'});
 assert.equal(s.meta().events[0].notes,'Memory text');assert.match(s.root.innerHTML,/Memory text/);
 const reopened=surface('reading',[],s.meta(),s.url());
 assert.match(reopened.root.innerHTML,/Author signing/);
 assert.ok(s.writes.every(key=>key==='reading_archive_v1'));
});

test('ALL is pinned in Cinema Watched, and old Continue links open the unified List',()=>{
 const old=surface('cinema',projects,null,'https://unit.test/cinema.html?tab=watch&category=all');
 assert.match(old.root.innerHTML,/class="active ma-category ma-pinned-category" data-ma-action="category" data-id="all" aria-pressed="true"/);
 assert.equal(new URL(old.url()).searchParams.get('category'),'all');
 assert.match(old.nav.innerHTML,/data-ma-tab="log" class="active"/);
 assert.doesNotMatch(old.root.innerHTML,/data-id="follow"|data-id="continue"/);
 const previousList=surface('cinema',projects,null,'https://unit.test/cinema.html?tab=watch&category=continue');
 assert.equal(previousList.url(),'https://unit.test/cinema.html?tab=list');
 assert.match(previousList.root.innerHTML,/>LIST<[^]*>Series</);
 assert.doesNotMatch(previousList.root.innerHTML,/data-id="follow"|data-id="all"|data-id="continue"/);
 assert.equal(old.writes.length,0);
 const ungrouped={id:'un',name:'Loose titles',items:[{id:'u1',name:'Pending',collected:false},{id:'u2',name:'Done',collected:true}]};
 const book=surface('reading',[ungrouped]);
 assert.match(book.root.innerHTML,/data-id="unsorted"/);
 assert.doesNotMatch(book.root.innerHTML,/data-id="all"/);
 book.dispatch('toggle-project','un');assert.match(book.root.innerHTML,/>Done</);assert.match(book.root.innerHTML,/>Pending</);
 book.controller.navigate('queue','unsorted');
 assert.match(book.nav.innerHTML,/data-ma-tab="log" class="active"/);
 assert.match(book.root.innerHTML,/>Pending</);assert.match(book.root.innerHTML,/>Done</);
 assert.deepEqual(groups([ungrouped],'queue','').length,0);
 const empty=surface('reading');assert.doesNotMatch(empty.root.innerHTML,/class="(?:active )?ma-category"/);
 assert.match(empty.root.innerHTML,/\+ Category/);
 empty.controller.navigate('queue');assert.match(empty.root.innerHTML,/>FOLLOW<[^]*>CONTINUE</);
 assert.doesNotMatch(empty.root.innerHTML,/\+ Category|\+ List/);
});

test('Cinema event sections open independently and purchases are editable without changing viewing records',async()=>{
 const data=[{id:'fest-list',name:'Festival',shelf:'Films',items:[
   {id:'first',name:'First screening',collected:true,viewingEvents:['fest']},
   {id:'second',name:'Second screening',collected:true,viewingEvents:['fest']}
 ]}];
 const before=structuredClone(data);
 const metadata={events:[{id:'fest',categoryId:'default',name:'Festival event',notes:'Travel notes'}]};
 const s=surface('cinema',data,metadata,'https://unit.test/cinema.html?tab=event');
 s.dispatch('toggle-event','fest');
 assert.match(s.root.innerHTML,/>WATCHED<\/button>[\s\S]*>SHOPPING<\/button>[\s\S]*>RECORD &amp; MEMORY<\/button>/);
 assert.doesNotMatch(s.root.innerHTML,/First screening|Second screening|Travel notes/);
 s.dispatch('toggle-event-section','fest','watched');
 assert.match(s.root.innerHTML,/First screening[\s\S]*Second screening/);
 assert.doesNotMatch(s.root.innerHTML,/Travel notes/);
 s.dispatch('toggle-event-section','fest','memory');
 assert.match(s.root.innerHTML,/Travel notes/);

 s.dispatch('add-purchase','fest');
 const file=s.dialog().querySelector('.ma-image-input');
 file.files=[{data:'data:image/png;base64,AA=='}];
 await file.onchange();
 await s.submit({name:'Program booklet',price:'1500',note:'Front cover'});
 const purchase=s.meta().events[0].purchases[0];
 assert.equal(purchase.image,'data:image/png;base64,AA==');
 assert.match(s.root.innerHTML,/Program booklet[\s\S]*¥1,500/);
 assert.match(s.root.innerHTML,/First screening[\s\S]*Second screening/);
 assert.deepEqual(s.controller.readFolds(),{expanded:['event:fest','event-watched:fest','event-shopping:fest'],memory:['fest']});
 s.dispatch('toggle-event-section','fest','watched');
 assert.doesNotMatch(s.root.innerHTML,/First screening/);
 assert.match(s.root.innerHTML,/Program booklet[\s\S]*Travel notes/);

 s.dispatch('edit-purchase','fest',purchase.id);
 const remote=s.meta();
 remote.events[0].notes='Updated travel note';
 s.storage.setItem('cinema_archive_v1',JSON.stringify(remote));
 await s.submit({name:'Film program',price:'1800',note:'New notes'});
 assert.equal(s.meta().events[0].notes,'Updated travel note');
 assert.deepEqual(s.meta().events[0].purchases,[{...purchase,name:'Film program',price:'1800',note:'New notes'}]);
 s.dispatch('edit-purchase','fest',purchase.id);
 const remove=s.dialog().querySelector('.ma-delete');
 remove.onclick();remove.onclick();
 assert.deepEqual(s.meta().events[0].purchases,[]);
 assert.deepEqual(data,before);
 assert.ok(s.writes.every(key=>key==='cinema_archive_v1'));
});

test('watched title cards show release dates and leave viewing dates in the timeline',()=>{
 const data=[{id:'list',name:'Film shelf',shelf:'Films',items:[
   {id:'film',name:'Film',collected:true,collectedDate:'2026-12-12',releaseDate:'2025-04-12'}
 ]}];
 const s=surface('cinema',data,null,'https://unit.test/cinema.html?tab=log');
 s.dispatch('toggle-project','list');
 assert.match(s.root.innerHTML,/<strong>Film<\/strong><small>2025-04-12<\/small>/);
 assert.doesNotMatch(s.root.innerHTML,/2026-12-12/);
 s.dispatch('category','all');
 assert.match(s.root.innerHTML,/<time datetime="2026-12-12">2026.12.12<\/time>/);
 assert.doesNotMatch(s.root.innerHTML,/2025-04-12/);
});

test('Watched ALL presents individual viewing dates newest first and includes approximate and undated records',()=>{
 const data=[{id:'shows',name:'Series shelf',shelf:'TV',items:[
   {id:'s1',name:'Example S1',collected:true,collectedDate:'2026-12-09'},
   {id:'s2',name:'Example S2',collected:true,collectedDate:'2026-12-12',rating:'love'},
   {id:'month',name:'Month-only record',collected:true,collectedDate:'2026-12',series:{title:'Month-only record',number:3}},
   {id:'pending',name:'On the list',collected:false,collectedDate:'2026-12-31'}
 ]},{id:'films',name:'Film shelf',shelf:'Films',items:[
   {id:'new',name:'Same-day film',collected:true,collectedDate:'2026-12-12'},
   {id:'old',name:'Old date film',collected:true,collectedDate:'2026-11-02'},
   {id:'none',name:'Undated film',collected:true}
 ]}];
 const s=surface('cinema',data,null,'https://unit.test/cinema.html?tab=log',require('../cinema-series.js'));
 assert.match(s.root.innerHTML,/>ALL<\/button>[\s\S]*>TV<\/button>/);
 assert.match(s.root.innerHTML,/data-id="shelf:TV"[^>]*aria-pressed="true"/);
 s.dispatch('category','all');
 const html=s.root.innerHTML;
 assert.match(html,/Example S2[\s\S]*Same-day film[\s\S]*Example S1[\s\S]*Month-only record[\s\S]*Old date film[\s\S]*Undated film/);
 assert.equal((html.match(/datetime="2026-12-12"/g)||[]).length,1);
 assert.match(html,/<time datetime="2026-12">≈ 2026.12<\/time>/);
 assert.match(html,/<strong>Month-only record<\/strong><small>Season 3<\/small>/);
 assert.doesNotMatch(html,/class="project-row|On the list/);
 assert.match(html,/data-id="shows" data-index="1" data-rating="love" aria-pressed="true"/);
 s.dispatch('open-title','shows','1');assert.deepEqual(s.actions.at(-1),['open-title','shows',1]);
 assert.equal(new URL(s.url()).searchParams.get('category'),'all');
 assert.deepEqual(s.writes,[]);
});

test('episode progress supports optional total and paused state without implicitly completing a title',()=>{
 assert.deepEqual(makeProgress({episode:'04',total:'12',paused:'1'}),{episode:4,total:12,paused:true});
 assert.deepEqual(makeProgress({episode:'0',total:'',paused:false}),{episode:0,total:null,paused:false});
 assert.equal(progressText({episode:4,total:12,paused:true}),'EP 04 / 12');
 assert.equal(progressText({episode:10,total:null,paused:false}),'EP 10');
 assert.throws(()=>makeProgress({episode:'',total:''}),/集数/);
 for(const value of ['-1','2.5','Infinity','1e2','10000'])assert.throws(()=>makeProgress({episode:value}),/集数/);
 assert.throws(()=>makeProgress({episode:7,total:6}),/总集数/);
 assert.equal(readProgress({episode:-1}),null);
 const p=JSON.parse(JSON.stringify(projects)),item=p[0].items[1];
 item.watchProgress=makeProgress({episode:12,total:12,paused:true});
 assert.equal(item.collected,false);assert.equal(progressRows(p).length,1);assert.equal(progressRows(p)[0].item,item);
 item.collected=true;assert.equal(progressRows(p).length,0);assert.equal(item.watchProgress.episode,12);
 item.collected=false;assert.equal(progressRows(p)[0].progress.paused,true);
});

test('an explicit episode count in duration is used when a saved total is absent',()=>{
 assert.deepEqual(episodeProgress({duration:'S1 · 8集（官方）'}),{episode:0,total:8,paused:false});
 assert.equal(episodeProgress({duration:'全6話',watchProgress:{episode:3,total:null,paused:true}}).total,6);
 assert.equal(episodeProgress({duration:'8 episodes',watchProgress:{episode:2,total:10}}).total,10);
 assert.equal(episodeProgress({duration:'3集',watchProgress:{episode:5,total:null}}).total,null);
 for(const duration of ['48 min','第8集','1–8集','8集 · 10集'])assert.equal(episodeProgress({duration}).total,null);
});

test('episode editing is available from details and List shows progress for paused titles',async()=>{
 const seed=JSON.parse(JSON.stringify(projects)),s=surface('cinema',seed,null,'https://unit.test/cinema.html?tab=list&category=shelf%3ATV');
 s.dispatch('toggle-project','series');
 assert.match(s.root.innerHTML,/data-ma-action="add-episode" data-id="series" data-index="1"/);
 assert.doesNotMatch(s.root.innerHTML,/data-ma-action="edit-progress"|EP \+/);
 s.controller.editProgress('series',1);
 assert.ok(s.dialog().open);
 await s.submit({episode:'4',total:'12',paused:'1'});
 assert.deepEqual(seed[0].items[1].watchProgress,{episode:4,total:12,paused:true});
 assert.match(s.root.innerHTML,/A2 · 4 of 12 episodes watched · On hold/);
 assert.equal(seed[0].items[1].collected,false);assert.equal(seed[0].items[1].note,'keep note');
 assert.equal((s.root.innerHTML.match(/<strong>A2<\/strong>/g)||[]).length,1);
 assert.doesNotMatch(s.root.innerHTML,/<strong>A1<\/strong>/);
 assert.match(s.root.innerHTML,/<strong>Title 3<\/strong>/);
 s.controller.editProgress('series',1);await s.submit({episode:'5',total:'12',paused:'0'});
 assert.match(s.root.innerHTML,/A2 · 5 of 12 episodes watched/);assert.doesNotMatch(s.root.innerHTML,/On hold/);
 const reopened=surface('cinema',seed,null,s.url());
 reopened.dispatch('toggle-project','series');
 assert.match(reopened.root.innerHTML,/A2 · 5 of 12 episodes watched/);
 seed[0].items[1].collected=true;s.controller.render();assert.doesNotMatch(s.root.innerHTML,/A2 · 5 of 12/);
 assert.equal(seed[0].items[1].watchProgress.episode,5);
 assert.ok(s.writes.every(key=>key==='cinema_db'));
});


test('the complete underlying collection retains every title, section, poster, note and check-in identity',()=>{
 const before=JSON.stringify(projects),lists=groups(projects,'list');
 assert.deepEqual(lists.map(g=>g.project.id),['empty','series','completed']);
 const series=lists.find(g=>g.project.id==='series');
 assert.equal(series.done,2);assert.equal(series.total,4);
 assert.deepEqual(series.rows.map(r=>[r.item.id,r.index,r.section.name]),[['watched',0,'A'],['pending',1,'A'],['placeholder',2,'B'],['last',3,'B']]);
 assert.equal(series.rows[0].item,projects[0].items[0]);
 assert.equal(JSON.stringify(projects),before);
});
test('checking in moves a title to Watched and the last check-in hides the finished list',()=>{
 const seed=JSON.parse(JSON.stringify(projects));
 const s=surface('cinema',seed,null,'https://unit.test/cinema.html?tab=log&category=shelf%3ATV');
 s.dispatch('toggle-project','series');
 const rowOrder=()=>Array.from(s.root.innerHTML.matchAll(/data-ma-action="open-title" data-id="series" data-index="(\d+)"/g),m=>m[1]);
 assert.deepEqual(rowOrder(),['0','3']);
 s.controller.navigate('queue','shelf:TV');s.dispatch('toggle-project','series');
 assert.deepEqual(rowOrder(),['1','2']);
 const item=seed[0].items[1];item.collected=true;item.collectedDate='2026-12-01';item.rating='love';
 s.controller.render();
 assert.deepEqual(rowOrder(),['2']);
 assert.match(s.root.innerHTML,/>3 \/ 4<\/span><progress value="3" max="4"/);
 s.controller.navigate('log','shelf:TV');
 assert.deepEqual(rowOrder(),['0','1','3']);
 assert.doesNotMatch(s.root.innerHTML,/2026-12-01/);assert.match(s.root.innerHTML,/data-rating="love"/);
 assert.equal((s.root.innerHTML.match(/class="ma-rating-options"/g)||[]).length,3);
 assert.match(s.root.innerHTML,/data-index="1" data-rating="love" aria-pressed="true"/);
 seed[0].items[2].collected=true;
 s.controller.navigate('queue');
 assert.doesNotMatch(s.root.innerHTML,/data-ma-action="toggle-project"/);
 assert.match(s.root.innerHTML,/暂无待看片目/);
 s.controller.navigate('log','shelf:TV');assert.deepEqual(rowOrder(),['0','1','2','3']);
 item.collected=false;
 s.controller.navigate('queue');assert.deepEqual(rowOrder(),['1']);
 assert.match(s.root.innerHTML,/>3 \/ 4<\/span><progress value="3" max="4"/);
 assert.equal(s.writes.length,0);
});
test('empty Cinema lists remain accessible by category and legacy shelf links retain the custom heading',()=>{
 const archive=metadata({shelves:['TV','Film'],headings:{'queue:shelf:TV':'My TV lists'}});
 const legacy=surface('cinema',projects,archive,'https://unit.test/cinema.html?tab=watch&category=shelf%3ATV');
 assert.match(legacy.nav.innerHTML,/data-ma-tab="log" class="active"/);
 assert.match(legacy.root.innerHTML,/My TV lists/);
 assert.match(legacy.url(),/tab=log&category=shelf%3ATV/);
 legacy.controller.afterNewProject('Film');
 assert.match(legacy.root.innerHTML,/>New</);assert.match(legacy.root.innerHTML,/>Completed</);
 legacy.dispatch('toggle-project','empty');
 assert.match(legacy.root.innerHTML,/data-ma-action="add-title" data-id="empty"/);
 legacy.dispatch('new-project');assert.deepEqual(legacy.actions.at(-1),['add-project','Film']);
 assert.equal(legacy.writes.length,0);
});


test('BOOK uses the same full LIST, counts and fixed tracking tabs with no ordinary unread shelf split',()=>{
 const seed=JSON.parse(JSON.stringify(projects)),book=surface('reading',seed,null,'https://unit.test/reading.html?tab=stock&category=shelf%3ATV');
 assert.match(book.nav.innerHTML,/>EVENT<\/button>[\s\S]*>READ<\/button>[\s\S]*>LIST<\/button>/);
 assert.match(book.nav.innerHTML,/data-ma-tab="log" class="active"/);
 assert.match(book.url(),/tab=log&category=shelf%3ATV/);
 book.dispatch('toggle-project','series');
 assert.match(book.root.innerHTML,/2 \/ 4/);assert.match(book.root.innerHTML,/2 LEFT/);
 for(const title of ['A1','A2','Title 3','B2'])assert.ok(book.root.innerHTML.includes('<strong>'+title+'</strong>'));
 assert.equal((book.root.innerHTML.match(/aria-label="Read"/g)||[]).length,2);
 assert.equal((book.root.innerHTML.match(/aria-label="Unread"/g)||[]).length,2);
 book.controller.navigate('queue');assert.match(book.root.innerHTML,/data-id="continue"/);
 assert.doesNotMatch(book.root.innerHTML,/data-id="shelf:TV"|\+ Category|\+ List|<strong>A2<\/strong>/);
 book.controller.navigate('log');assert.match(book.root.innerHTML,/>A2</);
 seed[0].items[1].collected=true;book.controller.render();
 assert.match(book.root.innerHTML,/>A2</);assert.match(book.root.innerHTML,/3 \/ 4/);assert.match(book.root.innerHTML,/1 LEFT/);
 book.controller.afterNewProject('Film');book.dispatch('toggle-project','empty');
 assert.match(book.root.innerHTML,/data-ma-action="add-title" data-id="empty"/);
 assert.equal(book.writes.length,0);
});
test('reading progress is explicit, supports optional total and paused state, and never marks a book read',()=>{
 assert.deepEqual(makeReadingProgress({page:'0042',total:'280',paused:'1'}),{page:42,total:280,paused:true});
 assert.deepEqual(makeReadingProgress({page:'0',total:'',paused:false}),{page:0,total:null,paused:false});
 assert.equal(readingProgressText({page:42,total:280,paused:true}),'P. 42 / 280');
 assert.equal(readingProgressText({page:12,total:null}),'P. 12');
 for(const value of ['', '-1','2.5','100000'])assert.throws(()=>makeReadingProgress({page:value}),/页码/);
 assert.throws(()=>makeReadingProgress({page:10,total:9}),/总页数/);
 assert.equal(readReadingProgress({page:-1}),null);
 const seed=JSON.parse(JSON.stringify(projects)),item=seed[0].items[1];
 item.readingProgress=makeReadingProgress({page:280,total:280,paused:true});item.readingFollow=true;
 assert.equal(item.collected,false);
 assert.equal(progressRows(seed,'reading').length,1);assert.equal(readingFollowRows(seed).length,1);
 assert.equal(progressRows(seed).length,0,'Cinema episode progress uses its own field');
 item.collected=true;
 assert.equal(progressRows(seed,'reading').length,0);assert.equal(readingFollowRows(seed).length,0);
 assert.ok(groups(seed,'list').some(group=>group.rows.some(row=>row.item===item)));
});
test('BOOK CONTINUE and FOLLOW are independent projections and page progress saves from the full list',async()=>{
 const seed=JSON.parse(JSON.stringify(projects));seed[0].items[2].readingFollow=true;
 const book=surface('reading',seed,null,'https://unit.test/reading.html?tab=log&category=shelf%3ATV');
 book.dispatch('toggle-project','series');
 assert.match(book.root.innerHTML,/data-ma-action="edit-progress" data-id="series" data-index="1"/);
 book.dispatch('edit-progress','series','1');assert.ok(book.dialog().open);
 await book.submit({page:'42',total:'280',paused:'1'});
 assert.deepEqual(seed[0].items[1].readingProgress,{page:42,total:280,paused:true});
 assert.equal(seed[0].items[1].collected,false);assert.equal(seed[0].items[1].note,'keep note');
 assert.match(book.root.innerHTML,/P\. 42 \/ 280/);assert.match(book.root.innerHTML,/ON HOLD/);
 book.controller.navigate('queue','continue');
 assert.match(book.root.innerHTML,/>A2</);assert.doesNotMatch(book.root.innerHTML,/>Title 3<|>A1</);
 book.controller.navigate('queue','follow');
 assert.match(book.root.innerHTML,/>Title 3</);assert.doesNotMatch(book.root.innerHTML,/>A2<|>A1</);
 const reopened=surface('reading',seed,null,book.url());assert.match(reopened.root.innerHTML,/>Title 3</);
 seed[0].items[2].collected=true;book.controller.render();assert.doesNotMatch(book.root.innerHTML,/>Title 3</);
 book.controller.navigate('log');assert.match(book.root.innerHTML,/>Title 3</);
 assert.ok(book.writes.every(key=>key==='reading_db'));
});
test('reading tracking writes merge only the selected field against the newest data and reject stale or ambiguous records',()=>{
 const original=JSON.parse(JSON.stringify(projects)),ref=readingRef(original[0],1),latest=JSON.parse(JSON.stringify(original));
 const stored=latest[0].items[1];stored.note='new note on another device';latest[0].items.reverse();
 const result=updateReadingTracking(latest,ref,'readingProgress','null',{page:25,total:120,paused:true});
 const changed=result.projects[0].items[result.index];
 assert.equal(changed.id,'pending');assert.equal(changed.note,'new note on another device');
 assert.deepEqual(changed.readingProgress,{page:25,total:120,paused:true});
 assert.equal(stored.readingProgress,undefined);assert.equal(original[0].items[1].readingProgress,undefined);
 assert.throws(()=>updateReadingTracking(result.projects,ref,'readingProgress','null',{page:30}),/其他设备/);
 const followed=updateReadingTracking(result.projects,ref,'readingFollow','false',true);
 assert.equal(followed.projects[0].items[followed.index].readingFollow,true);
 assert.deepEqual(followed.projects[0].items[followed.index].readingProgress,changed.readingProgress);
 const ambiguous=[{id:'old',items:[{name:'same'},{name:'same'}]}];
 assert.throws(()=>updateReadingTracking(ambiguous,readingRef(ambiguous[0],0),'readingFollow','false',true),/重新打开/);
});
test('the actual Book tracking handler uses fresh localStorage and keeps legacy list content',()=>{
 const html=fs.readFileSync(path.join(root,'reading.html'),'utf8'),model=require('../archive-media.js');
 const start=html.indexOf('function renderReadingTracking(item)'),end=html.indexOf('function openItem(idx)',start);
 assert.ok(start>=0&&end>start);
 const source=html.slice(start,end);
 const cached=JSON.parse(JSON.stringify(projects)),latest=JSON.parse(JSON.stringify(projects));
 latest[0].items[1].note='remote note';
 const writes=[];let persisted=latest;
 const storage={getItem:()=>JSON.stringify(persisted),setItem:(key,value)=>{persisted=JSON.parse(value);writes.push({key,data:persisted});}};
 const api=new Function('ArchiveMedia','window','localStorage','document','initial',
   'const SK="reading_db";let projects=initial,curProjectId="series",curItemIdx=1;const getProject=id=>projects.find(p=>p.id===id);const esc=s=>String(s);function showToast(message){throw Error(message)}function archiveHomeActive(){return false;}'+source+';return {commitReadingProgress,renderReadingTracking,toggleCurrentReadingFollow,getProjects:()=>projects};'
 )(model,{ArchiveMedia:model},storage,{getElementById:()=>({classList:{contains:()=>false}})},cached);
 api.commitReadingProgress(readingRef(cached[0],1),'null',{page:10,total:50,paused:false});
 assert.equal(writes[0].key,'reading_db');assert.equal(writes[0].data[0].items[1].note,'remote note');
 assert.deepEqual(writes[0].data[0].items[1].readingProgress,{page:10,total:50,paused:false});
 assert.match(api.renderReadingTracking(api.getProjects()[0].items[1]),/P\. 10 \/ 50/);assert.match(api.renderReadingTracking(api.getProjects()[0].items[1]),/\+ Follow/);
 api.toggleCurrentReadingFollow();
 assert.equal(persisted[0].items[1].readingFollow,true);assert.equal(persisted[0].items[1].note,'remote note');
 assert.equal(persisted[0].items[1].readingProgress.page,10);assert.match(api.renderReadingTracking(api.getProjects()[0].items[1]),/Following/);
 api.toggleCurrentReadingFollow();assert.equal(persisted[0].items[1].readingFollow,undefined);
 assert.match(html,/progressRef:\(project,index\)=>ArchiveMedia\.readingRef\(project,index\),\s*saveProgress:commitReadingProgress/);
 assert.match(html,/item\.readingProgress\|\|item\.readingFollow===true/);
});

test('Book and Cinema columns open inline, hide only the default all heading, keep the rule and +, and double-click edits the list',()=>{
  for(const kind of ['cinema','reading']){
    const data=[{id:'series',name:'Series',shelf:'TV',sections:[{name:'all',count:1},{name:'Specials',count:1}],items:[{id:'a',name:'One',collected:false},{id:'b',name:'Two',collected:true}]}];
    const v=surface(kind,data,null,'https://unit.test/'+kind+'.html?tab=log&category=shelf%3ATV');
    v.dispatch('toggle-project','series',undefined,{timeStamp:1000});
    assert.match(v.root.innerHTML,/class="ma-child-list"><div class="ma-tools ma-column-actions"><button[^>]*data-ma-action="add-title"/);
    assert.doesNotMatch(v.root.innerHTML,/class="ma-section-label">all<\/div>/i);
    assert.doesNotMatch(v.root.innerHTML,/data-ma-action="manage-project"|⋯/);
    assert.match(v.root.innerHTML,/class="ma-section-label">Specials<\/div>/);
    if(kind==='cinema')assert.doesNotMatch(v.root.innerHTML,/<strong>One<\/strong>/);
    else assert.match(v.root.innerHTML,/<strong>One<\/strong>[\s\S]*<strong>Two<\/strong>/);
    v.dispatch('toggle-project','series',undefined,{timeStamp:1200});
    assert.deepEqual(v.actions.at(-1),['manage-project','series']);
    assert.doesNotMatch(v.root.innerHTML,/ma-child-list/,'double-click preserves the previous folded state');
    v.dispatch('toggle-project','series',undefined,{timeStamp:2100});
    v.dispatch('open-title','series','1');assert.deepEqual(v.actions.at(-1),['open-title','series',1]);
    assert.equal(v.writes.length,0);
    const html=fs.readFileSync(path.join(root,kind+'.html'),'utf8');
    assert.match(html,/manageProject:openArchiveProjectEditor/);
    if(kind==='cinema'){
      assert.match(html,/openTitle:openArchiveTitle,/);
      assert.match(html,/id="cinemaSeasonRecord"/);
    }else{
      assert.match(html,/openTitle:openArchiveTitleEditor/);
      assert.match(html,/id="archiveTitleTools"/);
    }
  }
  const css=fs.readFileSync(path.join(root,'archive-media.css'),'utf8');
  assert.match(css,/\.ma-child-list\{border-left:1px solid var\(--ma-rule\)/);
});

test('a series appears once in its list while a tracked season keeps its exact progress entry',()=>{
  const items=[{id:'first',name:'案件 第一季',collected:true},
    {id:'movie',name:'A film',collected:true},
    {id:'second',name:'案件 S2',watchProgress:{episode:2,total:8}}];
  const source=[{id:'p',name:'TV',shelf:'Drama',items}];
  const v=surface('cinema',source,null,'https://unit.test/cinema.html',require('../cinema-series.js'));
  v.dispatch('toggle-project','p');
  assert.equal((v.root.innerHTML.match(/data-ma-action="open-title"/g)||[]).length,2);
  assert.match(v.root.innerHTML,/<strong>案件<\/strong>/);
  assert.match(v.root.innerHTML,/data-ma-action="rate-title" data-id="p" data-index="0"/);
  v.controller.navigate('queue','shelf:Drama');
  v.dispatch('toggle-project','p');
  assert.match(v.root.innerHTML,/>2 \/ 3<\/span><progress value="2" max="3"/);
  assert.match(v.root.innerHTML,/data-ma-action="open-title" data-id="p" data-index="2"/);
  assert.match(v.root.innerHTML,/data-ma-action="add-episode" data-id="p" data-index="2"/);
  const result=require('../archive-media.js').reorderTitles(source,'p',0,1,JSON.stringify(items),[0,2]);
  assert.deepEqual(result[0].items.map(item=>item.id),['movie','first','second']);
  assert.match(v.root.innerHTML,/<strong>案件<\/strong>/);
  assert.match(v.root.innerHTML,/<small>Season 2<\/small>/);
  assert.match(v.root.innerHTML,/案件 S2 · 2 of 8 episodes watched/);
  v.dispatch('open-title','p','2');assert.deepEqual(v.actions.at(-1),['open-title','p',2]);
  assert.equal(v.writes.length,0);
});

test('Favorites groups manual interests and active next-season plans by series without writing to storage',()=>{
  const model=require('../cinema-series.js');
  const items=[
    {id:'s1',name:'Case S1',collected:true,nextSeason:{title:'Case S2',precision:'year',value:'2027',linkedItemId:'s2'}},
    {id:'s2',name:'Case S2',collected:false},
    {id:'film',name:'A film',series:false,collected:true},
    {id:'other',name:'Other title',collected:true}
  ];
  const lists=[{id:'p',name:'Drama',shelf:'TV',items}];
  const groups=model.index(lists);
  let favorites=model.updateFavorite([],groups.get(items[1]),{reasons:['au'],note:'A story idea'});
  favorites=model.updateFavorite(favorites,groups.get(items[2]),{reasons:['remake'],note:''});
  const view=surface('cinema',lists,{favorites},'https://unit.test/cinema.html?tab=favorites',model);
  assert.match(view.nav.innerHTML,/data-ma-tab="favorites" class="active"/);
  assert.equal((view.root.innerHTML.match(/<strong>Case<\/strong>/g)||[]).length,1);
  assert.match(view.root.innerHTML,/Follow · AU/);
  assert.match(view.root.innerHTML,/A story idea/);
  assert.match(view.root.innerHTML,/A film[\s\S]*Remake/);
  assert.doesNotMatch(view.root.innerHTML,/Other title/);
  assert.deepEqual(view.writes,[]);
  const legacy=surface('cinema',lists,{favorites},'https://unit.test/cinema.html?tab=watch&category=follow',model);
  assert.match(legacy.url(),/tab=favorites&category=follow/);
  assert.match(legacy.root.innerHTML,/archiveFollowList/);
});

test('editing a series cover updates its archive thumbnail and preserves the original seasons and events',async()=>{
  const model=require('../cinema-series.js');
  const items=[{id:'s1',name:'案件 S1',img:'https://example.test/s1.jpg',collected:true,checkinNote:'S1 review'},
    {id:'s2',name:'案件 S2',img:'https://example.test/s2.jpg',watchProgress:{episode:2,total:8}}];
  const source=[{id:'p',name:'TV',shelf:'Drama',items}];
  const before=JSON.stringify(source),event={id:'e',name:'Screening',poster:'https://example.test/event.jpg'};
  const v=surface('cinema',source,{events:[event]},'https://unit.test/cinema.html',model);
  v.dispatch('toggle-project','p');
  v.controller.editSeries('p',0);
  assert.match(v.dialog().html,/src="https:\/\/example\.test\/s1\.jpg"/);
  const file=v.dialog().querySelector('.ma-image-input');
  file.files=[{data:'data:image/png;base64,AA=='}];
  await file.onchange();
  await v.submit({seriesName:'案件合集'});
  assert.match(v.root.innerHTML,/data:image\/png;base64,AA==/);
  assert.match(v.root.innerHTML,/<strong>案件合集<\/strong>/);
  assert.deepEqual(v.meta().events,[event]);
  assert.equal(JSON.stringify(source),before);
  assert.deepEqual(v.writes,['cinema_archive_v1']);

  source[0].items.shift();
  v.controller.navigate('queue','shelf:Drama');v.dispatch('toggle-project','p');
  assert.match(v.root.innerHTML,/data:image\/png;base64,AA==/,'the custom cover survives removal of the original lead season');
  v.controller.editSeries('p',0);
  v.dialog().querySelector('.ma-image-clear').onclick();
  await v.submit({seriesName:'案件合集'});
  assert.match(v.root.innerHTML,/src="https:\/\/example\.test\/s2\.jpg"/);
  assert.equal(source[0].items[0].img,'https://example.test/s2.jpg');
});

test('long-press reorders watched titles without opening an editor and keeps sections and records',async()=>{
 const data=[{id:'p',name:'List',shelf:'TV',sections:[{name:'all',count:2},{name:'S2',count:1}],items:[{id:'a',name:'A',collected:true,checkinNote:'Keep'},{id:'b',name:'B',collected:true,watchProgress:{episode:3,total:5,paused:true}},{id:'c',name:'C',collected:true}]}];
 const v=surface('cinema',data,null,'https://unit.test/cinema.html?tab=log&category=shelf%3ATV');
 v.dispatch('toggle-project','p');
 const target=v.targetFor('open-title','p','0'),destination=v.targetFor('open-title','p','2');
 v.gesture('pointerdown',target,{button:0,pointerType:'mouse',pointerId:1,clientX:20,clientY:20});
 await new Promise(resolve=>setTimeout(resolve,450));
 v.dropOn(destination);v.gesture('pointermove',target,{pointerId:1,clientX:20,clientY:200,cancelable:true});
 v.gesture('pointerup',target,{pointerId:1});
 assert.deepEqual(v.actions.at(-1),['move-title','p',0,2]);
 assert.deepEqual(data[0].items.map(item=>item.id),['b','c','a']);
 assert.deepEqual(data[0].sections.map(s=>s.count),[1,2]);
 assert.equal(data[0].items[2].checkinNote,'Keep');assert.equal(data[0].items[0].watchProgress.episode,3);
 v.dispatch('open-title','p','2');assert.deepEqual(v.actions.at(-1),['move-title','p',0,2],'release click is not an edit');
 v.gesture('pointerdown',destination,{button:0,pointerType:'mouse',pointerId:2,clientX:20,clientY:200});
 v.gesture('pointerup',destination,{pointerId:2});v.dispatch('open-title','p','2');assert.deepEqual(v.actions.at(-1),['open-title','p',2]);
 assert.throws(()=>require('../archive-media.js').reorderTitles(data,'p',0,1,'stale'),/更新/);
});

test('EVENT category arrangement persists, refreshes to the right tab, and reassigns legacy records when deleting',async()=>{
 const archive=metadata({eventCategories:[{id:'default',label:'LOG'},{id:'sign',label:'Signing'},{id:'premiere',label:'Premiere'}],
   events:[{id:'old',name:'Old event',notes:'Keep'},{id:'new',name:'New event',categoryId:'sign'}]});
 const s=surface('cinema',[],archive,'https://unit.test/cinema.html?tab=event');
 const press=async(action,id,pointerId)=>{
   const target=s.targetFor(action,id);
   s.gesture('pointerdown',target,{button:0,pointerType:'mouse',pointerId,clientX:20,clientY:20});
   await new Promise(resolve=>setTimeout(resolve,480));
   return target;
 };
 const tab=await press('category','default',1);
 s.gesture('pointermove',tab,{pointerId:1,clientX:145,clientY:20});
 s.gesture('pointerup',tab,{pointerId:1});
 assert.deepEqual(s.meta().eventCategories.map(c=>c.id),['sign','default','premiere']);
 assert.equal(s.meta().events[0].categoryId,'default');
 assert.equal(new URL(s.url()).searchParams.get('category'),'default');
 assert.match(s.root.innerHTML,/ma-categories arranging/);
 const blank=s.targetFor();
 s.gesture('pointerdown',blank,{button:0,pointerType:'mouse',pointerId:2});
 assert.equal(s.root.querySelector('.ma-categories').classList.contains('arranging'),false);
 const reopened=surface('cinema',[],s.meta(),'https://unit.test/cinema.html?tab=event');
 assert.match(reopened.root.innerHTML,/<button[^>]*class="active ma-category"[^>]*data-id="sign"/);

 const drag=await press('category','default',3);
 s.gesture('pointermove',drag,{pointerId:3,clientX:5,clientY:20});
 s.gesture('pointercancel',drag,{pointerId:3});
 assert.deepEqual(s.root.querySelector('.ma-categories').children.map(node=>node.dataset.maCategory),['sign','default','premiere']);
 assert.deepEqual(s.meta().eventCategories.map(c=>c.id),['sign','default','premiere']);
 const remove=s.targetFor('delete-category','default');
 s.gesture('pointerdown',remove,{button:0,pointerType:'mouse',pointerId:4});
 s.gesture('pointerup',remove,{pointerId:4});s.gesture('click',remove);
 assert.deepEqual(s.meta().eventCategories.map(c=>c.id),['sign','premiere']);
 assert.deepEqual(s.meta().events[0],{id:'old',name:'Old event',notes:'Keep',categoryId:'sign'});
 assert.equal(new URL(s.url()).searchParams.get('category'),null);
});

test('Cinema LIST reorders columns and category deletion removes empty lists while moving their populated neighbors',async()=>{
 const data=[{id:'a',name:'First',shelf:'TV',order:0,items:[{id:'watched',name:'A',collected:true}]},
   {id:'outside',name:'Other',shelf:'Film',order:1,items:[]},
   {id:'b',name:'Second',shelf:'TV',order:2,items:[{id:'paused',name:'B',collected:true,watchProgress:{episode:3,total:6,paused:true}}]},
   {id:'empty',name:'Empty with cover',shelf:'TV',order:3,icon:'cloud://fixture/cover',items:[]}];
 const s=surface('cinema',data,metadata({shelves:['Film','TV']}),'https://unit.test/cinema.html?tab=log&category=shelf%3ATV');
 const first=s.targetFor('toggle-project','a');
 s.gesture('pointerdown',first,{button:0,pointerType:'touch',pointerId:1,clientX:20,clientY:20});
 s.gesture('touchstart',first,{touches:[{identifier:1,clientX:20,clientY:20}]});
 await new Promise(resolve=>setTimeout(resolve,450));
 const latest=structuredClone(data);
 latest[2].items[0].note='Updated elsewhere';
 s.storage.setItem('cinema_db',JSON.stringify(latest));
 s.dropOn(s.targetFor('toggle-project','b'));
 const point={identifier:1,clientX:20,clientY:200};
 s.gesture('touchmove',first,{touches:[point],cancelable:true});
 s.gesture('touchend',first,{changedTouches:[point]});s.gesture('click',first);
 assert.deepEqual(groups(data,'list').map(group=>group.project.id),['b','outside','a','empty']);
 assert.equal(data[2].items[0].note,'Updated elsewhere');
 assert.match(s.root.innerHTML,/<strong>Second<\/strong>[\s\S]*<strong>First<\/strong>/);
 assert.doesNotMatch(s.root.innerHTML,/ma-child-list/);

 const tv=s.targetFor('category','shelf:TV');
 s.gesture('pointerdown',tv,{button:0,pointerType:'mouse',pointerId:2,clientX:100,clientY:20});
 await new Promise(resolve=>setTimeout(resolve,480));
 s.gesture('pointerup',tv,{pointerId:2});s.gesture('click',tv);
 const remove=s.targetFor('delete-category','shelf:TV');
 s.gesture('pointerdown',remove,{button:0,pointerType:'mouse',pointerId:3});
 s.gesture('pointerup',remove,{pointerId:3});s.gesture('click',remove);
 assert.deepEqual(s.meta().shelves,['Film']);
 assert.ok(data.every(list=>list.shelf==='Film'));
 assert.deepEqual(data.map(list=>list.id).sort(),['a','b','outside']);
 assert.match(s.confirmations[0],/1 个空片单会一起删除，2 个有片目的片单会移到「Film」/);
 assert.equal(data.find(list=>list.id==='a').items[0].collected,true);
 assert.deepEqual(data.find(list=>list.id==='b').items[0].watchProgress,{episode:3,total:6,paused:true});
 assert.match(s.url(),/category=shelf%3AFilm/);
});

test('the last Cinema category can be removed with its empty lists',async()=>{
 const data=[{id:'empty',name:'Empty',shelf:'TV',items:[]}];
 const s=surface('cinema',data,metadata({shelves:['TV']}),'https://unit.test/cinema.html?tab=log&category=shelf%3ATV');
 const category=s.targetFor('category','shelf:TV');
 s.gesture('pointerdown',category,{button:0,pointerType:'mouse',pointerId:1,clientX:20,clientY:20});
 await new Promise(resolve=>setTimeout(resolve,480));
 s.gesture('pointerup',category,{pointerId:1});s.gesture('click',category);
 assert.match(s.root.innerHTML,/data-ma-action="delete-category" data-id="shelf:TV"/);
 const remove=s.targetFor('delete-category','shelf:TV');
 s.gesture('pointerdown',remove,{button:0,pointerType:'mouse',pointerId:2});
 s.gesture('pointerup',remove,{pointerId:2});s.gesture('click',remove);
 assert.deepEqual(s.confirmations,['删除「TV」？1 个空片单会一起删除。']);
 assert.deepEqual(data,[]);
 assert.deepEqual(s.meta().shelves,[]);
 assert.equal(new URL(s.url()).searchParams.get('category'),'all');
 assert.match(s.root.innerHTML,/\+ Category/);
});
