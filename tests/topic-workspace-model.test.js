const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const M = require('../topic-workspace-model.js');

test('Earn and Learn have independent empty notebooks and distinct record sections',()=>{
  const earn=M.empty('earn'), learn=M.empty('learn');
  assert.notEqual(M.config('earn').key,M.config('learn').key);
  assert.deepEqual(M.config('earn').sections.map(s=>s[1]),['RESOURCES','LOG','NOTES','RESULTS']);
  assert.deepEqual(M.config('learn').sections.map(s=>s[1]),['RESOURCES','NOTES','PRACTICE','RESULTS']);
  M.saveTopic(earn,{id:'source',categoryId:'default',title:'Mercari'});
  assert.equal(learn.topics.length,0);
  assert.equal(earn.topics[0].records.length,0);
});

test('custom categories can be renamed, sorted and removed without losing topics or notes',()=>{
  const db=M.empty('learn');
  M.saveCategory(db,{id:'craft',name:'Craft',heading:'My projects'});
  M.saveCategory(db,{id:'language',name:'Language'});
  M.saveTopic(db,{id:'project',categoryId:'craft',title:'Book craft',summary:'Materials'});
  M.saveRecord(db,'learn','project',{id:'record',kind:'notes',body:'A long note'});
  M.saveCategory(db,{id:'craft',edit:true,name:'Making'});
  assert.equal(M.category(db,'craft').heading,'My projects');
  M.moveCategory(db,'language','default');
  assert.deepEqual(db.categories.map(c=>c.id),['language','default','craft']);
  assert.equal(M.removeCategory(db,'craft'),'language');
  assert.equal(M.topic(db,'project').categoryId,'language');
  assert.equal(M.record(db,'project','record').body,'A long note');
  M.removeCategory(db,'default');
  assert.throws(()=>M.removeCategory(db,'language'));
  M.validate(db,'learn');
});

test('editing the title, heading or membership preserves the existing records and cover',()=>{
  const db=M.empty('earn');
  M.saveCategory(db,{id:'other',name:'Other'});
  M.saveTopic(db,{id:'source',categoryId:'default',title:'Source',summary:'Existing',cover:'https://example.test/cover.png'});
  M.saveRecord(db,'earn','source',{id:'note',kind:'log',title:'Started',date:'2026-12-01',link:'https://example.test'});
  M.saveTopic(db,{id:'source',edit:true,categoryId:'other',title:'Renamed'});
  M.renameHeading(db,'other','Income sources');
  assert.equal(M.topic(db,'source').categoryId,'other');
  assert.equal(M.topic(db,'source').cover,'https://example.test/cover.png');
  assert.equal(M.topic(db,'source').summary,'Existing');
  assert.equal(M.record(db,'source','note').link,'https://example.test');
  assert.deepEqual(M.parse(JSON.stringify(db),'earn'),db);
});

test('record text may be long or untitled; edits and removals stay within the selected topic',()=>{
  const db=M.empty('learn');
  M.saveTopic(db,{id:'a',categoryId:'default',title:'A'});
  M.saveTopic(db,{id:'b',categoryId:'default',title:'B'});
  const note='line\n'.repeat(3000)+'end';
  M.saveRecord(db,'learn','a',{id:'a-note',kind:'notes',body:note});
  M.saveRecord(db,'learn','b',{id:'b-note',kind:'resources',link:'https://example.test/page'});
  assert.equal(M.record(db,'a','a-note').body,note);
  M.removeRecord(db,'a','a-note');
  M.removeTopic(db,'a');
  assert.equal(M.record(db,'b','b-note').link,'https://example.test/page');
  M.validate(db,'learn');
});

