const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {groups,metadata,defaults,shelves,eventRows,sectionAt,tabFrom,makeProgress,readProgress,progressText,progressRows}=require('../archive-media.js');
const root=path.join(__dirname,'..');

const projects=[
 {id:'series',name:'Series',shelf:'TV',order:1,icon:'cloud://cover',sections:[{name:'A',count:2},{name:'B',count:2}],
  items:[{id:'watched',name:'A1',collected:true,checkinNote:'keep review',checkinImg:'cloud://review',nextSeason:{title:'A2',linkedItemId:'pending'}},
   {id:'pending',name:'A2',collected:false,note:'keep note'},{id:'placeholder',name:'Title 3',collected:false},{id:'last',name:'B2',collected:true,rating:'love'}]},
 {id:'empty',name:'New',shelf:'Film',order:0,items:[]},
 {id:'completed',name:'Completed',shelf:'Film',order:2,items:[{id:'c',name:'C',collected:true,collectedDate:'2026-11-28'}]}
];

test('stock/watch list and log are complementary projections, retaining identity, order, sections and history',()=>{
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

test('when a title is checked in it moves to LOG without losing other fields',()=>{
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
  assert.match(html,new RegExp("const SK='"+key+"_db'"));
  assert.match(html,/ArchiveMedia\.mount/);
  assert.match(html,/archiveItemOrigin\?goHome:returnToDetail/);
  assert.match(html,/JSON\.stringify\(mediaArchive\?\{version:1,projects,archive:mediaArchive\.exportMetadata\(\)\}/);
 }
 const sync=fs.readFileSync(path.join(root,'cloud-sync.js'),'utf8');
 assert.match(sync,/'reading\.html': \['reading_db', 'reading_archive_v1'\]/);
 assert.match(sync,/'cinema\.html': \['cinema_db', 'cinema_archive_v1'\]/);
 const backup=fs.readFileSync(path.join(root,'backup.html'),'utf8');
 for(const key of ['reading_db','reading_archive_v1','cinema_db','cinema_archive_v1'])assert.ok(backup.includes("key:'"+key+"'"));
});

test('Archive vertical pairs retain Book above Cinema, Doll above Techo and Etc. above Fandom; media icons remain line icons',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const archive=html.split('<div class="entry-grid" data-section="collect">')[1].split('</div>\n</div>')[0];
 assert.deepEqual([...archive.matchAll(/data-entry-id="([^"]+)"/g)].map(m=>m[1]),['book','doll','collect-topic-2','cinema','techo','food-archive']);
 for(const key of ['book','cinema'])assert.match(archive,new RegExp('data-entry-id="'+key+'"><div class="entry-icon" data-icon="'+key+'-line"><svg[^>]+stroke="currentColor"'));
 assert.ok(html.includes("\"entry-icon\">'+shortcutIconMarkup(s)"));
 assert.match(html,/section==='collect'\?'entry_order_v6_':'entry_order_v3_'/);
 assert.match(html,/if\(first>second\)\{var other=saved\[first\];saved\[first\]=saved\[second\];saved\[second\]=other;\}/);
});

// Exercise the real shared renderer and event handlers, without a logged-in
// browser, live data, or a dependency on a platform-specific display server.
function surface(kind,seed=[],archive=null,url='https://unit.test/'+kind+'.html'){
  const writes=[],values=new Map(),actions=[],listeners={};
  if(archive)values.set(kind+'_archive_v1',JSON.stringify(archive));
  let current=new URL(url),dialog;
  const home={classList:{add(){}}};
  const win={get location(){return current;},history:{state:null,replaceState(_state,_title,url){current=new URL(url);}},requestAnimationFrame:fn=>fn(),scrollTo(){}};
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
  const doc={defaultView:win,createElement(){dialog=new FakeDialog();return dialog;},body:{append(){}}};
  const root={ownerDocument:doc,innerHTML:'',addEventListener(name,cb){listeners['root:'+name]=cb;},contains(){return true;},closest(){return home;},
   querySelector(selector){if(selector==='[data-ma-heading]')return {textContent:this.innerHTML.match(/data-ma-heading>([^<]*)</)?.[1]||''};return null;}};
  const nav={innerHTML:'',addEventListener(name,cb){listeners['nav:'+name]=cb;}};
  const storage={getItem:k=>values.get(k)??null,setItem(k,v){writes.push(k);values.set(k,v);}};
  const controller=require('../archive-media.js').mount({kind,storage,root,nav,getProjects:()=>seed,
    addProject:shelf=>actions.push(['add-project',shelf]),addTitle:id=>actions.push(['add-title',id]),
    manageProject:id=>actions.push(['manage-project',id]),openTitle:(id,i)=>actions.push(['open-title',id,i]),
    canToggleProject:()=>true,renderFollow:()=>actions.push(['follow']),saveProjects:()=>actions.push(['save-projects']),
    ...(kind==='cinema'?{
      progressRef:(project,index)=>({projectId:project.id,itemId:project.items[index].id}),
      saveProgress:(ref,before,record)=>{
        const item=seed.find(p=>p.id===ref.projectId)?.items.find(i=>i.id===ref.itemId);
        if(!item||item.collected||JSON.stringify(item.watchProgress??null)!==before)throw Error('changed');
        if(record===null)delete item.watchProgress;else item.watchProgress=record;
        storage.setItem('cinema_db',JSON.stringify(seed));
      }
    }:{})});
  const dispatch=(action,id,index)=>{const target={dataset:{maAction:action,id,index},closest(){return this;}};listeners['root:click']({target,detail:1});};
  const submit=async(fields)=>{for(const [name,value] of Object.entries(fields))dialog.form.elements[name].value=value;await dialog.form.onsubmit({preventDefault(){}});assert.equal(dialog.open,false,dialog.querySelector('.ma-error').textContent);};
  return {root,nav,controller,dispatch,submit,storage,writes,actions,dialog:()=>dialog,url:()=>current.href,meta:()=>JSON.parse(storage.getItem(kind+'_archive_v1'))};
}

test('the mounted surface unfolds the right original indices, routes to the title editor, and preserves refresh URL',()=>{
 const s=surface('cinema',projects,null,'https://unit.test/cinema.html?tab=log&category=shelf%3ATV');
 assert.match(s.nav.innerHTML,/EVENT[\s\S]*WATCH LIST[\s\S]*LOG/);
 assert.equal(s.writes.length,0);
 s.dispatch('toggle-project','series');
 assert.match(s.root.innerHTML,/A1/);assert.doesNotMatch(s.root.innerHTML,/>A2</);
 s.dispatch('open-title','series','0');
 assert.deepEqual(s.actions.at(-1),['open-title','series',0]);
 s.controller.navigate('queue','shelf:TV');
 s.dispatch('toggle-project','series');
 assert.match(s.root.innerHTML,/>A2</);assert.doesNotMatch(s.root.innerHTML,/>A1</);
 assert.match(s.url(),/tab=watch&category=shelf%3ATV/);
 const reopened=surface('cinema',projects,null,s.url());
 assert.match(reopened.nav.innerHTML,/data-ma-tab="queue" class="active"/);
 assert.match(reopened.root.innerHTML,/ma-category" data-ma-action="category" data-id="shelf:TV"/);
 s.controller.navigate('queue','follow');assert.equal(s.controller.isFollowing(),true);assert.deepEqual(s.actions.at(-1),['follow']);
 assert.match(s.root.innerHTML,/archiveFollowList/);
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

test('no aggregate ALL tag: old URLs select real categories; ungrouped data remain reachable',()=>{
 const old=surface('cinema',projects,null,'https://unit.test/cinema.html?tab=watch&category=all');
 assert.doesNotMatch(old.root.innerHTML,/data-id="all"/);
 assert.ok(new URL(old.url()).searchParams.get('category')?.startsWith('shelf:'));
 assert.match(old.root.innerHTML,/>FOLLOW<[^]*>CONTINUE</);
 assert.equal(old.writes.length,0);
 const ungrouped={id:'un',name:'Loose titles',items:[{id:'u1',name:'Pending',collected:false},{id:'u2',name:'Done',collected:true}]};
 const book=surface('reading',[ungrouped]);
 assert.match(book.root.innerHTML,/data-id="unsorted"/);
 book.dispatch('toggle-project','un');assert.match(book.root.innerHTML,/>Done</);assert.doesNotMatch(book.root.innerHTML,/>Pending</);
 book.controller.navigate('queue','unsorted');book.dispatch('toggle-project','un');
 assert.match(book.root.innerHTML,/>Pending</);assert.doesNotMatch(book.root.innerHTML,/>Done</);
 assert.deepEqual(groups([ungrouped],'queue','').length,0);
 const empty=surface('reading');assert.doesNotMatch(empty.root.innerHTML,/class="(?:active )?ma-category"/);
 empty.controller.navigate('queue');assert.doesNotMatch(empty.root.innerHTML,/class="(?:active )?ma-category"/);
 assert.match(empty.root.innerHTML,/\+ Category/);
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

test('actual archive renderer edits progress in place and CONTINUE includes paused titles only once',async()=>{
 const seed=JSON.parse(JSON.stringify(projects)),s=surface('cinema',seed,null,'https://unit.test/cinema.html?tab=watch&category=shelf%3ATV');
 s.dispatch('toggle-project','series');
 assert.match(s.root.innerHTML,/data-ma-action="edit-progress" data-id="series" data-index="1"/);
 assert.match(s.root.innerHTML,/EP \+/);
 s.dispatch('edit-progress','series','1');
 assert.ok(s.dialog().open);
 await s.submit({episode:'4',total:'12',paused:'1'});
 assert.deepEqual(seed[0].items[1].watchProgress,{episode:4,total:12,paused:true});
 assert.match(s.root.innerHTML,/EP 04 \/ 12/);assert.match(s.root.innerHTML,/ON HOLD/);
 assert.equal(seed[0].items[1].collected,false);assert.equal(seed[0].items[1].note,'keep note');
 s.controller.navigate('queue','continue');
 assert.match(s.root.innerHTML,/data-id="continue"/);
 assert.equal((s.root.innerHTML.match(/<strong>A2<\/strong>/g)||[]).length,1);
 assert.doesNotMatch(s.root.innerHTML,/<strong>A1<\/strong>/);
 assert.doesNotMatch(s.root.innerHTML,/<strong>Title 3<\/strong>/);
 s.dispatch('edit-progress','series','1');await s.submit({episode:'5',total:'12',paused:'0'});
 assert.match(s.root.innerHTML,/EP 05 \/ 12/);assert.doesNotMatch(s.root.innerHTML,/ON HOLD/);
 const reopened=surface('cinema',seed,null,s.url());
 assert.match(reopened.root.innerHTML,/EP 05 \/ 12/);
 seed[0].items[1].collected=true;s.controller.render();assert.doesNotMatch(s.root.innerHTML,/EP 05/);
 assert.equal(seed[0].items[1].watchProgress.episode,5);
 assert.ok(s.writes.every(key=>key==='cinema_db'));
});
