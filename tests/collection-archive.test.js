const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const P=require('../activity-archive-plan.js');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const clone=o=>JSON.parse(JSON.stringify(o));
class Storage{
  constructor(data={}){this.data=new Map(Object.entries(data));this.writes=[];}
  getItem(key){return this.data.get(key)??null;}
  setItem(key,value){this.data.set(key,String(value));this.writes.push(key);}
  removeItem(key){this.data.delete(key);}
}
function models(module){
  const ctx=vm.createContext({PhysicalArchiveModule:module});
  for(const script of ['collection-catalog-model.js','techo-inventory-model.js','stationery-events-model.js'])vm.runInContext(read(script),ctx);
  return {I:ctx.TechoInventoryModel,E:ctx.StationeryEventsModel,C:ctx.CollectionCatalogModel};
}
test('Etc and the legacy Etc. are independent collection archives with their own synchronized keys',()=>{
  const fandom=models('fandom'),etc=models('etc'),techo=models('techo'),doll=models('doll');
  const storage=new Storage({kitchen_db:JSON.stringify([{name:'Legacy',items:[{name:'original'}]}])});
  const source=storage.getItem('kitchen_db');
  const oldKeys=[techo.I.KEY,techo.E.KEY,doll.I.KEY,doll.E.KEY];
  for(const a of [fandom,etc]){
    const {I,E}=a,module=I.ARCHIVE;
    assert.equal(I.KEY,module+'_inventory_v1');assert.equal(E.KEY,module+'_event_log_v1');
    assert.equal(I.empty().systemPages[0].name,'COLLECTION');
    assert.equal(I.empty().systemPages[0].heading,'Collection');
    assert.equal(I.DEFAULT_KIND,'durable');
    assert.equal(I.read(storage).items.length,0,'legacy migration remains a separate, deliberate step');
    const state=E.newEvent(E.read(storage),{name:module+' event',date:'2026-11-30'},'e');
    storage.setItem(E.KEY,JSON.stringify(state));
    E.saveNewPurchase(storage,'e',{name:module+' card',price:'無料'},{id:'p',inventoryId:'card'});
    assert.equal(I.itemById(I.read(storage),'card').kind,'durable');
    const group=I.saveGroup(I.read(storage),{name:'Series',memberIds:['card']},null,'series');
    assert.equal(I.placement(I.itemById(group,'card')),'system');
    storage.setItem(I.KEY,JSON.stringify(group));
    const html=read(module+'.html');
    assert.equal(I.TITLE,module==='fandom'?'Etc':'Etc.');
    assert.ok(html.includes('<h1>'+I.TITLE+'</h1>'));
    assert.deepEqual(Array.from(html.matchAll(/id="tab-(\w+)"[^>]*>(\w+)<\/button>/g),m=>m[2]),['EVENT','STOCK','COLLECTION']);
    assert.ok(html.indexOf("window.PhysicalArchiveModule='"+module+"'")<html.indexOf('techo-inventory-model.js?v='));
    assert.match(html,/href="kitchen.html">Legacy/);
    assert.match(html,/collection-archive-shell\.js\?v=/);
    for(const key of [I.KEY,E.KEY]){
      assert.ok(read('cloud-sync.js').includes("'"+key+"'"));
      assert.ok(read('backup.html').includes("key:'"+key+"'"));
    }
  }
  assert.equal(fandom.I.itemById(fandom.I.read(storage),'card').name,'fandom card');
  assert.equal(etc.I.itemById(etc.I.read(storage),'card').name,'etc card');
  assert.equal(storage.getItem('kitchen_db'),source);
  assert.ok(oldKeys.every(key=>storage.getItem(key)===null));
});
function shell(url){
  const calls=[];
  function node(id,active=false){const classes=new Set(active?['active']:[]);return {id,attrs:{},classList:{toggle(key,value){if(value)classes.add(key);else classes.delete(key);},contains:key=>classes.has(key)},setAttribute(key,value){this.attrs[key]=value;}};}
  const views=['viewEvents','viewInventory','viewSystem'].map(id=>node(id,id==='viewSystem'));
  const tabs=['events','stock','system'].map(key=>node('tab-'+key,key==='system'));
  const window={location:new URL(url),history:{state:null,replaceState(state,title,next){window.location=new URL(next,window.location);}},scrollY:0,scrollTo(x,y){this.scrollY=y;},
    TechoInventoryPage:{refresh(){calls.push('inventory');},mount(){calls.push('mount');}},StationeryEventsPage:{refresh(){calls.push('event');}}};
  const ctx=vm.createContext({window,document:{querySelectorAll:selector=>selector==='.view'?views:tabs},URL,URLSearchParams});
  vm.runInContext(read('collection-archive-shell.js'),ctx);
  return {window,calls,tabs,selected:()=>views.find(view=>view.classList.contains('active')).id,switchTab:key=>ctx.switchTechoTab(key)};
}
test('both collection pages open at COLLECTION and retain the exact selected tab after refresh',()=>{
  for(const name of ['fandom','etc']){
    const r=shell('https://unit.test/'+name+'.html');
    assert.equal(r.selected(),'viewSystem');
    assert.equal(r.window.location.searchParams.get('tab'),'collection');
    r.window.scrollY=240;r.switchTab('events');
    assert.equal(r.selected(),'viewEvents');
    assert.equal(shell(r.window.location.href).selected(),'viewEvents');
    r.switchTab('stock');
    assert.equal(shell(r.window.location.href).selected(),'viewInventory');
    r.switchTab('collection');
    assert.equal(r.window.scrollY,240);
    assert.deepEqual(r.tabs.map(t=>t.attrs['aria-current']),['false','false','page']);
    const deep=shell('https://unit.test/'+name+'.html?inventoryItem=id');
    assert.equal(deep.selected(),'viewInventory');
    assert.equal(deep.window.location.searchParams.get('inventoryItem'),'id');
    assert.equal(deep.calls.at(-1),'mount');
  }
});

