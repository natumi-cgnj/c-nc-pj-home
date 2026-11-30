const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {groups,metadata,defaults,shelves,eventRows,sectionAt,tabFrom}=require('../archive-media.js');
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

test('home reorder changes only Book/Cinema and gray SVGs are used for both home and shortcuts',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const archive=html.split('<div class="entry-grid" data-section="collect">')[1].split('</div>\n</div>')[0];
 assert.deepEqual([...archive.matchAll(/data-entry-id="([^"]+)"/g)].map(m=>m[1]),['book','techo','food-archive','cinema','doll','collect-topic-2']);
 for(const key of ['book','cinema'])assert.match(archive,new RegExp('data-entry-id="'+key+'"><div class="entry-icon" data-icon="'+key+'-line"><svg[^>]+stroke="currentColor"'));
 assert.ok(html.includes("\"entry-icon\">'+shortcutIconMarkup(s)"));
 assert.match(html,/section==='collect'\?'entry_order_v4_':'entry_order_v3_'/);
 assert.match(html,/saved\[bookIndex\]=saved\[cinemaIndex\];saved\[cinemaIndex\]=other/);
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
      for(const m of value.matchAll(/<input name="([^"]+)"[^>]*value="([^"]*)"/g))elements[m[1]]=new Control(m[2]);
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
    canToggleProject:()=>true,renderFollow:()=>actions.push(['follow']),saveProjects:()=>actions.push(['save-projects'])});
  const dispatch=(action,id,index)=>{const target={dataset:{maAction:action,id,index},closest(){return this;}};listeners['root:click']({target,detail:1});};
  const submit=async(fields)=>{for(const [name,value] of Object.entries(fields))dialog.form.elements[name].value=value;await dialog.form.onsubmit({preventDefault(){}});assert.equal(dialog.open,false,dialog.querySelector('.ma-error').textContent);};
  return {root,nav,controller,dispatch,submit,storage,writes,actions,dialog:()=>dialog,url:()=>current.href,meta:()=>JSON.parse(storage.getItem(kind+'_archive_v1'))};
}

test('the mounted surface unfolds the right original indices, routes to the title editor, and preserves refresh URL',()=>{
 const s=surface('cinema',projects);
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