test('invalid or malformed stores are rejected rather than reset; unsafe URL schemes are refused',()=>{
  const db=M.empty('earn');
  assert.throws(()=>M.parse('not json','earn'));
  assert.throws(()=>M.parse('{"version":1,"categories":[],"topics":[]}','earn'));
  assert.throws(()=>M.saveTopic(db,{id:'bad',categoryId:'missing',title:'Bad'}));
  M.saveTopic(db,{id:'a',categoryId:'default',title:'A'});
  assert.equal(M.webUrl('javascript:alert(1)'),'');
  assert.throws(()=>M.saveRecord(db,'earn','a',{id:'bad',kind:'notes',link:'javascript:alert(1)'}));
  assert.throws(()=>M.saveRecord(db,'earn','a',{id:'bad',kind:'notes'}));
  assert.equal(M.record(db,'a','bad'),undefined);
  const invalid=JSON.parse(JSON.stringify(db));invalid.topics[0].records.push({id:'x',kind:'notes',date:123});
  assert.throws(()=>M.validate(invalid,'earn'));
});

test('both Dailies entries, cloud state keys, backup and preserved study route are wired',()=>{
  const home=fs.readFileSync('index.html','utf8');
  const sync=fs.readFileSync('cloud-sync.js','utf8');
  const backup=fs.readFileSync('backup.html','utf8');
  for(const mode of ['earn','learn']){
    const page=fs.readFileSync(mode+'.html','utf8');
    assert.ok(home.includes('href="'+mode+'.html"'));
    assert.ok(page.includes('data-workspace="'+mode+'"'));
    assert.ok(page.includes('index.html?p=2'));
    assert.ok(page.includes('stationery-events.css'));
    assert.ok(page.includes('topic-workspace.js'));
    assert.ok(page.indexOf('cloud-sync.js') < page.indexOf('app-back.js'));
    assert.ok(sync.includes("'"+mode+".html': ['"+M.config(mode).key+"']"));
    assert.ok(backup.includes("key:'"+M.config(mode).key+"'"));
  }
  assert.ok(fs.readFileSync('learn.html','utf8').includes('href="study.html"'));
  assert.ok(sync.includes("'study.html': ['study_db']"));
});

test('opening the workspace writes no default data and the existing rows expand inline',()=>{
  const mode='learn', key=M.config(mode).key, db=M.empty(mode);
  M.saveCategory(db,{id:'art',name:'Arts'});
  M.saveTopic(db,{id:'topic',categoryId:'art',title:'<A topic>',summary:'A description'});
  M.saveRecord(db,mode,'topic',{id:'note',kind:'notes',title:'My note',body:'<a long note>'});
  const values=new Map([[key,JSON.stringify(db)],[key+'_category','art']]);
  const writes=[];
  const storage={getItem:k=>values.has(k)?values.get(k):null,setItem(k,v){writes.push(k);values.set(k,String(v));}};
  const events={}, listeners={}, tabs={scrollLeft:0,classList:{remove(){}}};
  const root={innerHTML:'',style:{setProperty(){}},querySelector:s=>s==='.se-tabs'?tabs:null,addEventListener:(n,f)=>listeners[n]=f};
  const header={getBoundingClientRect:()=>({height:42})};
  const dialog={addEventListener(){},open:false};
  const doc={body:{dataset:{workspace:mode}},getElementById:id=>({seRoot:root,topicHeader:header,topicDialog:dialog}[id])};
  const win={TopicWorkspaceModel:M,addEventListener:(n,f)=>events[n]=f};
  const source=fs.readFileSync('topic-workspace.js','utf8');
  new Function('window','document','localStorage','ResizeObserver',source)(win,doc,storage,undefined);
  assert.equal(writes.length,0);
  assert.ok(root.innerHTML.includes('&lt;A topic&gt;'));
  assert.ok(!root.innerHTML.includes('My note'));
  const click=dataset=>listeners.click({target:{closest:()=>({dataset})},preventDefault(){}});
  click({action:'topic',topic:'topic'});
  assert.ok(root.innerHTML.includes('PRACTICE'));
  click({action:'section',topic:'topic',kind:'notes'});
  assert.ok(root.innerHTML.includes('My note'));
  click({action:'record',topic:'topic',record:'note'});
  assert.ok(root.innerHTML.includes('&lt;a long note&gt;'));
  assert.ok(!root.innerHTML.includes('<a long note>'));
  assert.equal(writes.length,0);
});