test('read-only Activity plan splits mixed campaigns by section and preserves all source slots, images, histories and individual copies',()=>{
  const food={name:'Menu',itemType:'food',collected:true,img:'https://example.test/menu.png',checkinHistory:[{date:'2026-10-01',note:'first',img:'https://example.test/check.png'}]};
  const card={name:'Card',itemType:'merch',collected:true,img:'https://example.test/card.png',records:[
    {id:'pending',status:'keeping',processStatus:'pending',date:'2026-10-01'},
    {id:'put-away',status:'keeping',processStatus:'processed',date:'2026-10-02'},
    {id:'gift',status:'gifted',processStatus:'processed',date:'2026-10-03'}]};
  const recipe={name:'Ordinary sandwich',collected:true,itemType:'food',collectedDate:'2026-10-04'};
  const missing={name:'Missing card',itemType:'merch',collected:false,img:'https://example.test/missing.png'};
  const ambiguous={name:'',itemType:'merch',collected:true,records:[{status:'keeping',processStatus:'pending'}],img:'https://example.test/unknown.png'};
  const projects=[
    {id:'subway',name:"サブウェイ's サンドイッチ",category:'サンリオ',icon:'https://example.test/collab.png',
      sections:[{name:'常规款',tagText:'定番',count:1},{name:'はぴだんぶい',tagText:'联名',count:3}],items:[recipe,food,card,missing]},
    {id:'other',name:'カプリチョーザ',category:'その他',sections:[{name:'通常',count:1}],items:[food]},
    {id:'unnamed',name:'はなまるうどんｘはなまる',category:'サンリオ',sections:[{name:'地',count:1}],items:[ambiguous]},
    {id:'empty',name:'スシローｘプリン',category:'サンリオ',sections:[{name:'2026|07.29~09.06',count:0}],items:[]},
    {id:'unallocated',name:'Catalog',category:'ちいかわ',sections:[{name:'Part',count:0}],items:[missing]}
  ];
  const before=JSON.stringify(projects),plan=P.plan(projects);
  assert.equal(JSON.stringify(projects),before);
  assert.equal(plan.source,'kitchen_db');
  assert.equal(plan.totals.slots,7);
  assert.equal(plan.totals.checkedSlots,5);
  assert.equal(plan.totals.checkins,2,'do not fabricate a check-in for a collected slot');
  assert.equal(plan.totals.records,4);
  assert.equal(plan.totals.stock,2);
  assert.equal(plan.totals.collection,1);
  assert.equal(plan.totals.disposed,1);
  const [regular,collab]=plan.parts;
  assert.equal(regular.module,'etc');assert.equal(collab.module,'fandom');
  assert.equal(collab.category,'サンリオ');
  assert.deepEqual(collab.slots[1].records.map(x=>x.destination),['stock','collection','disposed']);
  assert.equal(collab.project.icon,projects[0].icon);
  assert.equal(collab.items[0].checkinHistory[0].img,food.checkinHistory[0].img);
  assert.equal(collab.items[2].collected,false);
  assert.ok(plan.parts.find(p=>p.sourceId==='unnamed').needsReview);
  assert.ok(plan.parts.find(p=>p.sourceId==='empty').empty);
  assert.ok(plan.parts.find(p=>p.sourceId==='unallocated'&&p.sectionIndex===-1).needsReview);
  assert.equal(plan.byModule.fandom.slots+plan.byModule.etc.slots,plan.totals.slots);
});

