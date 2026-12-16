const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
class Storage {
  constructor(entries={}){this.values=new Map(Object.entries(entries));this.writes=[];}
  getItem(key){return this.values.get(key)??null;}
  setItem(key,value){this.values.set(key,String(value));this.writes.push(key);}
  removeItem(key){this.values.delete(key);}
}
function models(module){
  const context=vm.createContext(module?{PhysicalArchiveModule:module}:{});
  vm.runInContext(read('techo-inventory-model.js'),context);
  vm.runInContext(read('stationery-events-model.js'),context);
  return {inventory:context.TechoInventoryModel,events:context.StationeryEventsModel};
}
const doll=models('doll'),techo=models();
const plain=value=>JSON.parse(JSON.stringify(value));

test('Doll shares the physical archive models but uses independent keys and defaults to durable ownership',()=>{
  assert.equal(techo.inventory.KEY,'techo_inventory_v1');
  assert.equal(techo.events.KEY,'stationery_event_log_v1');
  assert.equal(techo.inventory.DEFAULT_KIND,'consumable');
  assert.equal(doll.inventory.KEY,'doll_inventory_v1');
  assert.equal(doll.events.KEY,'doll_event_log_v1');
  assert.equal(doll.inventory.DEFAULT_KIND,'durable');
  const T=techo.inventory,D=doll.inventory,E=doll.events;
  const tInventory=JSON.stringify(T.createItem(T.empty(),{name:'notebook',price:'800円'},'notebook'));
  const tEvents=JSON.stringify(techo.events.newEvent(techo.events.empty(),{name:'Stationery',date:'2026-11-28'},'stationery'));
  const store=new Storage({[T.KEY]:tInventory,[techo.events.KEY]:tEvents});
  const event=E.newEvent(E.read(store),{name:'Doll market',date:'2026-11-29',ticket:'無料'},'market');
  store.setItem(E.KEY,JSON.stringify(event));
  E.saveNewPurchase(store,'market',{name:'Wig',category:'Wigs',price:'1,500円'},{id:'purchase',inventoryId:'wig'});
  assert.equal(E.eventSpending(E.eventById(E.read(store),'market')).amount,1500);
  assert.equal(D.itemById(D.read(store),'wig').kind,'durable');
  assert.equal(D.placement(D.itemById(D.read(store),'wig')),'stock');
  const stock=D.read(store);
  const system=D.saveGroup(stock,{name:'My doll',memberIds:['wig'],primaryId:'wig'},null,'my-doll');
  assert.equal(D.groupById(system,'my-doll').name,'My doll');
  assert.deepEqual(plain(D.members(system,'my-doll').map(item=>item.name)),['Wig']);
  assert.equal(D.placement(D.itemById(system,'wig')),'system');
  assert.ok(D.collectionSpending(D.members(system,'my-doll'),E.purchasePrices(E.read(store))).amount===1500);
  store.setItem(D.KEY,JSON.stringify(system));
  assert.equal(store.getItem(T.KEY),tInventory);
  assert.equal(store.getItem(techo.events.KEY),tEvents);
  assert.ok(store.writes.every(key=>key===D.KEY||key===E.KEY));
});

test('legacy Doll physical items project into STOCK/SYSTEM without rewriting catalog or reference history',()=>{
  const legacy={
    sections:[{id:'body',name:'Set A',order:0}],
    items:[
      {id:'shoe',name:'Shoes',category:'long_term',status:'pending',img:'https://example.test/shoe.jpg',cost:2000,note:'Fits'},
      {id:'dress',name:'Dress',category:'long_term',status:'active',assignment:'body'},
      {id:'care',name:'Care materials',category:'consumable',status:'pending'},
      {id:'old',name:'Sold doll',status:'done',disposition:'sold'},
    ],
    catalogs:[{id:'catalog',name:'Reference catalog'}],refs:[{id:'ref',name:'Reference art'}],
  };
  const legacyRaw=JSON.stringify(legacy),store=new Storage({doll_db2:legacyRaw});
  const D=doll.inventory,first=D.read(store),second=D.read(store);
  assert.deepEqual(plain(first),plain(second));
  assert.deepEqual(plain(first.items.map(item=>item.name)),['Shoes','Dress','Care materials']);
  const shoes=D.itemById(first,'legacy_item_shoe'),dress=D.itemById(first,'legacy_item_dress');
  assert.equal(shoes.price,'2000');
  assert.equal(shoes.image,'https://example.test/shoe.jpg');
  assert.equal(shoes.note,'Fits');
  assert.equal(shoes.kind,'durable');
  assert.equal(D.itemById(first,'legacy_item_care').kind,'consumable');
  assert.equal(D.placement(shoes),'stock');
  assert.equal(D.placement(dress),'system');
  assert.equal(D.groupById(first,dress.groupId).name,'Set A');
  assert.equal(dress.price,'');
  assert.equal(techo.inventory.read(store).items.length,0);
  assert.equal(store.writes.length,0);
  assert.equal(store.getItem('doll_db2'),legacyRaw);
  const emptied=D.empty();
  store.setItem(D.KEY,JSON.stringify(emptied));
  assert.equal(D.read(store).items.length,0,'do not resurrect superseded legacy items');
  assert.equal(store.getItem('doll_db2'),legacyRaw);
  const invalid=new Storage({doll_db2:'{"items":{}}'});
  assert.throws(()=>D.read(invalid),/invalid-doll-legacy/);
  assert.equal(invalid.writes.length,0);
});