test('Admin stores independent information, document links and dated records without prefilled topics',()=>{
  const admin=M.empty('admin');
  assert.equal(M.config('admin').key,'admin_topics_v1');
  assert.equal(M.config('admin').cover,false);
  assert.deepEqual(M.config('admin').sections.map(section=>section[1]),['INFO','DOCUMENTS','LOG']);
  assert.equal(admin.topics.length,0);
  M.saveCategory(admin,{id:'living',name:'Living'});
  M.saveTopic(admin,{id:'contract',categoryId:'living',title:'Contract reference',summary:'Reference notes'});
  M.saveRecord(admin,'admin','contract',{id:'info',kind:'info',title:'Renewal',date:'2027-01-01',body:'Details'});
  M.saveRecord(admin,'admin','contract',{id:'document',kind:'documents',title:'Reference',link:'https://example.test/reference'});
  M.saveRecord(admin,'admin','contract',{id:'record',kind:'log',body:'Updated'});
  M.removeCategory(admin,'living');
  const parsed=M.parse(JSON.stringify(admin),'admin');
  assert.equal(M.topic(parsed,'contract').categoryId,'default');
  assert.equal(M.record(parsed,'contract','document').link,'https://example.test/reference');
  assert.equal(M.record(parsed,'contract','info').date,'2027-01-01');
  assert.equal(M.topic(parsed,'contract').records.length,3);
  assert.equal(M.empty('earn').topics.length,0);
  assert.equal(M.empty('learn').topics.length,0);
});

test('Admin topic editor uses text and category tags without a public image-upload input',()=>{
  const key=M.config('admin').key, values=new Map(), handlers={}, formHandlers={}, fields={};
  const storage={getItem:k=>values.has(k)?values.get(k):null,setItem(k,v){values.set(k,String(v));}};
  const tabs={scrollLeft:0,classList:{remove(){}}};
  const root={innerHTML:'',style:{setProperty(){}},querySelector:s=>s==='.se-tabs'?tabs:null,addEventListener:(n,f)=>handlers[n]=f};
  const message={}, save={disabled:false};
  const form={elements:{namedItem:name=>Object.hasOwn(fields,name)?{value:fields[name]}:null},querySelector:s=>s==='.se-msg'?message:s==='[type=submit]'?save:null,querySelectorAll(){return[];},addEventListener:(n,f)=>formHandlers[n]=f};
  const dialog={innerHTML:'',open:false,querySelector:()=>form,addEventListener(){},showModal(){this.open=true;},close(){this.open=false;}};
  const doc={body:{dataset:{workspace:'admin'}},getElementById:id=>({seRoot:root,topicDialog:dialog,topicHeader:{getBoundingClientRect:()=>({height:42})}}[id])};
  const win={TopicWorkspaceModel:M,addEventListener(){}};
  new Function('window','document','localStorage','ResizeObserver',fs.readFileSync('topic-workspace.js','utf8'))(win,doc,storage,undefined);
  assert.equal(values.has(key),false);
  const click=dataset=>handlers.click({target:{closest:()=>({dataset})},preventDefault(){}});
  click({action:'new-topic'});
  assert.equal(dialog.open,true);
  assert.match(dialog.innerHTML,/New File/);
  assert.match(dialog.innerHTML,/name="category"/);
  assert.doesNotMatch(dialog.innerHTML,/coverFile|data-choose-cover|type="file"/);
  Object.assign(fields,{title:'Residence reference',summary:'Notes only',category:'default'});
  formHandlers.submit({preventDefault(){}});
  assert.equal(dialog.open,false);
  const topic=JSON.parse(values.get(key)).topics[0];
  assert.equal(topic.cover,'');
  assert.match(root.innerHTML,/DOCUMENTS/);
  assert.doesNotMatch(root.innerHTML,/tw-cover/);
  click({action:'new-record',topic:topic.id,kind:'documents'});
  assert.doesNotMatch(dialog.innerHTML,/type="file"/);
  Object.assign(fields,{title:'Document reference',date:'',link:'https://example.test/document',body:'Stored link'});
  formHandlers.submit({preventDefault(){}});
  assert.equal(JSON.parse(values.get(key)).topics[0].records[0].link,'https://example.test/document');
});