const Migration=require('../collection-archive-migration.js'),Catalog=require('../collection-catalog-model.js');
function activityFixture(){
  const food=(name,checked=false,entries=[])=>({name,itemType:'food',img:'https://example.test/'+encodeURIComponent(name)+'.png',collected:checked,collectedDate:checked?'2026-08-21':'',checkinHistory:entries});
  const bonus={name:'',itemType:'merch',collected:true,img:'cloud://owner/catalog/card.png',note:'Original note',records:[
    {id:'old-pending',date:'2026-08-21',status:'keeping',processStatus:'pending',img:'https://example.test/copy.jpg',note:'first copy',cost:120},
    {id:'old-processed',date:'2026-08-22',status:'keeping',processStatus:'processed',cost:0},
    {id:'old-gifted',date:'2026-08-23',status:'gifted',processStatus:'processed',note:'gift'}
  ]};
  return [
    {id:'sushi',name:'スシローｘハローキティ',category:'サンリオ',icon:'cloud://owner/catalog/poster.png',sections:[
      {name:'2026|10.07~11.08',tagText:'布丁狗',count:1,subsections:[{name:'寿司',count:1,itemType:'food'}]},
      {name:'2026|07.29~09.06',tagText:'Hello Kitty',count:3,subsections:[{name:'寿司&甜点',count:1,itemType:'food'},{name:'第一弹|ピック',count:2,itemType:'merch'}]}
    ],items:[food('Purin'),food('Sushi',true,[{date:'2026-08-21',note:'one',img:'https://example.test/check1.jpg'},{date:'2026-08-22',note:'two'}]),bonus,{name:'Unacquired',itemType:'merch',img:'https://example.test/missing.jpg',collected:false}]},
    {id:'duplicate',name:'スシローｘプリン',category:'サンリオ',sections:[{name:'2026|07.29~09.06',count:0}],items:[]},
    {id:'subway',name:"サブウェイ's サンドイッチ",category:'サンリオ',sections:[{name:'常规款',tagText:'定番',count:1},{name:'はぴだんぶい',tagText:'联名',count:1}],items:[food('Ordinary menu',true,[]),food('Collab menu',false)]},
    {id:'chiikawa',name:'ちいかわ｜人魚の島のひみつ',category:'ちいかわ',sections:[{name:'７１１｜コラボ商品',count:1},{name:'ちいかわレストラン',count:1}],items:[food('Candy'),food('Cake')]},
    {id:'etc',name:'カプリチョーザ',category:'その他',sections:[{name:'常规',count:1}],items:[food('Pasta')]}
  ];
}
test('real migration preserves every slot, groups, photos, repeat check-ins and per-copy status without inventing visits',()=>{
  const source=activityFixture(),raw=JSON.stringify(source),fandom=models('fandom'),etc=models('etc');
  const store=new Storage({kitchen_db:raw,activity_db:JSON.stringify([{id:'already-merged'}])});
  for(const {I,E} of [fandom,etc]){
    const before=store.writes.length,result=Migration.ensure(store,I,E);
    assert.equal(result.changed,true);
    assert.deepEqual(store.writes.slice(before),[I.KEY,E.KEY]);
    assert.equal(store.getItem('kitchen_db'),raw);
    assert.equal(Migration.ensure(store,I,E).changed,false);
    assert.equal(store.writes.length,before+2);
    assert.equal(I.read(store).activityImported,true);
    assert.equal(E.read(store).activityImported,true);
  }
  const {I,E}=fandom,inv=I.read(store),events=E.read(store);
  assert.equal(events.events.length,4); // two Sushiro campaigns, Subway collab, Chiikawa umbrella
  assert.equal(inv.items.length,2,'two retained copies, not three acquired records or all design slots');
  assert.equal(I.stockItems(inv).length,2,'STOCK includes both pending and sorted owned copies');
  assert.equal(inv.items.filter(item=>I.placement(item)==='stock').length,1,'one copy is still awaiting sorting');
  assert.equal(inv.items.filter(i=>I.placement(i)==='system').length,1);
  const kitty=events.events.find(e=>e.name.includes('ハローキティ')),purin=events.events.find(e=>e.name.includes('ポムポムプリン'));
  assert.equal(kitty.period,'2026|07.29~09.06');
  assert.equal(purin.date,'','unattended campaigns must not fabricate a visit date');
  assert.equal(kitty.poster,'cloud://owner/catalog/poster.png');
  assert.deepEqual(clone(kitty.catalogGroups.map(g=>g.name)),['寿司&甜点','第一弹|ピック']);
  assert.equal(kitty.catalogGroups[0].slots[0].checkins.length,2);
  const bonus=kitty.catalogGroups[1].slots[0],missing=kitty.catalogGroups[1].slots[1];
  assert.equal(bonus.image,'cloud://owner/catalog/card.png');
  assert.equal(bonus.name,'','image-only slots keep blank names');
  assert.equal(bonus.note,'Original note');
  assert.equal(bonus.copies.length,3);
  assert.equal(bonus.copies[0].price,'120');
  assert.equal(bonus.copies[1].price,'0');
  assert.equal(bonus.copies[2].inventoryId,null);
  assert.equal(missing.copies.length,0);
  assert.equal(Catalog.slotState(bonus,inv,I).dot,'mixed');
  assert.equal(Catalog.slotState(bonus,inv,I).completed,false);
  assert.equal(Catalog.slotState(missing,inv,I).recorded,false);
  assert.equal(E.eventSpending(kitty).amount,120);
  assert.equal(E.linkedInventoryIds(events).size,2);
  assert.equal(events.cart.length,0);
  const etcInv=etc.I.read(store),etcEvents=etc.E.read(store);
  assert.equal(etcInv.items.length,0);
  assert.equal(etcEvents.events.length,0);
  const menu=etcInv.groups.find(g=>g.name.includes('サブウェイ')).catalogGroups[0].slots[0];
  assert.equal(menu.legacyMark,true);
  assert.equal(menu.last.date,'2026-08-21');
  assert.equal(Catalog.slotState(menu,etcInv,etc.I).completed,true);
  const allF=events.events.flatMap(e=>e.catalogGroups).reduce((n,g)=>n+g.slots.length,0),allEtc=etcInv.groups.flatMap(g=>g.catalogGroups).reduce((n,g)=>n+g.slots.length,0);
  assert.equal(allF+allEtc,source.reduce((n,p)=>n+p.items.length,0));
  // Metadata and physical collection edits cannot erase embedded catalogs.
  const updated=E.updateEvent(events,kitty.id,{location:'Osaka'});
  assert.equal(E.eventById(updated,kitty.id).catalogGroups[1].slots[0].copies.length,3);
  const exp=etcInv.groups[0],ext=etc.I.saveGroup(etcInv,{name:'Renamed menu',memberIds:[]},exp.id);
  assert.equal(etc.I.groupById(ext,exp.id).catalogGroups[0].slots.length,exp.catalogGroups[0].slots.length);
  assert.equal(ext.activityImported,true);
});
test('one-time migration merges existing new records and rolls back both keys after a failed local write',()=>{
  const {I,E}=models('fandom'),raw=JSON.stringify(activityFixture());
  let inv=I.createItem(I.empty(),{name:'User created',kind:'durable'},'user-item');
  const own=E.newEvent(E.empty(),{name:'Manual event',date:'2026-12-01'},'manual');
  const store=new Storage({kitchen_db:raw,[I.KEY]:JSON.stringify(inv),[E.KEY]:JSON.stringify(own)});
  const previous=store.getItem(I.KEY),previousEvent=store.getItem(E.KEY),write=store.setItem.bind(store);
  store.setItem=(key,value)=>{if(key===E.KEY)throw new Error('quota');write(key,value);};
  assert.throws(()=>Migration.ensure(store,I,E),/quota/);
  assert.equal(store.getItem(I.KEY),previous);
  assert.equal(store.getItem(E.KEY),previousEvent);
  assert.equal(store.getItem('kitchen_db'),raw);
  store.setItem=write;
  Migration.ensure(store,I,E);
  assert.ok(I.itemById(I.read(store),'user-item'));
  assert.ok(E.eventById(E.read(store),'manual'));
  const item=I.read(store).items.find(i=>i.id.startsWith('activity_item'));
  store.setItem(I.KEY,JSON.stringify(I.removeItem(I.read(store),item.id)));
  assert.equal(Migration.ensure(store,I,E).changed,false);
  assert.equal(I.itemById(I.read(store),item.id),undefined,'deleted items must not be resurrected by migration');
});
test('catalog copy edits follow physical placement, preserve historical gifts, and do not duplicate stock',()=>{
  const {I,E}=models('fandom');let {inventory:inv,eventLog}=Migration.project(activityFixture(),'fandom',I,E);
  const event=eventLog.events.find(e=>e.name.includes('ハローキティ')),lane=event.catalogGroups[1],slot=lane.slots[0];
  const record=slot.copies[0],ctx={owner:event,ownerType:'event',category:'サンリオ'};
  const total=inv.items.length,stock=I.stockItems(inv).length,pending=inv.items.filter(item=>I.placement(item)==='stock').length;
  const sorted=Catalog.applyCopy(inv,I,ctx,lane,slot,{...record,processStatus:'processed'},record);
  assert.equal(sorted.inventoryId,record.inventoryId);
  inv=I.normalize(inv);
  assert.equal(inv.items.length,total);
  assert.equal(I.stockItems(inv).length,stock,'sorting does not take a copy out of holdings');
  assert.equal(inv.items.filter(item=>I.placement(item)==='stock').length,pending-1);
  assert.equal(Catalog.copyView(sorted,inv,I).processStatus,'processed');
  const given=Catalog.applyCopy(inv,I,ctx,lane,slot,{...sorted,status:'gifted'},sorted);
  inv=I.normalize(inv);
  assert.equal(inv.items.length,total-1);
  assert.equal(given.inventoryId,record.inventoryId);
  assert.equal(Catalog.copyView(given,inv,I).status,'gifted');
  const fresh=Catalog.applyCopy(inv,I,ctx,lane,slot,{id:'new-record',date:'2026-12-01',status:'keeping',processStatus:'pending',price:'無料',image:'',note:''});
  assert.ok(fresh.inventoryId);
  assert.equal(I.normalize(inv).items.length,total);
});
test('photo groups wrap uniform, left-aligned image-only tiles and retain gray/bright badges and accessible labels',()=>{
  const {I,E,C}=models('fandom');
  const {inventory,eventLog}=Migration.project(activityFixture(),'fandom',I,E);
  const window={TechoInventoryModel:I,StationeryEventsModel:E,CollectionCatalogModel:C,AppLanguage:{uiLanguage:'zh'}};
  vm.runInNewContext(read('collection-catalog.js'),{window});
  const kitty=eventLog.events.find(e=>e.name.includes('ハローキティ'));
  const html=window.CollectionCatalogPage.render('event',kitty.id,kitty.catalogGroups,inventory);
  assert.match(html,/第一弹\|ピック/);assert.match(html,/寿司&amp;甜点/);
  assert.equal([...html.matchAll(/class="ca-lane" data-ca-scroll=/g)].length,2);
  assert.equal([...html.matchAll(/class="ca-tile(?: |")/g)].length,3);
  assert.match(html,/×3/);assert.match(html,/×2/);assert.match(html,/ca-status mixed/);assert.match(html,/ca-badge check/);
  assert.match(html,/src="cloud:\/\/owner\/catalog\/card.png"/);
  assert.doesNotMatch(html,/se-row-meta/);
  const css=read('collection-catalog.css'),lane=css.match(/\.ca-lane\{[^}]*\}/)[0];
  assert.match(lane,/--ca-tile:clamp\(78px,8vw,104px\)/);
  assert.match(lane,/flex-flow:row wrap;justify-content:flex-start/);
  assert.doesNotMatch(lane,/overflow-x:auto|nowrap|scrollbar/);
  assert.match(css,/\.ca-tile\{[^}]*flex:0 0 var\(--ca-tile\);width:var\(--ca-tile\);height:var\(--ca-tile\)/);
  assert.match(css,/@media\(max-width:599px\)\{\.ca-lane\{--ca-tile:78px/);
  for(const page of ['fandom.html','etc.html'])assert.match(read(page),/collection-catalog\.css\?v=20261201-photo-wrap1/);
  assert.match(read('collection-catalog.css'),/filter:grayscale\(100%\)/);
  assert.match(read('stationery-events.js'),/CollectionCatalogPage\.render\('event'/);
  assert.match(read('techo-inventory.js'),/CollectionCatalogPage\.render\('collection'/);
  assert.equal(C.imageURL('javascript:alert(1)'),'');
});

function catalogSurface(module,source=activityFixture()){
  const {I,E,C}=models(module),storage=new Storage({kitchen_db:JSON.stringify(source)});
  Migration.ensure(storage,I,E);
  const listeners={},dialogListeners={},nodes=new Map();let body='',refreshes=0;
  function fieldNode(id,value=''){
    const node={id,value,hidden:false,textContent:'',focus(){},click(){},setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];}};
    nodes.set(id,node);return node;
  }
  const dialog={open:false,setAttribute(){},addEventListener(type,fn){dialogListeners[type]=fn;},showModal(){this.open=true;},close(){this.open=false;dialogListeners.close?.();},
    get innerHTML(){return body;},
    set innerHTML(html){body=html;nodes.clear();
      for(const match of html.matchAll(/<(?:input|img|button|p|div)\b[^>]*\bid="([^"]+)"[^>]*>/g)){const value=match[0].match(/\bvalue="([^"]*)"/)?.[1]||'';fieldNode(match[1],value);}
      for(const match of html.matchAll(/<textarea[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/textarea>/g))fieldNode(match[1],match[2]);
    }
  };
  const document={getElementById:id=>nodes.get(id)||null,createElement:()=>dialog,body:{appendChild(){}},addEventListener(type,fn){listeners[type]=fn;},querySelectorAll:()=>[]};
  const window={TechoInventoryModel:I,StationeryEventsModel:E,CollectionCatalogModel:C,AppLanguage:{uiLanguage:'zh'},localStorage:storage,
    TechoTags:{render(id,choices,value){nodes.get(id).value=value;}},
    StationeryEventsPage:{refresh(){refreshes++;}},TechoInventoryPage:{refresh(){refreshes++;}},
    CloudinaryAssets:{async uploadImage(){return 'https://example.test/new-upload.png';}},
    confirm:()=>true,toast(){},console:{warn(){}}};
  vm.runInNewContext(read('collection-catalog.js'),{window,document,console,Date});
  window.CollectionCatalogPage.mount();window.CollectionCatalogPage.setReady(true);
  function click(action,ref={}){
    const dataset={caAction:action,caOwner:ref.ownerType,caId:ref.ownerId,caLane:ref.laneId,caSlot:ref.slotId,caRecord:ref.recordId};
    listeners.click({target:{closest(){return {dataset};}}});
  }
  function submit(){dialogListeners.submit({preventDefault(){}});}
  function set(id,value){assert.ok(nodes.has(id),id);nodes.get(id).value=value;}
  return {I,E,storage,dialog,click,submit,set,body:()=>body,refreshes:()=>refreshes,
    event:id=>E.eventById(E.read(storage),id),inventory:()=>I.read(storage),
    upload:()=>dialogListeners.change({target:{id:'caFile',files:[{}],value:'fake'}}),
    error:()=>nodes.get('caMessage')?.textContent||''};
}
test('catalog dialogs accept photo-only slots and repeat check-ins, including real submit handlers',async()=>{
  const s=catalogSurface('fandom'),event=s.E.read(s.storage).events.find(e=>e.name.includes('ハローキティ'));
  const food=event.catalogGroups[0],ref={ownerType:'event',ownerId:event.id,laneId:food.id};
  const before=s.inventory().items.length;
  s.click('open-slot',{...ref,slotId:food.slots[0].id});
  assert.match(s.body(),/CHECK-IN/);assert.match(s.body(),/2026\.08\.21/);
  s.click('add-record',{...ref,slotId:food.slots[0].id});s.set('caDate','2026-12-01');s.set('caNote','another visit');s.submit();
  assert.equal(s.error(),'');assert.match(s.body(),/another visit/);
  const latest=s.event(event.id).catalogGroups[0];
  assert.equal(latest.slots[0].checkins.length,3);assert.equal(s.inventory().items.length,before);
  s.click('add-slot',ref);await s.upload();s.set('caName','');s.submit();
  const newSlot=s.event(event.id).catalogGroups[0].slots.at(-1);
  assert.equal(newSlot.name,'');assert.equal(newSlot.image,'https://example.test/new-upload.png');
  assert.equal(newSlot.checkins.length,0);
  assert.ok(s.refreshes()>=4);
});
test('catalog record UI sorts an acquired copy in place and keeps gift history without owning it',()=>{
  const s=catalogSurface('fandom'),event=s.E.read(s.storage).events.find(e=>e.name.includes('ハローキティ'));
  const lane=event.catalogGroups[1],slot=lane.slots[0],ref={ownerType:'event',ownerId:event.id,laneId:lane.id,slotId:slot.id};
  const before=s.inventory().items.length;
  s.click('add-record',ref);s.set('caDate','2026-12-01');s.set('caPrice','無料');s.set('caNote','another');s.submit();
  assert.equal(s.error(),'');let saved=s.event(event.id).catalogGroups[1].slots[0].copies.at(-1);
  assert.equal(s.inventory().items.length,before+1);assert.equal(saved.status,'keeping');
  const id=saved.inventoryId,recordRef={...ref,recordId:saved.id};
  s.click('edit-record',recordRef);s.set('caProcessing','processed');s.submit();
  assert.equal(s.error(),'');assert.equal(s.inventory().items.length,before+1);
  assert.equal(s.I.placement(s.I.itemById(s.inventory(),id)),'system');
  s.click('edit-record',recordRef);s.set('caStatus','gifted');s.submit();
  assert.equal(s.error(),'');saved=s.event(event.id).catalogGroups[1].slots[0].copies.at(-1);
  assert.equal(saved.status,'gifted');assert.equal(saved.inventoryId,id);
  assert.equal(s.inventory().items.length,before);
  assert.equal(s.event(event.id).catalogGroups[1].slots[0].copies.length,4);
});