test('Doll uses exactly the shared Techo surfaces with separate sync and backup keys',()=>{
  const html=read('bjd.html'),techoHtml=read('techo.html'),legacy=read('bjd-legacy.html');
  for(const name of ['techo-tags.css','techo-inventory.css','stationery-events.css','techo-inventory-model.js','techo-inventory.js','stationery-events-model.js','stationery-events.js']){
    assert.ok(html.includes(name+'?v='),name);
    assert.ok(techoHtml.includes(name+'?v='),name);
  }
  assert.ok(html.indexOf("window.PhysicalArchiveModule='doll'")<html.indexOf('techo-inventory-model.js?v='));
  assert.doesNotMatch(techoHtml,/PhysicalArchiveModule='doll'/);
  assert.deepEqual(Array.from(html.matchAll(/id="tab-(\w+)"[^>]*>(\w+)<\/button>/g),m=>m[2]),['EVENT','STOCK','SYSTEM']);
  assert.match(html,/class="view active" id="viewSystem"/);
  assert.match(html,/href="bjd-legacy.html">Legacy/);
  assert.match(legacy,/DB_KEY='doll_db2'/);
  assert.match(legacy,/id="viewCatalog"/);
  assert.match(legacy,/id="viewRef"/);
  assert.match(legacy,/href="bjd.html">← Doll/);
  assert.match(read('cloud-sync.js'),/'bjd\.html': \['doll_db2', 'doll_inventory_v1', 'doll_event_log_v1'\]/);
  assert.match(read('cloud-sync.js'),/'bjd-legacy\.html': \['doll_db2'\]/);
  for(const key of ['doll_db2','doll_inventory_v1','doll_event_log_v1'])assert.ok(read('backup.html').includes("key:'"+key+"'"));
  assert.match(read('stationery-events.js'),/T\.ARCHIVE==='techo'\?'stationery_event_view_v2':T\.ARCHIVE\+'_event_view_v1'/);
  assert.match(read('techo-inventory.js'),/pageKey=place=>M\.ARCHIVE\+'_'/);
});

function shell(url){
  const source=read('bjd.html').match(/<script>\n'use strict';[\s\S]*?<\/script>/)[0].slice(8,-9);
  const calls=[];
  function node(id,active=false){
    const classes=new Set(active?['active']:[]);
    return {id,attrs:{},classList:{toggle(key,value){if(value)classes.add(key);else classes.delete(key);},contains:key=>classes.has(key)},setAttribute(key,value){this.attrs[key]=value;}};
  }
  const views=['viewEvents','viewInventory','viewSystem'].map(id=>node(id,id==='viewSystem'));
  const tabs=['events','stock','system'].map(key=>node('tab-'+key,key==='system'));
  const window={
    location:new URL(url),scrollY:0,
    scrollTo(x,y){this.scrollY=y;},
    history:{state:null,replaceState(state,title,next){window.location=new URL(next,window.location);}},
    StationeryEventsPage:{refresh(){calls.push('event');}},
    TechoInventoryPage:{refresh(){calls.push('inventory');},mount(){calls.push('mount');}}
  };
  const ctx=vm.createContext({window,document:{querySelectorAll:selector=>selector==='.view'?views:tabs},URL,URLSearchParams});
  vm.runInContext(source,ctx);
  return {window,views,tabs,calls,switchTab:key=>ctx.switchTechoTab(key),active:()=>views.find(view=>view.classList.contains('active')).id};
}
test('Doll opens SYSTEM by default and remembers URL page, retains scroll and preserves item deep links',()=>{
  const s=shell('https://unit.test/bjd.html');
  assert.equal(s.active(),'viewSystem');
  assert.equal(s.window.location.searchParams.get('tab'),'system');
  s.window.scrollY=234;s.switchTab('events');
  assert.equal(s.window.scrollY,0);
  assert.equal(s.active(),'viewEvents');
  s.window.scrollY=100;s.switchTab('stock');
  assert.equal(s.active(),'viewInventory');
  assert.equal(s.window.location.searchParams.get('tab'),'stock');
  assert.equal(shell(s.window.location.href).active(),'viewInventory');
  s.switchTab('system');assert.equal(s.window.scrollY,234);
  s.switchTab('events');assert.equal(s.window.scrollY,100);
  assert.deepEqual(s.tabs.map(tab=>tab.attrs['aria-current']),['page','false','false']);
  const link=shell('https://unit.test/bjd.html?inventoryItem=test&tab=events');
  assert.equal(link.active(),'viewInventory');
  assert.equal(link.window.location.searchParams.get('inventoryItem'),'test');
  assert.equal(link.calls.at(-1),'mount');
});