test('Admin is wired to authenticated sync and the shared topic layout without loading Cloudinary',()=>{
  const page=fs.readFileSync('admin.html','utf8'),sync=fs.readFileSync('cloud-sync.js','utf8');
  assert.match(page,/data-workspace="admin"/);
  assert.match(page,/topic-workspace\.js/);
  assert.match(page,/stationery-events\.css/);
  assert.doesNotMatch(page,/cloudinary-upload\.js/);
  assert.ok(sync.includes("'admin.html': ['admin_topics_v1']"));
  assert.ok(fs.readFileSync('backup.html','utf8').includes("key:'admin_topics_v1'"));
});

test('blank-space taps confirm category arrangement in Earn, Learn and Admin without another write',()=>{
  const vm=require('node:vm'),source=fs.readFileSync('topic-workspace.js','utf8');
  for(const mode of ['earn','learn','admin']){
    const db=M.empty(mode),key=M.config(mode).key;
    M.saveCategory(db,{id:'second',name:'Second'});
    const values=new Map([[key,JSON.stringify(db)],[key+'_category','second']]),writes=[],events={},handlers={},timers=new Map();
    let seq=0;
    const storage={getItem:k=>values.get(k)??null,setItem(k,v){writes.push(k);values.set(k,String(v));}};
    function classList(){const classes=new Set();return{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)};}
    const tabs={scrollLeft:0,classList:classList(),contains:()=>true,querySelectorAll:()=>[]};
    const wrap={classList:classList()},candidate={dataset:{categoryWrap:'default'},classList:classList()};
    const root={style:{setProperty(){}},querySelector:s=>s==='.se-tabs'?tabs:null,addEventListener:(n,f)=>handlers[n]=f};
    Object.defineProperty(root,'innerHTML',{get(){return this.markup;},set(value){this.markup=value;if(value.includes('class="se-tabs arranging"'))tabs.classList.add('arranging');else tabs.classList.remove('arranging');}});
    const control={dataset:{action:'category',category:'second'},closest:s=>s==='.se-tabs'?tabs:wrap};
    const document={body:{dataset:{workspace:mode}},getElementById:id=>({seRoot:root,topicHeader:{getBoundingClientRect:()=>({height:42})},topicDialog:{addEventListener(){}}}[id]),elementFromPoint:()=>({closest:()=>candidate})};
    const window={TopicWorkspaceModel:M,addEventListener:(n,f)=>events[n]=f};
    vm.runInNewContext(source,{window,document,localStorage:storage,setTimeout(fn){timers.set(++seq,fn);return seq;},clearTimeout:id=>timers.delete(id)});
    const press={target:{closest:()=>control},button:0,pointerId:1,clientX:140,clientY:15};
    const hold=()=>{events.pointerdown(press);handlers.pointerdown(press);const pending=Array.from(timers.entries()).at(-1);timers.delete(pending[0]);pending[1]();};
    hold();
    events.pointermove({...press,clientX:15});events.pointerup(press);
    assert.deepEqual(M.parse(values.get(key),mode).categories.map(c=>c.id),['second','default']);
    assert.equal(tabs.classList.contains('arranging'),true);
    const stored=values.get(key),count=writes.length,blank={target:{closest:()=>null},button:0,pointerId:2};
    events.click(blank);
    assert.equal(tabs.classList.contains('arranging'),true);
    events.pointerdown(blank);events.click(blank);
    assert.equal(tabs.classList.contains('arranging'),false);
    assert.equal(values.get(key),stored);assert.equal(values.get(key+'_category'),'second');assert.equal(writes.length,count);
    hold();events.pointerup(press);
    events.pointerdown({...blank,target:{closest:()=>({dataset:{action:'remove-category',category:'second'}})}});
    assert.equal(tabs.classList.contains('arranging'),true);
    events.pointerdown(blank);
    assert.equal(tabs.classList.contains('arranging'),false);
    assert.equal(writes.length,count);
  }
});