function restoreArchive(mode,stored){
  const index=read('index.html');
  const source=index.slice(index.indexOf('  function entryOrderKey(card)'),index.indexOf('  function restoreAll(){'));
  const order=['doll','book','food-archive','techo','cinema','collect-topic-2'];
  const href={book:'reading.html',doll:'bjd.html','food-archive':'fandom.html','collect-topic-2':'cinema.html?module=animation',cinema:'cinema.html',techo:'techo.html'};
  const children=order.map(id=>({dataset:{entryId:id},getAttribute:key=>key==='href'?href[id]||null:null}));
  const grid={dataset:{section:'collect'},querySelectorAll:()=>children,appendChild(card){children.splice(children.indexOf(card),1);children.push(card);}};
  const storage=new Storage(stored);
  const ctx=vm.createContext({window:{innerWidth:mode==='desktop'?1000:375},localStorage:storage,grids:[grid],canonicalOrders:{}});
  vm.runInContext(source,ctx);
  ctx.restoreOrder(grid);
  return {order:children.map(card=>card.dataset.entryId),storage};
}
test('home moves Doll and Techo to the first column once on desktop and mobile',()=>{
  for(const mode of ['desktop','mobile']){
    const key=version=>'entry_order_v'+version+'_'+mode+'_collect';
    const [v3,v4,v5,v6,v7,v8]=[3,4,5,6,7,8].map(key);
    const defaultOrder=['doll','book','food-archive','techo','cinema','collect-topic-2'];
    const previousOrder=['book','doll','food-archive','cinema','techo','collect-topic-2'];
    const custom=['collect-topic-2','techo','book','cinema','doll','food-archive'];
    assert.deepEqual(restoreArchive(mode,{}).order,defaultOrder);
    const previous=restoreArchive(mode,{[v7]:JSON.stringify(previousOrder)});
    assert.deepEqual(previous.order,defaultOrder);
    assert.deepEqual(JSON.parse(previous.storage.getItem(v7)),previousOrder);
    assert.deepEqual(JSON.parse(previous.storage.getItem(v8)),defaultOrder);
    const old=restoreArchive(mode,{[v4]:JSON.stringify(custom)});
    assert.deepEqual(old.order,['doll','food-archive','book','techo','cinema','collect-topic-2']);
    assert.deepEqual(JSON.parse(old.storage.getItem(v4)),custom);
    assert.deepEqual(JSON.parse(old.storage.getItem(v8)),old.order);
    const earlier=restoreArchive(mode,{[v3]:JSON.stringify(['cinema','techo','food-archive','book','doll','collect-topic-2'])});
    assert.deepEqual(earlier.order,defaultOrder);
    const priorDoll=restoreArchive(mode,{[v5]:JSON.stringify(['book','doll','kitchen.html','cinema','techo','collect-topic-2'])});
    assert.deepEqual(priorDoll.order,earlier.order);
    const priorArchive=restoreArchive(mode,{[v6]:JSON.stringify(custom)});
    assert.deepEqual(priorArchive.order,['doll','cinema','book','techo','food-archive','collect-topic-2']);
    assert.deepEqual(JSON.parse(priorArchive.storage.getItem(v6)),custom);
    const previousCustom=restoreArchive(mode,{[v7]:JSON.stringify(custom)});
    assert.deepEqual(previousCustom.order,['doll','cinema','book','techo','collect-topic-2','food-archive']);
    const manuallyReordered=restoreArchive(mode,{[v7]:JSON.stringify(previousOrder),[v8]:JSON.stringify(custom)});
    assert.deepEqual(manuallyReordered.order,custom);
    assert.equal(manuallyReordered.storage.writes.length,0);
  }
});
