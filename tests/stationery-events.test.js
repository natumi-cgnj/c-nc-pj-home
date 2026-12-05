const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const M=require('../stationery-events-model.js');
const T=require('../techo-inventory-model.js');

function base(){
  let state=M.newEvent(M.empty(),{name:'纸博 A',date:'2026-11-20',location:'大阪',poster:'https://example.test/a.jpg',note:'很开心',happy:['遇到喜欢的系列','  ','聊了几句'],interesting:['意外碰到旧款']},'a');
  return M.newEvent(state,{name:'市集 B',date:'2026-11-28',location:'难波'},'b');
}
class MemoryStorage {
  constructor(values={}){this.data=new Map(Object.entries(values));this.writes=[];this.fail=null;}
  getItem(key){return this.data.get(key)??null;}
  setItem(key,value){if(key===this.fail)throw new Error('quota');this.data.set(key,String(value));this.writes.push(key);}
  removeItem(key){this.data.delete(key);}
}
test('attended events retain objective fields and legacy summary content',()=>{
  let state=base();
  assert.deepEqual(M.sortedEvents(state).map(e=>e.id),['b','a']);
  const before=M.eventById(state,'a');
  assert.equal(before.poster,'https://example.test/a.jpg');
  assert.equal(before.note,'很开心');
  assert.deepEqual(before.happy,['遇到喜欢的系列','聊了几句']);
  assert.deepEqual(before.interesting,['意外碰到旧款']);
  assert.deepEqual(before.memory,['遇到喜欢的系列','聊了几句','意外碰到旧款']);
  state=M.addWish(state,'a',{name:'mt',reason:'expensive'},'w');
  state=M.updateEvent(state,'a',{note:'改了一句',happy:['又买到喜欢的']});
  assert.equal(M.eventById(state,'a').missed.length,1);
  assert.deepEqual(M.eventById(state,'a').happy,['又买到喜欢的']);
  assert.deepEqual(M.eventById(state,'a').memory,['又买到喜欢的','意外碰到旧款']);
  state=M.updateEvent(state,'a',{memory:['只保留想记的事']});
  state=M.updateEvent(state,'a',{location:'梅田',happy:['旧客户端的字段']});
  assert.deepEqual(M.eventById(M.normalize(state),'a').memory,['只保留想记的事']);
  state=M.updateEvent(state,'a',{memory:[]});
  assert.deepEqual(M.eventById(M.normalize(state),'a').memory,[]);
  assert.throws(()=>M.newEvent(state,{name:'invalid',date:'2026-02-30'}),/invalid-date/);
});
test('new purchases create exactly one actual inventory item without overwriting earlier records or groups',()=>{
  const prior=T.createItem(T.empty(),{name:'已有收藏',kind:'durable',inUse:true,category:'本子'},'old');
  let {state,inventory,record,created}=M.addPurchase(base(),prior,'b',{name:'Rollbahn',category:'本子',kind:'durable',image:'https://example.test/book.jpg',price:'880円',note:'展会限定'},{id:'p',inventoryId:'book'});
  assert.equal(created,true);
  assert.equal(record.inventoryId,'book');
  assert.equal(record.price,'880円');
  assert.equal(inventory.items.length,2);
  assert.equal(T.itemById(inventory,'book').kind,'durable');
  assert.equal(T.itemById(inventory,'book').remaining,'new');
  assert.equal(T.itemById(inventory,'book').image,'https://example.test/book.jpg');
  assert.equal(T.itemById(inventory,'book').price,'880円','a new physical purchase retains its acquisition price');
  assert.deepEqual(T.itemById(inventory,'old'),T.itemById(prior,'old'));
  assert.equal(prior.items.length,1);
  inventory=T.setUsing(inventory,'book',true);
  state=M.updatePurchase(state,'b','p',{name:'更正展会记录'});
  assert.equal(T.itemById(inventory,'book').name,'Rollbahn');
  assert.equal(T.isUsing(T.itemById(inventory,'book')),true);
  assert.equal(M.purchaseById(state,'b','p').inventoryId,'book');
  state=M.removePurchase(state,'b','p');
  assert.equal(M.eventById(state,'b').purchases.length,0);
  assert.equal(inventory.items.length,2,'deleting history never deletes physical inventory');
});
test('retroactive event records can link an existing physical item without making a duplicate',()=>{
  const inventory=T.createItem(T.empty(),{name:'已经录入的本子',kind:'durable',category:'本子',inUse:true},'existing');
  const result=M.addPurchase(base(),inventory,'a',{price:'1200円'},{id:'p',existingItemId:'existing'});
  assert.equal(result.created,false);
  assert.deepEqual(T.itemById(result.inventory,'existing'),{...T.itemById(inventory,'existing'),price:'1200円'});
  assert.equal(result.inventory.items.length,1);
  assert.equal(result.record.name,'已经录入的本子');
  assert.equal(result.record.inventoryId,'existing');
  assert.throws(()=>M.addPurchase(result.state,inventory,'b',{name:'same'},{existingItemId:'existing'}),/duplicate-inventory-link/);
  assert.throws(()=>M.addPurchase(result.state,inventory,'b',{name:'missing'},{existingItemId:'missing'}),/missing-inventory-item/);
  const withPrice=T.createItem(inventory,{name:'有价格的库存',price:'660円',kind:'durable'},'priced');
  const linked=M.addPurchase(result.state,withPrice,'a',{price:''},{id:'p-priced',existingItemId:'priced'});
  assert.equal(linked.record.price,'660円','linking an item can reuse its already recorded price');
  assert.equal(linked.inventory,withPrice);
});
test('all missed reasons create cart references; removing from the cart never alters or deletes the event record',()=>{
  let state=base();
  for(const [i,reason] of M.REASONS.entries()){
    state=M.addWish(state,i%2?'a':'b',{name:'想买的 '+i,reason,note:'理由补充',price:'1600円'},'wish-'+i);
  }
  assert.equal(state.cart.length,4);
  const original=JSON.stringify(M.wishById(state,'b','wish-0'));
  state=M.setCartActive(state,'b','wish-0',false);
  assert.equal(state.cart.length,3);
  assert.equal(JSON.stringify(M.wishById(state,'b','wish-0')),original);
  state=M.setCartActive(state,'b','wish-0',true);
  state=M.setCartActive(state,'b','wish-0',true);
  assert.equal(state.cart.length,4,'restoring the same cart item is idempotent');
  assert.equal(M.cartRows(state)[0].wish.id,'wish-0');
  assert.equal(JSON.stringify(M.wishById(state,'b','wish-0')),original);
  state=M.updateWish(state,'a','wish-1',{note:'补充理由'});
  assert.equal(M.wishById(state,'a','wish-1').note,'补充理由');
  assert.equal(state.cart.length,4);
  state=M.removeWish(state,'a','wish-1');
  assert.equal(state.cart.length,3);
  assert.ok(!M.wishById(state,'a','wish-1'));
  state=M.removeEvent(state,'b');
  assert.equal(state.cart.length,1);
  assert.equal(state.events.length,1);
});
test('persisted purchases are a two-key local write, with rollback and no automatic recreation on reload',()=>{
  const store=new MemoryStorage({[M.KEY]:JSON.stringify(base()),[T.KEY]:JSON.stringify(T.empty()),techo_archive_db:'original'});
  const oldLog=store.getItem(M.KEY),oldInventory=store.getItem(T.KEY);
  store.fail=M.KEY;
  assert.throws(()=>M.saveNewPurchase(store,'a',{name:'one',kind:'consumable'},{id:'purchase',inventoryId:'item'}),/quota/);
  assert.equal(store.getItem(M.KEY),oldLog);
  assert.equal(store.getItem(T.KEY),oldInventory);
  store.fail=null;
  M.saveNewPurchase(store,'a',{name:'one',kind:'consumable'},{id:'purchase',inventoryId:'item'});
  assert.equal(T.read(store).items.length,1);
  assert.equal(M.read(store).events.find(e=>e.id==='a').purchases.length,1);
  const written=store.writes.length;
  assert.throws(()=>M.saveNewPurchase(store,'a',{name:'one',kind:'consumable'},{id:'purchase',inventoryId:'item'}),/duplicate-id/);
  assert.equal(store.writes.length,written);
  store.setItem(T.KEY,JSON.stringify(T.removeItem(T.read(store),'item')));
  const writesBefore=store.writes.length;
  const historical=M.read(store);
  assert.equal(M.purchaseById(historical,'a','purchase').name,'one');
  assert.equal(T.read(store).items.length,0);
  assert.equal(store.writes.length,writesBefore);
  assert.equal(store.getItem('techo_archive_db'),'original');
  store.setItem(M.KEY,'bad data');
  const afterMalformed=store.writes.length;
  assert.throws(()=>M.read(store));
  assert.equal(store.writes.length,afterMalformed);
  const fresh=new MemoryStorage();
  assert.deepEqual(M.read(fresh),M.empty());
  assert.equal(fresh.writes.length,0);
});
test('event log retains its synchronized key and backup inside the first Techo tab',()=>{
  const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
  assert.match(read('cloud-sync.js'),/'stationery_event_log_v1'/);
  assert.match(read('cloud-sync.js'),/'stationery-events.html': \['stationery_event_log_v1', 'techo_inventory_v1'\]/);
  assert.match(read('backup.html'),/key:'stationery_event_log_v1'/);
  assert.match(read('cloud-sync.js'),/'techo.html': \[[^\]]*'stationery_event_log_v1'[^\]]*\]/);
  assert.doesNotMatch(read('index.html'),/data-entry-id="stationery-events-slot"/);
  assert.match(read('techo.html'),/id="viewEvents"><div id="seRoot"/);
  assert.match(read('techo.html'),/stationery-events-model\.js/);
  assert.match(read('stationery-events.html'),/location\.replace\('techo\.html'/);
  assert.match(read('app-back.js'),/StationeryEventsPage\?\.back/);
  assert.doesNotMatch(read('stationery-events.js'),/data-action="open-inventory"/);
  assert.match(read('stationery-events-model.js'),/inventoryId/);
  assert.match(read('techo-inventory.js'),/get\('inventoryItem'\)/);
});

test('Events has a five-field objective editor and a separate subjective editor',()=>{
  const source=fs.readFileSync(path.join(__dirname,'..','stationery-events.js'),'utf8');
  const basic=source.match(/<form class="se-form" id="seEventForm"[\s\S]*?<\/form>/)[0];
  const summary=source.match(/<form class="se-form" id="seSummaryForm"[\s\S]*?<\/form>/)[0];
  for(const id of ['seEventName','seEventDate','seEventLocation','seEventTicket'])assert.match(basic,new RegExp('id="'+id+'"'));
  assert.match(basic,/imageEditor\('Event',true\)/);
  assert.doesNotMatch(basic,/textarea|seEventNote|seEventMemory|seEventHappy|seEventInteresting/);
  assert.match(summary,/id="seEventNote"/);
  assert.equal(Array.from(summary.matchAll(/<textarea\b/g)).length,1);
  assert.doesNotMatch(summary,/seEventMemory|seEventHappy|seEventInteresting/);
  assert.doesNotMatch(summary,/seEventName|seEventDate|seEventLocation|seEventTicket|imageEditor\(/);
  assert.match(source,/signature\(basicSnapshot\(existing\)\)!==draft.original/);
  assert.match(source,/signature\(summarySnapshot\(existing\)\)!==draft.original/);
});
test('event rows expand independently in the log and retain a one-column desktop layout',()=>{
  const source=fs.readFileSync(path.join(__dirname,'..','stationery-events.js'),'utf8');
  const css=fs.readFileSync(path.join(__dirname,'..','stationery-events.css'),'utf8');
  assert.match(source,/class="se-event-entry"[\s\S]*?aria-expanded="[\s\S]*?class="se-event-expanded"/);
  assert.match(source,/expandedIds\.has\(id\)\)expandedIds\.delete\(id\);else expandedIds\.add\(id\)/);
  assert.doesNotMatch(source,/id="seDetailView"|navigate\('detail'\)/);
  assert.match(css,/\.se-event-list\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
  assert.doesNotMatch(css,/\.se-event-list\{[^}]*repeat\(2/);
});

test('ticket information is optional, accepts yen and free admission, and survives later record changes',()=>{
  let state=base();
  assert.equal(M.eventById(state,'a').ticket,'');
  state=M.updateEvent(state,'a',{ticket:'800円'});
  assert.equal(M.eventById(state,'a').ticket,'800円');
  assert.equal(M.eventById(state,'a').note,'很开心');
  state=M.updateEvent(state,'a',{happy:['新的感想']});
  state=M.addWish(state,'a',{name:'胶带',reason:'sold-out'},'ticket-wish');
  assert.equal(M.eventById(M.normalize(state),'a').ticket,'800円');
  state=M.newEvent(state,{name:'免费展会',date:'2026-11-28',ticket:0},'free');
  assert.equal(M.eventById(state,'free').ticket,'0');
  state=M.updateEvent(state,'free',{ticket:'無料'});
  assert.equal(M.eventById(state,'free').ticket,'無料');
});
test('the event row shows only known item spending on the right, keeping the ticket separate and dropping the arrow',()=>{
  const source=fs.readFileSync(path.join(__dirname,'..','stationery-events.js'),'utf8');
  const css=fs.readFileSync(path.join(__dirname,'..','stationery-events.css'),'utf8');
  assert.match(source,/ticket:\['チケット','チケット','チケット'\]/);
  assert.match(source,/class="se-event-ticket"[\s\S]*?ticketAmount\(event.ticket\)/);
  assert.match(source,/class="se-event-spend"/);
  assert.match(source,/M.eventSpending\(event\)/);
  assert.doesNotMatch(source,/class="se-event-tallies"|eventTallies\(/);
  assert.doesNotMatch(css,/se-event-card[^{}]*::after|se-event-tally/);
});

test('legacy source and bundle fields survive storage without overriding entered spending amounts',()=>{
  let state=M.updateEvent(base(),'a',{ticket:'500円'}),inventory=T.empty();
  for(const [id,fields] of [
    ['p1',{name:'手账本',price:'￥１２，０００'}],
    ['p2',{name:'贴纸',price:'550円',bundle:'纸品'}],
    ['p3',{name:'便签',price:'JPY 450',bundle:'纸品'}],
    ['p4',{name:'特典',price:'無料',source:'bonus'}],
    ['p5',{name:'抽奖',price:'300円',source:'bonus',bundle:'抽奖所得'}],
    ['p6',{name:'待补价格',price:''}]
  ]){
    const result=M.addPurchase(state,inventory,'a',fields,{id,inventoryId:'inventory-'+id});
    state=result.state;inventory=result.inventory;
  }
  state=M.normalize(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(M.eventSpending(M.eventById(state,'a')),{amount:13300,known:5,unknown:1});
  assert.deepEqual(M.spending(M.eventById(state,'a').purchases.filter(p=>p.bundle==='纸品')),{amount:1000,known:2,unknown:0});
  assert.equal(M.purchaseById(state,'a','p1').source,'bought');
  assert.equal(M.purchaseById(state,'a','p4').source,'bonus');
  assert.equal(M.purchaseById(state,'a','p5').bundle,'抽奖所得');
  assert.equal(M.purchaseById(state,'a','p6').price,'');
  assert.equal(M.parseYen('无料'),0);assert.equal(M.parseYen('無料'),0);
  assert.equal(M.parseYen('不明'),null);assert.equal(M.parseYen('100〜200円'),null);
  assert.equal(M.parseYen('10,00円'),null);assert.equal(M.parseYen(''),null);
  state=M.updatePurchase(state,'a','p6',{price:0,source:'bonus',bundle:'抽奖所得'});
  assert.deepEqual(M.eventSpending(M.eventById(state,'a')),{amount:13300,known:6,unknown:0});
  assert.equal(M.purchaseById(state,'a','p6').inventoryId,'inventory-p6');
  assert.equal(inventory.items.length,6);
});

test('legacy LOG and custom categories become ordered editable pages; deletion moves records to the first remaining page',()=>{
  const old={version:1,categories:[{id:'friends',name:'朋友去的展会'}],events:[
    {id:'legacy',name:'旧展会',date:'2026-11-10',poster:'https://example.test/p.jpg',ticket:'無料',note:'记忆',happy:['旧开心点'],interesting:['旧有意思'],purchases:[{id:'p',inventoryId:'inventory-old',name:'旧本子',price:'1100円'}],missed:[]},
    {id:'friend-event',name:'朋友代购',date:'2026-11-11',categoryId:'friends',purchases:[],missed:[]}
  ],cart:[]};
  let state=M.normalize(old);
  assert.deepEqual(state.categories,[{id:M.DEFAULT_CATEGORY_ID,name:'LOG',heading:'Attended Events'},{id:'friends',name:'朋友去的展会',heading:'朋友去的展会'}]);
  assert.equal(M.eventsInCategory(state)[0].categoryId,M.DEFAULT_CATEGORY_ID);
  assert.equal(M.eventsInCategory(state,'friends')[0].id,'friend-event');
  assert.equal(M.purchaseById(state,'legacy','p').source,'bought');
  assert.equal(M.purchaseById(state,'legacy','p').inventoryId,'inventory-old');
  assert.deepEqual(M.eventById(state,'legacy').memory,['旧开心点','旧有意思']);
  state=M.addCategory(state,'线下活动','offline');
  assert.throws(()=>M.addCategory(state,'LOG','bad'),/duplicate-category/);
  assert.throws(()=>M.addCategory(state,'CART','bad'),/duplicate-category/);
  state=M.renameCategory(state,M.DEFAULT_CATEGORY_ID,'VISITS');
  assert.equal(M.categoryById(state,M.DEFAULT_CATEGORY_ID).heading,'Attended Events');
  state=M.setCategoryHeading(state,M.DEFAULT_CATEGORY_ID,'My Visits');
  assert.equal(M.categoryById(state,M.DEFAULT_CATEGORY_ID).name,'VISITS');
  state=M.addWish(state,'legacy',{name:'胶带',reason:'sold-out'},'wish');
  state=M.updateEvent(state,'legacy',{categoryId:'friends'});
  assert.equal(M.eventsInCategory(state).length,0);
  assert.equal(M.eventsInCategory(state,'friends').length,2);
  assert.equal(M.cartRows(state)[0].event.id,'legacy');
  state=M.renameCategory(state,'friends','FRIENDS');
  assert.equal(M.categoryById(state,'friends').heading,'朋友去的展会');
  assert.throws(()=>M.updateEvent(state,'legacy',{categoryId:'missing'}),/missing-category/);
  const reordered=M.reorderCategories(state,['offline','friends',M.DEFAULT_CATEGORY_ID]);
  assert.deepEqual(state.categories.map(c=>c.id),[M.DEFAULT_CATEGORY_ID,'friends','offline']);
  assert.deepEqual(reordered.categories.map(c=>c.id),['offline','friends',M.DEFAULT_CATEGORY_ID]);
  assert.throws(()=>M.reorderCategories(reordered,['offline','offline',M.DEFAULT_CATEGORY_ID]),/stale/);
  state=M.removeCategory(reordered,'friends');
  state=M.removeCategory(state,M.DEFAULT_CATEGORY_ID);
  state=M.normalize(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(state.categories.map(c=>c.id),['offline'],'deleted LOG must not return on reload');
  const record=M.eventById(state,'legacy');
  assert.equal(record.categoryId,'offline');assert.equal(M.eventsInCategory(state).length,2);
  assert.equal(record.note,'记忆');assert.equal(record.poster,'https://example.test/p.jpg');assert.equal(record.ticket,'無料');
  assert.equal(record.missed.length,1);assert.equal(M.cartRows(state).length,1);assert.equal(record.purchases[0].inventoryId,'inventory-old');
  assert.throws(()=>M.removeCategory(state,'offline'),/last-category/);
});

function eventView(seed,inventory=T.empty(),options={}){
  const vm=require('node:vm');
  const src=fs.readFileSync(path.join(__dirname,'..','stationery-events.js'),'utf8');
  const nodes=new Map(),listeners=new Map(),timers=new Map(),confirmations=[];
  let timer=0,capture=null,topBarHeight=options.topBarHeight,headerResize;
  function element(id){
    if(nodes.has(id))return nodes.get(id);
    const classes=new Set(),handlers=new Map();
    const node={id,value:'',innerHTML:'',textContent:'',hidden:false,open:false,disabled:false,dataset:{},style:{setProperty(key,value){this[key]=value;}},handlers,scrollLeft:0,
      classList:{toggle(k,v){v?classes.add(k):classes.delete(k);},contains(k){return classes.has(k);}},
      setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];},
      querySelectorAll(selector){
        if(id==='seCustomTabs'&&selector==='[data-category]')return Array.from(this.innerHTML.matchAll(/data-category="([^"]+)"/g),([_,category],i)=>({dataset:{category},getBoundingClientRect:()=>({left:20+i*100,width:60,right:80+i*100})}));
        return [];
      },
      querySelector(){return {focus(){},scrollIntoView(){}};},
      getBoundingClientRect(){return {left:0,width:600,right:600};},
      setPointerCapture(id){capture=id;},hasPointerCapture(id){return capture===id;},releasePointerCapture(){capture=null;},
      addEventListener(k,fn){handlers.set(k,fn);},focus(){},showModal(){this.open=true;},close(){this.open=false;handlers.get('close')?.();}};
    nodes.set(id,node);return node;
  }
  element('viewEvents').classList.toggle('active',true);
  const storage=options.storage||new MemoryStorage({[M.KEY]:JSON.stringify(seed),[T.KEY]:JSON.stringify(inventory)});
  const sessionStorage=options.sessionStorage||new MemoryStorage();
  const w={StationeryEventsModel:M,TechoInventoryModel:T,localStorage:storage,sessionStorage,CloudSync:options.cloudSync,AppLanguage:{uiLanguage:'zh'},
    TechoTags:{render(id,choices,value){element(id).value=String(value??'');element(id+'Tags').choices=choices;}},
    scrollTo(){},confirm(message){confirmations.push(message);return true;},addEventListener(type,fn){listeners.set(type,fn);}};
  const topBar={getBoundingClientRect:()=>({height:topBarHeight})};
  if(topBarHeight!==undefined)w.ResizeObserver=class{constructor(callback){headerResize=callback;}observe(node){assert.equal(node,topBar);}};
  vm.runInNewContext(src,{window:w,document:{getElementById:element,querySelector:selector=>selector==='.top-bar'&&topBarHeight!==undefined?topBar:null},console,setTimeout(fn,ms){timers.set(++timer,{fn,ms});return timer;},clearTimeout(id){timers.delete(id);}});
  function target(action,extra={}){
    const dataset={action,...extra},button={dataset,disabled:false};
    return {closest(selector){
      if(selector==='[data-action]')return button;
      if(selector==='.se-tabs')return ['category-tab','delete-tab','cart'].includes(action)?element('seTabs'):null;
      if(selector.includes('category-tab')&&action==='category-tab')return button;
      if(selector.includes('#seLogHeading')&&action==='heading-tap')return button;
      return null;
    }};
  }
  const event=(action,extra={},x=50)=>({target:target(action,extra),button:0,pointerId:1,clientX:x,clientY:15,preventDefault(){}});
  const click=(action,extra={},detail=0)=>{
    const ev={...event(action,extra),detail};element('seRoot').handlers.get('pointerdown')(ev);listeners.get('pointerup')(ev);element('seRoot').handlers.get('click')(ev);
  };
  function runTimers(delay){
    for(const [id,pending] of [...timers])if(pending.ms===delay){timers.delete(id);pending.fn();}
  }
  function hold(id,x=150){
    const ev=event('category-tab',{id},x);element('seRoot').handlers.get('pointerdown')(ev);
    const pending=Array.from(timers).find(([_,timer])=>timer.ms===460);
    assert.ok(pending,'long press timer is set');
    timers.delete(pending[0]);pending[1].fn();
    return ev;
  }
  function release(ev){listeners.get('pointerup')(ev);}
  const submit=id=>element(id).handlers.get('submit')({preventDefault(){}});
  function productGesture(spec,key,kind='pointer'){
    const list={dataset:{sortScope:spec.scope,sortEvent:spec.eventId||'',sortGroup:spec.group||''},children:[],isConnected:true,
      insertBefore(row,before){this.children.splice(this.children.indexOf(row),1);this.children.splice(before?this.children.indexOf(before):this.children.length,0,row);}};
    for(const id of M.sortKeys(M.read(storage),spec)){
      const classes=new Set();
      const row={dataset:{sortKey:id},parentElement:list,classList:{toggle(k,v){v?classes.add(k):classes.delete(k);},contains(k){return classes.has(k);}},
        getBoundingClientRect(){return {top:list.children.indexOf(row)*80,height:80};}};
      list.children.push(row);
    }
    const row=list.children.find(node=>node.dataset.sortKey===key);
    assert.ok(row,'sortable product is in the requested list');
    const handle={closest:selector=>selector==='[data-sort-key]'?row:null};
    const target={closest:selector=>selector==='[data-sort-handle]'?handle:null};
    const x=20,startY=row.getBoundingClientRect().top+20;
    let prevented=false;
    const pointer=y=>({target,button:0,pointerType:'mouse',pointerId:23,clientX:x,clientY:y,preventDefault(){prevented=true;}});
    const touch=(y,end=false)=>{const point={identifier:23,clientX:x,clientY:y};return {target,touches:end?[]:[point],changedTouches:[point],cancelable:true,preventDefault(){prevented=true;}};};
    const handlers=element('seRoot').handlers;
    if(kind==='touch')handlers.get('touchstart')(touch(startY));else handlers.get('pointerdown')(pointer(startY));
    return {list,row,
      activate(){const pending=Array.from(timers).find(([_,timer])=>timer.ms===460);assert.ok(pending,'product long press timer');timers.delete(pending[0]);pending[1].fn();},
      pending:()=>Array.from(timers.values()).some(timer=>timer.ms===460),
      move(y){prevented=false;if(kind==='touch')handlers.get('touchmove')(touch(y));else listeners.get('pointermove')(pointer(y));return prevented;},
      finish(cancelled=false){if(kind==='touch')handlers.get(cancelled?'touchcancel':'touchend')(touch(startY,true));else listeners.get(cancelled?'pointercancel':'pointerup')(pointer(startY));},
      keys:()=>list.children.map(node=>node.dataset.sortKey)};
  }
  return {element,click,hold,release,move:ev=>listeners.get('pointermove')(ev),submit,runTimers,productGesture,resizeHeader:height=>{topBarHeight=height;headerResize?.();},read:()=>M.read(storage),readInventory:()=>T.read(storage),storage,sessionStorage,emit:(type,event)=>listeners.get(type)?.(event),w,confirmations};
}

test('Events permits independent title and tab renaming, long-press reordering, safe deletion and category moves',()=>{
  const seed=M.addWish(M.newEvent(M.empty(),{name:'之前的展会',date:'2026-11-13',ticket:'500円'},'old'),'old',{name:'待买贴纸',reason:'sold-out'},'wish');
  const {element,click,hold,release,move,submit,read,w,confirmations}=eventView(seed);
  const log=M.DEFAULT_CATEGORY_ID;
  assert.match(element('seLogList').innerHTML,/之前的展会/);
  assert.equal(element('seLogHeading').textContent,'Attended Events');
  click('heading-tap');click('heading-tap');assert.equal(element('seCategoryDialog').open,true);
  element('seCategoryName').value='Visited';submit('seCategoryForm');
  assert.equal(element('seLogHeading').textContent,'Visited');
  assert.equal(M.categoryById(read(),log).name,'LOG');
  click('new-category');element('seCategoryName').value='FRIENDS';submit('seCategoryForm');
  const cat=read().categories.find(c=>c.name==='FRIENDS').id;
  assert.equal(element('seLogHeading').textContent,'FRIENDS');
  assert.doesNotMatch(element('seLogList').innerHTML,/之前的展会/);
  click('new-event');assert.equal(element('seEventCategoryField').hidden,true);
  element('seEventName').value='帮我代购的展会';element('seEventDate').value='2026-11-28';element('seEventTicket').value='無料';
  submit('seEventForm');assert.equal(M.eventsInCategory(read(),cat)[0].name,'帮我代购的展会');
  click('category-tab',{id:log});assert.match(element('seLogList').innerHTML,/之前的展会/);assert.doesNotMatch(element('seLogList').innerHTML,/帮我代购的展会/);
  click('open-event',{id:'old'});click('edit-event',{event:'old'});
  assert.equal(element('seEventCategoryField').hidden,false);assert.equal(element('seEventCategory').value,log);
  element('seEventCategory').value=cat;submit('seEventForm');
  assert.equal(element('seLogHeading').textContent,'FRIENDS');
  assert.equal(M.eventById(read(),'old').categoryId,cat);
  assert.equal(M.eventById(read(),'old').ticket,'500円');
  assert.match(element('seLogList').innerHTML,/之前的展会/);assert.match(element('seLogList').innerHTML,/帮我代购的展会/);
  click('cart');assert.match(element('seCartList').innerHTML,/待买贴纸/);
  click('open-source',{id:'old'});assert.equal(element('seLogHeading').textContent,'FRIENDS');
  assert.match(element('seLogList').innerHTML,/待买贴纸/);
  assert.equal(w.StationeryEventsPage.back(),true);assert.equal(element('seCartTab').classList.contains('active'),true);
  click('category-tab',{id:cat});click('category-tab',{id:cat});assert.equal(element('seCategoryDialog').open,true);
  element('seCategoryName').value='FRIEND';submit('seCategoryForm');
  assert.equal(M.categoryById(read(),cat).name,'FRIEND');assert.equal(element('seLogHeading').textContent,'FRIENDS');
  const press=hold(cat);
  assert.equal(element('seTabs').classList.contains('arranging'),true);
  assert.match(element('seCustomTabs').innerHTML,/class="se-tab-delete"/);
  move({...press,clientX:15});
  assert.deepEqual(read().categories.map(c=>c.id),[log,cat],'drag does not write before release');
  release({...press,clientX:15});
  assert.deepEqual(read().categories.map(c=>c.id),[cat,log]);
  const fresh=eventView(read());
  assert.equal(fresh.element('seLogView').classList.contains('active'),true);
  assert.equal(fresh.element('seLogHeading').textContent,M.categoryById(read(),log).heading,'the reordered rightmost category is the default');
  click('category-tab',{id:log});
  click('new-event');element('seEventName').value='LOG中的活动';element('seEventDate').value='2026-11-27';submit('seEventForm');
  click('delete-tab',{id:log});
  assert.equal(read().categories.length,2,'deletion requires arrange mode');
  release(hold(log));
  click('delete-tab',{id:log});
  assert.equal(read().categories.length,1);assert.equal(read().events.length,3);assert.equal(M.eventsInCategory(read(),cat).length,3);
  assert.equal(M.cartRows(read()).length,1);assert.match(confirmations.at(-1),/FRIEND/);
  assert.doesNotMatch(element('seCustomTabs').innerHTML,/class="se-tab-delete"/);
  const markup=element('seRoot').innerHTML;
  assert.match(markup,/<div class="se-subnav">[\s\S]*?id="seNewCategory"/);
  assert.match(markup,/<div class="se-list-actions">[\s\S]*?id="seNewEvent"/);
});

test('Events hides nested sections and bundles until opened, shows prices and retains inventory links',()=>{
  let seed=base(),inventory=T.empty();
  for(const [id,fields] of [
    ['book',{name:'蓝色手账',price:'1000円',kind:'durable'}],
    ['sticker',{name:'单张贴纸',price:'300円',bundle:'纸片'}],
    ['card',{name:'一笔笺',price:'200円',bundle:'纸片',source:'bonus'}],
    ['gift',{name:'特典小卡',price:'無料',source:'bonus'}]
  ]){
    const r=M.addPurchase(seed,inventory,'a',fields,{id,inventoryId:'inventory-'+id});seed=r.state;inventory=r.inventory;
  }
  seed=M.addWish(seed,'a',{name:'想要的笔',price:'800円',reason:'sold-out'},'wish');
  const {element,click,submit,read,readInventory}=eventView(seed,inventory);
  const html=()=>element('seLogList').innerHTML;
  assert.match(html(),/se-event-spend[^>]*>¥1,500</);
  assert.doesNotMatch(html(),/蓝色手账|单张贴纸|特典小卡|想要的笔/);
  click('open-event',{id:'a'});assert.match(html(),/RECORD&amp;MEMORY/);
  assert.doesNotMatch(html(),/遇到喜欢的系列/);
  click('toggle-section',{event:'a',section:'journal'});assert.match(html(),/遇到喜欢的系列/);
  click('toggle-section',{event:'a',section:'journal'});assert.doesNotMatch(html(),/遇到喜欢的系列/);
  assert.doesNotMatch(html(),/蓝色手账|单张贴纸|特典小卡|想要的笔/);
  click('toggle-section',{event:'a',section:'bought'});assert.doesNotMatch(html(),/自购|toggle-source|se-acquisition-source/);
  assert.match(html(),/蓝色手账/);assert.match(html(),/se-row-price"[^>]*>1000円</);
  assert.match(html(),/纸片/);assert.match(html(),/se-row-price">¥500</);
  assert.equal(Array.from(html().matchAll(/data-action="toggle-bundle"/g)).length,1,'one group even across legacy source types');
  assert.match(html(),/特典小卡/);assert.match(html(),/se-row-price"[^>]*>無料</);
  assert.doesNotMatch(html(),/单张贴纸|一笔笺|想要的笔|open-inventory/);
  click('toggle-bundle',{event:'a',bundle:'纸片'});assert.match(html(),/单张贴纸/);
  assert.match(html(),/一笔笺/);
  click('toggle-bundle',{event:'a',bundle:'纸片'});assert.doesNotMatch(html(),/单张贴纸|一笔笺/);assert.match(html(),/特典小卡/);
  click('toggle-bundle',{event:'a',bundle:'纸片'});
  click('toggle-section',{event:'a',section:'missed'});assert.match(html(),/想要的笔/);
  click('toggle-section',{event:'a',section:'bought'});assert.doesNotMatch(html(),/蓝色手账|单张贴纸/);assert.match(html(),/想要的笔/);
  click('toggle-section',{event:'a',section:'bought'});
  click('edit-purchase',{event:'a',id:'sticker'});
  assert.deepEqual(Array.from(element('seItemBundleTags').choices,c=>c.value),['纸片']);
  assert.doesNotMatch(element('seRoot').innerHTML,/seItemSource|取得方式/);
  assert.equal(element('seItemBundle').value,'纸片');
  element('seItemPrice').value='無料';submit('seItemForm');
  assert.equal(M.purchaseById(read(),'a','sticker').source,'bought','legacy source is preserved but no longer controls the UI or total');
  assert.equal(M.purchaseById(read(),'a','sticker').inventoryId,'inventory-sticker');
  assert.equal(T.itemById(readInventory(),'inventory-sticker').price,'無料');
  assert.equal(readInventory().items.length,4);assert.match(html(),/se-event-spend[^>]*>¥1,200</);
  click('add-purchase',{event:'a'});
  assert.equal(element('sePurchaseFields').hidden,false);
  element('seItemName').value='另外的赠品';element('seItemPrice').value='無料';element('seItemBundle').value='纸片';
  submit('seItemForm');
  const gift=M.eventById(read(),'a').purchases.find(item=>item.name==='另外的赠品');
  assert.equal(gift.bundle,'纸片');assert.equal(gift.price,'無料');
  assert.equal(readInventory().items.length,5);assert.match(html(),/se-event-spend[^>]*>¥1,200</);
  assert.match(html(),/另外的赠品/);
  click('edit-summary',{event:'a'});assert.equal(element('seEventNote').value,'很开心\n\n遇到喜欢的系列\n聊了几句\n意外碰到旧款');
  element('seEventNote').value='新的记录\n\n新的记忆';submit('seSummaryForm');
  assert.equal(M.eventById(read(),'a').note,'新的记录\n\n新的记忆');assert.deepEqual(M.eventById(read(),'a').memory,[]);
  assert.match(html(),/新的记忆/);
  assert.equal(M.eventById(read(),'a').location,'大阪');assert.equal(M.cartRows(read()).length,1);
});

test('linked EVENT rows and editors show current STOCK and SYSTEM details, with bidirectional saves and rollback',()=>{
  const created=M.addPurchase(base(),T.empty(),'a',{name:'旧的笔',kind:'consumable',price:'800円',image:'https://example.test/old.jpg',note:'旧备注',bundle:'笔组'},{id:'purchase',inventoryId:'pen'});
  let live=T.setUsing(created.inventory,'pen',true);
  live=T.updateItem(live,'pen',{name:'在用的笔',note:'SYSTEM 备注',image:'https://example.test/live.jpg',remaining:'half',price:'100'});
  const view=eventView(created.state,live),{element,click,submit,storage,read,readInventory}=view;
  click('open-event',{id:'a'});click('toggle-section',{event:'a',section:'bought'});click('toggle-bundle',{event:'a',bundle:'笔组'});
  const html=()=>element('seLogList').innerHTML;
  assert.match(html(),/在用的笔/);assert.match(html(),/live\.jpg/);assert.match(html(),/SYSTEM 备注/);assert.match(html(),/800円/);
  assert.doesNotMatch(html(),/旧的笔|old\.jpg|旧备注/);
  click('edit-purchase',{event:'a',id:'purchase'});
  assert.equal(element('seItemName').value,'在用的笔');assert.equal(element('seItemPrice').value,'800円');
  const before=storage.getItem(T.KEY),beforeEvent=storage.getItem(M.KEY);
  element('seItemName').value='EVENT 改名';element('seItemPrice').value='500円';element('seItemNote').value='';
  click('remove-image',{form:'Item'});
  storage.fail=M.KEY;submit('seItemForm');
  assert.equal(storage.getItem(T.KEY),before);assert.equal(storage.getItem(M.KEY),beforeEvent);
  assert.equal(element('seItemDialog').open,true);
  storage.fail=null;submit('seItemForm');
  const item=T.itemById(readInventory(),'pen');
  assert.deepEqual(item,{...T.itemById(live,'pen'),name:'EVENT 改名',note:'',image:'',price:'500円'});
  assert.equal(M.purchaseById(read(),'a','purchase').bundle,'笔组');assert.match(html(),/EVENT 改名/);

  click('edit-purchase',{event:'a',id:'purchase'});
  const updated=T.updateItem(readInventory(),'pen',{name:'从库存改名',note:'库存备注',price:'650円'});
  M.saveInventoryEdit(storage,updated,'pen','500円');
  view.emit('storage',{key:T.KEY});
  element('seItemName').value='较早的草稿';submit('seItemForm');
  assert.match(element('seItemMessage').textContent,/另一处更新/);
  assert.equal(M.purchaseById(read(),'a','purchase').name,'从库存改名');
  assert.equal(M.purchaseById(read(),'a','purchase').price,'650円');assert.match(html(),/库存备注/);
  click('close-item');

  const removed=T.removeItem(readInventory(),'pen');storage.setItem(T.KEY,JSON.stringify(removed));view.emit('storage',{key:T.KEY});
  assert.match(html(),/从库存改名/);
  click('edit-purchase',{event:'a',id:'purchase'});element('seItemNote').value='保留的入手记录';submit('seItemForm');
  assert.equal(M.purchaseById(read(),'a','purchase').note,'保留的入手记录');assert.deepEqual(readInventory().items,[]);
});

test('legacy undecided acquisitions map to holdings in both the event history and the inventory',()=>{
  const r=M.addPurchase(base(),T.empty(),'a',{name:'待整理的赠品',kind:'undecided',source:'bonus',price:'無料'},{id:'undecided-acquisition',inventoryId:'undecided-item'});
  const legacy=JSON.parse(JSON.stringify(r.state));
  M.purchaseById(legacy,'a','undecided-acquisition').kind='undecided';
  assert.equal(M.purchaseById(M.normalize(legacy),'a','undecided-acquisition').kind,'durable');
  assert.equal(T.itemById(T.normalize(r.inventory),'undecided-item').kind,'durable');
  assert.equal(T.stats(r.inventory).durables,1);
  assert.equal(T.stats(r.inventory).consumables,0);
});
test('a legacy retained acquisition becomes consumable and remains present when finished',()=>{
  const r=M.addPurchase(base(),T.empty(),'a',{name:'Rollbahn',kind:'retained',price:'880円'},{id:'retained-purchase',inventoryId:'retained-book'});
  assert.equal(M.purchaseById(M.normalize(r.state),'a','retained-purchase').kind,'consumable');
  const finished=T.setRemaining(r.inventory,'retained-book','finished');
  assert.equal(T.light(T.itemById(finished,'retained-book')),'finished');assert.equal(T.isPresent(T.itemById(finished,'retained-book')),true);
  assert.equal(T.stats(finished).consumables,1);assert.equal(M.eventSpending(M.eventById(r.state,'a')).amount,880);
});

test('the combined journal is a peer fold, retains legacy text, and supports long multiline editing',()=>{
  const {element,click,submit,read}=eventView(base());
  const html=()=>element('seLogList').innerHTML;
  click('open-event',{id:'a'});
  assert.match(html(),/data-section="journal" aria-expanded="false"[^>]*>RECORD&amp;MEMORY<\/button>/);
  assert.equal(Array.from(html().matchAll(/class="se-section se-fold-section"/g)).length,3);
  assert.equal(Array.from(html().matchAll(/data-action="edit-summary"/g)).length,1);
  assert.doesNotMatch(html(),/很开心|遇到喜欢的系列/);
  click('toggle-section',{event:'a',section:'journal'});
  assert.match(html(),/很开心\n\n遇到喜欢的系列\n聊了几句\n意外碰到旧款/);
  click('toggle-section',{event:'a',section:'bought'});
  click('toggle-section',{event:'a',section:'journal'});
  assert.doesNotMatch(html(),/遇到喜欢的系列/);
  assert.match(html(),/data-section="bought" aria-expanded="true"/);
  click('edit-summary',{event:'a'});
  const legacy=element('seEventNote').value;
  assert.equal(legacy,'很开心\n\n遇到喜欢的系列\n聊了几句\n意外碰到旧款');
  click('close-summary');
  assert.equal(M.eventById(read(),'a').note,'很开心');
  assert.deepEqual(M.eventById(read(),'a').memory,['遇到喜欢的系列','聊了几句','意外碰到旧款']);
  click('edit-summary',{event:'a'});
  const text=legacy+'\n\n'+'这次逛展的长记录。'.repeat(220)+'\n最后一行';
  element('seEventNote').value=text;submit('seSummaryForm');
  assert.equal(M.eventById(read(),'a').note,text);
  assert.deepEqual(M.eventById(read(),'a').memory,[]);
  assert.match(html(),/data-section="journal" aria-expanded="true"/);
  assert.match(html(),/最后一行/);
  click('toggle-section',{event:'a',section:'journal'});
  assert.doesNotMatch(html(),/最后一行/);
  click('edit-summary',{event:'a'});
  assert.equal(element('seEventNote').value,text,'old memory is not appended again on subsequent edits');
});

test('event section headings and actions are English, and the journal has no instructional placeholder',()=>{
  const {element,click}=eventView(base());
  click('open-event',{id:'a'});
  const html=element('seLogList').innerHTML;
  for(const label of ['SHOPPING','WISH LIST','Edit Event','Edit']){
    assert.ok(html.includes('>'+label+'<'),'missing label '+label);
  }
  assert.match(html,/class="se-btn se-section-add"[^>]*data-action="add-purchase"[^>]*aria-label="Add shopping item">\+<\/button>/);
  assert.match(html,/class="se-btn se-section-add"[^>]*data-action="add-wish"[^>]*aria-label="Add wish list item">\+<\/button>/);
  assert.doesNotMatch(html,/>ACQUIRED<|>\+ Acquired<|>\+ Wishlist</);
  const css=fs.readFileSync(path.join(__dirname,'..','stationery-events.css'),'utf8');
  assert.match(css,/\.se-section-head \.se-section-add\{[^}]*min-width:44px;min-height:44px;[^}]*font-weight:400/);
  const markup=element('seRoot').innerHTML;
  assert.match(markup,/<textarea id="seEventNote" rows="8" aria-labelledby="seSummaryTitle"><\/textarea>/);
  assert.doesNotMatch(markup,/eachLine|每行一点/);
});

test('CART stays on the left and EVENT opens the rightmost category in Techo',()=>{
  const {element}=eventView(M.addCategory(base(),'REMOTE','remote'));
  const markup=element('seRoot').innerHTML;
  assert.match(markup,/id="seTabs"[\s\S]*?id="seCartTab" data-action="cart"[\s\S]*?id="seCustomTabs"/);
  assert.doesNotMatch(element('seCustomTabs').innerHTML,/seCartTab|data-action="cart"/);
  assert.equal(element('seCartTab').classList.contains('active'),false);
  assert.equal(element('seLogView').classList.contains('active'),true);
  assert.equal(element('seLogHeading').textContent,'REMOTE');
});

function exhibitionCategories(){
  let state=M.renameCategory(base(),M.DEFAULT_CATEGORY_ID,'FROM AFAR');
  state=M.setCategoryHeading(state,M.DEFAULT_CATEGORY_ID,'From Afar');
  state=M.addCategory(state,'IN PERSON','in-person');
  state=M.setCategoryHeading(state,'in-person','In Person');
  return M.updateEvent(state,'a',{categoryId:'in-person'});
}
test('EVENT resumes the manually selected category during use and in a new browser tab',()=>{
  const state=exhibitionCategories(),first=eventView(state);
  assert.equal(first.element('seLogHeading').textContent,'In Person');
  first.click('category-tab',{id:M.DEFAULT_CATEGORY_ID});
  first.element('viewEvents').classList.toggle('active',false);
  first.w.StationeryEventsPage.refresh();
  first.element('viewEvents').classList.toggle('active',true);
  first.w.StationeryEventsPage.refresh();
  assert.equal(first.element('seLogHeading').textContent,'From Afar');
  const refreshed=eventView(first.read(),T.empty(),{storage:first.storage});
  assert.equal(refreshed.element('seLogHeading').textContent,'From Afar');
  assert.match(refreshed.element('seLogList').innerHTML,/市集 B/);
  assert.doesNotMatch(refreshed.element('seLogList').innerHTML,/纸博 A/);
  assert.ok(refreshed.storage.writes.every(key=>key==='stationery_event_view_v2'),'remembering navigation never writes event data');
  refreshed.click('cart');
  const reopened=eventView(refreshed.read(),T.empty(),{storage:refreshed.storage});
  assert.equal(reopened.element('seCartTab').classList.contains('active'),true);
  assert.equal(reopened.element('seLogHeading').textContent,'From Afar');
});

test('EVENT waits for the remembered category before falling back to the rightmost page',()=>{
  const state=exhibitionCategories();
  const sessionStorage=new MemoryStorage({'stationery_event_view_v2':JSON.stringify({view:'log',categoryId:'in-person'})});
  const reordered=M.reorderCategories(state,['in-person',M.DEFAULT_CATEGORY_ID]);
  const startup=eventView(M.empty(),T.empty(),{sessionStorage,cloudSync:{whenReady:()=>new Promise(()=>{})}});
  assert.equal(JSON.parse(sessionStorage.getItem('stationery_event_view_v2')).categoryId,'in-person');
  startup.storage.setItem(M.KEY,JSON.stringify(reordered));
  startup.emit('liminal-cloud-ready');
  assert.equal(startup.element('seLogHeading').textContent,'In Person');
  assert.match(startup.element('seLogList').innerHTML,/纸博 A/);
});

test('EVENT restores multiple open events and their nested sections and purchase bundles on reload',()=>{
  const seed=M.addPurchase(base(),T.empty(),'a',{name:'新入手的胶带',price:'400円',bundle:'纸物'},{id:'purchase',inventoryId:'tape'});
  const log=M.addWish(M.updateEvent(seed.state,'b',{note:'市集的回忆'}),'a',{name:'想买的本子'},'wish');
  const first=eventView(log,seed.inventory);
  for(const id of ['a','b'])first.click('open-event',{id});
  for(const section of ['bought','missed'])first.click('toggle-section',{event:'a',section});
  first.click('toggle-bundle',{event:'a',bundle:'纸物'});
  first.click('toggle-section',{event:'b',section:'journal'});
  assert.ok(first.storage.writes.every(key=>key==='stationery_event_view_v2'));

  const reloaded=eventView(M.empty(),T.empty(),{sessionStorage:first.sessionStorage,cloudSync:{whenReady:()=>new Promise(()=>{})}});
  reloaded.storage.setItem(M.KEY,JSON.stringify(log));reloaded.storage.setItem(T.KEY,JSON.stringify(seed.inventory));
  reloaded.emit('liminal-cloud-ready');
  const html=()=>reloaded.element('seLogList').innerHTML;
  assert.match(html(),/新入手的胶带/);assert.match(html(),/想买的本子/);assert.match(html(),/市集的回忆/);
  reloaded.click('toggle-section',{event:'a',section:'missed'});
  reloaded.click('open-event',{id:'a'});

  const newTab=eventView(log,seed.inventory,{storage:reloaded.storage});
  const newHTML=()=>newTab.element('seLogList').innerHTML;
  assert.match(newHTML(),/data-action="open-event" data-id="a" aria-expanded="false"/);
  assert.match(newHTML(),/市集的回忆/);
  newTab.click('open-event',{id:'a'});
  assert.match(newHTML(),/新入手的胶带/);
  assert.doesNotMatch(newHTML(),/想买的本子/);
});

test('reordering EVENT keeps the selection and a removed category falls back to the current rightmost',()=>{
  const state=M.addWish(exhibitionCategories(),'a',{name:'购物车里的本子',reason:'sold-out'},'wish');
  const sessionStorage=new MemoryStorage({'stationery_event_view_v2':JSON.stringify({view:'log',categoryId:'in-person'})});
  const view=eventView(state,T.empty(),{sessionStorage});
  assert.equal(view.element('seLogView').classList.contains('active'),true);
  assert.equal(view.element('seLogHeading').textContent,'In Person');
  assert.match(view.element('seCartList').innerHTML,/购物车里的本子/);
  const reordered=M.reorderCategories(M.addCategory(state,'Later','later'),['in-person',M.DEFAULT_CATEGORY_ID,'later']);
  view.storage.setItem(M.KEY,JSON.stringify(reordered));
  const writes=view.storage.writes.length;
  view.w.StationeryEventsPage.refresh();
  assert.equal(view.element('seLogHeading').textContent,'In Person');
  assert.deepEqual(M.cartRows(view.read()),M.cartRows(state));
  assert.equal(view.storage.writes.length,writes,'changing tabs never writes event or inventory data');
  view.storage.setItem(M.KEY,JSON.stringify(M.removeCategory(reordered,'in-person')));
  view.w.StationeryEventsPage.refresh();
  assert.equal(view.element('seLogHeading').textContent,'Later');
});

test('WISH LIST toggles CART next to the price, and CART keeps the two outcomes',()=>{
  const seed=M.addWish(base(),'a',{name:'喜欢的绿本',reason:'sold-out',price:'3000円'},'wish');
  const {element,click,read}=eventView(seed);
  click('open-event',{id:'a'});
  click('toggle-section',{event:'a',section:'missed'});
  const list=()=>element('seLogList').innerHTML;
  assert.match(list(),/>WISH LIST</);
  assert.match(list(),/喜欢的绿本/);
  assert.doesNotMatch(list(),/show-cart-item|已在 CART|移出暂存|se-wish-links/);
  assert.match(list(),/class="iv-row-actions iv-stock-row-actions"><button[^>]*data-action="toggle-cart"[^>]*data-add="false"[^>]*>拔草<\/button><span class="se-row-price[^>]*>3000円/);
  click('toggle-cart',{event:'a',id:'wish',add:'false'});
  assert.equal(M.isInCart(read(),'a','wish'),false);
  assert.equal(element('seLogView').classList.contains('active'),true);
  assert.match(list(),/data-add="true"[^>]*>种草<\/button>/);
  click('toggle-cart',{event:'a',id:'wish',add:'true'});
  assert.equal(M.isInCart(read(),'a','wish'),true);
  click('cart');
  const cart=()=>element('seCartList').innerHTML;
  assert.match(cart(),/data-outcome="declined">不要了<\/button>/);
  assert.match(cart(),/data-outcome="bought">买到了<\/button>/);
  assert.doesNotMatch(cart(),/移出暂存/);
  click('resolve-cart',{event:'a',id:'wish',outcome:'declined'});
  assert.equal(M.isInCart(read(),'a','wish'),false);
  assert.equal(M.wishById(read(),'a','wish').name,'喜欢的绿本');
  assert.equal(M.wishById(read(),'a','wish').cartOutcome,'declined');
  click('category-tab',{id:M.DEFAULT_CATEGORY_ID});
  assert.match(list(),/喜欢的绿本/);
  assert.match(list(),/se-cart-outcome">不要了/);
  assert.match(list(),/data-action="toggle-cart"[^>]*data-add="true"/);
  click('toggle-cart',{event:'a',id:'wish',add:'true'});
  assert.equal(M.isInCart(read(),'a','wish'),true);
  assert.equal(M.wishById(read(),'a','wish').cartOutcome,undefined);
  assert.match(list(),/data-action="toggle-cart"[^>]*data-add="false"[^>]*>拔草<\/button>/);
  click('cart');click('resolve-cart',{event:'a',id:'wish',outcome:'bought'});
  assert.equal(M.wishById(read(),'a','wish').cartOutcome,'bought');
  assert.equal(M.isInCart(read(),'a','wish'),false);
});

test('saving a new WISH LIST entry automatically adds it to CART even without a reason or group',()=>{
  const v=eventView(exhibitionCategories());
  v.click('open-event',{id:'a'});
  v.click('add-wish',{event:'a'});v.element('seItemName').value='新建的印章';v.submit('seItemForm');
  const [wish]=M.eventById(v.read(),'a').missed;
  assert.equal(wish.name,'新建的印章');
  assert.deepEqual(v.read().cart,[{eventId:'a',wishId:wish.id}]);
  assert.equal(v.element('seToast').textContent,'已加入暂存');
  assert.match(v.element('seLogList').innerHTML,/data-action="toggle-cart"[^>]*data-add="false"[^>]*>拔草<\/button>/);
  v.click('cart');
  assert.equal(v.element('seCartView').classList.contains('active'),true);
  assert.match(v.element('seCartList').innerHTML,/新建的印章/);
  v.click('resolve-cart',{event:'a',id:wish.id,outcome:'bought'});
  v.click('category-tab',{id:'in-person'});
  v.click('edit-wish',{event:'a',id:wish.id});v.element('seItemNote').value='补记';v.submit('seItemForm');
  assert.equal(M.wishById(v.read(),'a',wish.id).cartOutcome,'bought');
  assert.equal(v.read().cart.length,0);
});

function cartFixture(){
  let state=base();
  for(const [event,id,fields] of [
    ['a','book-a',{name:'绿色手账',category:'手账',reason:'sold-out'}],
    ['b','tape',{name:'纸胶带',category:'胶带',reason:'expensive'}],
    ['b','book-b',{name:'另一本手账',category:'手账',reason:'hesitated'}],
    ['a','sticker',{name:'小贴纸',category:'贴纸',cartGroup:'胶带',reason:'other'}],
    ['a','loose',{name:'未分组物品',reason:'unusable'}]
  ])state=M.addWish(state,event,fields,id);
  return state;
}

test('CART combines categories across events and persists custom groups independently of event history',()=>{
  let state=cartFixture();
  assert.deepEqual(M.REASONS,['sold-out','expensive','unusable','hesitated']);
  assert.equal(M.wishById(state,'a','sticker').reason,'other','legacy unspecified reasons remain unspecified');
  assert.equal(M.wishById(M.normalize(state),'a','sticker').cartGroup,'胶带');
  const groups=M.cartGroups(state);
  assert.deepEqual(groups.map(block=>block.group),['','胶带','手账']);
  assert.deepEqual(groups.find(block=>block.group==='手账').rows.map(row=>row.wish.id),['book-b','book-a']);
  assert.deepEqual(groups.find(block=>block.group==='胶带').rows.map(row=>row.wish.id),['sticker','tape']);
  const eventHistory=JSON.stringify(state.events),top={scope:'cart'},group={scope:'cart-group',group:'手账'};
  const original=M.sortKeys(state,top),order=original.slice().reverse();
  state=M.reorderItems(state,top,order,original);
  assert.deepEqual(M.sortKeys(M.normalize(state),top),order);
  const members=M.sortKeys(state,group),reversed=members.slice().reverse();
  state=M.reorderItems(state,group,reversed,members);
  assert.deepEqual(M.sortKeys(state,group),reversed);
  assert.deepEqual(M.sortKeys(state,top),order);
  assert.equal(JSON.stringify(state.events),eventHistory);
  const oldOrder=M.sortKeys(state,top);
  state=M.addWish(state,'a',{name:'新的胶带',category:'胶带',reason:'unusable'},'new-tape');
  assert.deepEqual(M.sortKeys(state,top),oldOrder,'a new member does not move its group');
  state=M.setCartActive(state,'a','new-tape',false);
  state=M.setCartActive(state,'a','new-tape',true);
  assert.deepEqual(M.sortKeys(state,top),oldOrder,'adding an existing wish back preserves group order');
  const unchanged=JSON.stringify(state);
  assert.throws(()=>M.reorderItems(state,top,oldOrder,original),/stale/);
  assert.equal(JSON.stringify(state),unchanged);
});

test('direct cart and event wishes share sortable frames with separate identities and persistent outcomes',()=>{
  const seed=cartFixture();
  let state=M.addCartItem(seed,{name:'Saved outside an event',cartGroup:'胶带',price:'600円',note:'same frame'},'tape');
  assert.deepEqual(state.events,seed.events);
  assert.equal(M.cartItemById(state,'b','tape').name,'纸胶带');
  const group={scope:'cart-group',group:'胶带'},original=M.sortKeys(state,group);
  assert.ok(original.includes(M.cartSortKey('','tape')));assert.ok(original.includes(M.cartSortKey('b','tape')));
  state=M.reorderItems(state,group,original.slice().reverse(),original);
  assert.deepEqual(M.sortKeys(M.normalize(state),group),original.slice().reverse());
  state=M.updateCartItem(state,'tape',{cartGroup:'手账'});
  assert.equal(M.cartItemById(state,'','tape').cartGroup,'手账');
  assert.equal(M.cartItemById(state,'','tape').price,'600円');
  state=M.resolveCartItem(state,'','tape','bought');
  assert.deepEqual(M.resolveCartItem(state,'','tape','bought'),state);
  assert.throws(()=>M.resolveCartItem(state,'','tape','declined'),/stale/);
  const reloaded=M.normalize(JSON.parse(JSON.stringify(state)));
  assert.equal(M.cartItemById(reloaded,'','tape').cartOutcome,'bought');
  assert.equal(M.isInCart(reloaded,'','tape'),false);
  assert.equal(M.isInCart(reloaded,'b','tape'),true);
  assert.deepEqual(reloaded.events,seed.events);
});

test('double-clicking a SHOPPING subgroup renames all its members and keeps its fold state',()=>{
  let seed=base(),inventory=T.empty();
  for(const [eventId,id,bundle,price] of [['a','sticker','零碎','300円'],['a','memo','零碎','200円'],['a','stamp','印章','600円'],['b','tape','零碎','500円']]){
    const result=M.addPurchase(seed,inventory,eventId,{name:id,bundle,price},{id,inventoryId:'inv-'+id});seed=result.state;inventory=result.inventory;
  }
  const v=eventView(seed,inventory),group={event:'a',bundle:'零碎'};
  const html=()=>v.element('seLogList').innerHTML;
  v.click('category-tab',{id:M.DEFAULT_CATEGORY_ID});
  v.click('open-event',{id:'a'});v.click('toggle-section',{event:'a',section:'bought'});
  const toggle=html().match(/<button[^>]*data-action="toggle-bundle"[^>]*data-bundle="零碎"[^>]*>/)?.[0]||'';
  assert.match(toggle,/aria-keyshortcuts="F2"/);assert.doesNotMatch(toggle,/\btitle=/);
  v.click('toggle-bundle',group,1);v.runTimers(400);
  assert.match(html(),/data-bundle="零碎" aria-expanded="true"/);
  v.click('toggle-bundle',group,1);v.click('toggle-bundle',group,2);v.runTimers(400);
  assert.equal(v.element('seBundleDialog').open,true);
  assert.equal(v.element('seBundleName').value,'零碎');
  assert.match(html(),/data-bundle="零碎" aria-expanded="true"/);

  v.element('seBundleName').value='印章';v.submit('seBundleForm');
  assert.equal(v.element('seBundleDialog').open,true);
  assert.equal(v.element('seBundleMessage').dataset.message,'duplicateBundle');
  assert.deepEqual(v.read(),seed);

  v.element('seBundleName').value=' 纸品 ';v.submit('seBundleForm');
  assert.equal(v.element('seBundleDialog').open,false);
  assert.match(html(),/data-bundle="纸品" aria-expanded="true"/);
  const before=M.eventById(seed,'a'),after=M.eventById(v.read(),'a');
  assert.deepEqual(after.purchases,before.purchases.map(item=>item.bundle==='零碎'?{...item,bundle:'纸品'}:item));
  assert.deepEqual(M.eventSpending(after),M.eventSpending(before));
  assert.deepEqual(M.eventById(v.read(),'b'),M.eventById(seed,'b'));
  assert.deepEqual(v.readInventory(),inventory);

  const renamed={...group,bundle:'纸品'};
  v.click('toggle-bundle',renamed,1);v.runTimers(400);
  v.click('toggle-bundle',renamed,1);v.click('toggle-bundle',renamed,2);v.runTimers(400);
  assert.equal(v.element('seBundleDialog').open,true);
  assert.match(html(),/data-bundle="纸品" aria-expanded="false"/);
  v.click('close-bundle');assert.equal(v.element('seBundleDialog').open,false);
});

test('purchase rows, whole bundles, bundle members and wishes can be reordered without changing their data',()=>{
  let state=cartFixture(),inventory=T.empty();
  for(const [id,bundle] of [['first',''],['part-a','零碎'],['second',''],['part-b','零碎']]){
    const result=M.addPurchase(state,inventory,'a',{name:id,price:'100円',bundle},{id,inventoryId:'inv-'+id});
    state=result.state;inventory=result.inventory;
  }
  const top={scope:'purchase',eventId:'a'},group={scope:'purchase-group',eventId:'a',group:'零碎'},wish={scope:'wish',eventId:'a'};
  const original=M.sortKeys(state,top),order=['group:零碎','item:second','item:first'];
  assert.deepEqual(original,['item:first','group:零碎','item:second']);
  state=M.reorderItems(state,top,order,original);
  assert.deepEqual(M.sortKeys(state,top),order);
  const members=M.sortKeys(state,group),reversed=members.slice().reverse();
  state=M.reorderItems(state,group,reversed,members);
  assert.deepEqual(M.sortKeys(state,group),reversed);
  assert.deepEqual(M.sortKeys(state,top),order);
  assert.equal(M.eventSpending(M.eventById(state,'a')).amount,400);
  assert.deepEqual([...M.linkedInventoryIds(state)].sort(),inventory.items.map(item=>item.id).sort());
  const cart=JSON.stringify(state.cart),wishes=M.sortKeys(state,wish);
  state=M.reorderItems(state,wish,wishes.slice().reverse(),wishes);
  assert.deepEqual(M.sortKeys(M.normalize(state),wish),wishes.slice().reverse());
  assert.equal(JSON.stringify(state.cart),cart);
});

test('CART displays collapsible categories and editable manual grouping with the four new reasons',()=>{
  const {element,click,submit,read}=eventView(cartFixture());
  click('cart');
  const html=()=>element('seCartList').innerHTML;
  assert.match(html(),/data-action="toggle-cart-group" data-bundle="手账" aria-expanded="true"/);
  assert.match(html(),/绿色手账/);assert.match(html(),/另一本手账/);
  assert.match(html(),/小贴纸/);assert.match(html(),/纸胶带/);
  click('toggle-cart-group',{bundle:'手账'});
  assert.doesNotMatch(html(),/绿色手账|另一本手账/);assert.match(html(),/纸胶带/);
  click('toggle-cart-group',{bundle:'手账'});
  click('edit-wish',{event:'a',id:'sticker'});
  assert.equal(element('seCartGroupField').hidden,false);
  assert.equal(element('seItemCartGroup').value,'胶带');
  assert.deepEqual(Array.from(element('seItemReasonTags').choices,tag=>tag.label),['没货了','太贵了','用不了','犹豫了']);
  element('seItemCartGroup').value='手账';element('seItemReason').value='unusable';submit('seItemForm');
  assert.equal(M.wishById(read(),'a','sticker').cartGroup,'手账');
  assert.equal(M.wishById(read(),'a','sticker').reason,'unusable');
  assert.ok(M.cartGroups(read()).find(block=>block.group==='手账').rows.some(row=>row.wish.id==='sticker'));
});

test('CART adds directly in an empty log, remembers collapsed frames, and edits or resolves direct items',()=>{
  let v=eventView(M.empty());
  function add(name,group){
    v.click('add-cart-item');
    assert.equal(v.element('seItemTitle').textContent,'添加暂存物品');
    assert.equal(v.element('seReasonField').hidden,true);
    assert.equal(v.element('seCartGroupField').hidden,false);
    v.element('seItemName').value=name;v.element('seItemCartGroup').value=group;v.submit('seItemForm');
  }
  add('网络限定印章','印章');add('店头贴纸','纸物');
  assert.equal(v.read().events.length,0);
  assert.equal(v.readInventory().items.length,0);
  assert.equal(v.element('seCartBadge').textContent,'2');
  const id=M.cartRows(v.read()).find(row=>row.wish.name==='网络限定印章').wish.id;
  v.click('toggle-cart-group',{bundle:'印章'});
  v=eventView(v.read(),T.empty(),{sessionStorage:v.sessionStorage});
  const html=()=>v.element('seCartList').innerHTML;
  assert.match(html(),/data-bundle="印章" aria-expanded="false"/);
  assert.doesNotMatch(html(),/网络限定印章/);assert.match(html(),/店头贴纸/);
  v.click('toggle-cart-group',{bundle:'印章'});assert.match(html(),/网络限定印章/);
  v.click('edit-cart-item',{id});
  assert.equal(v.element('seItemCartGroup').value,'印章');
  assert.ok(v.element('seItemCartGroupTags').choices.some(option=>option.value==='纸物'));
  v.element('seItemCartGroup').value='纸物';v.submit('seItemForm');
  assert.equal(M.cartGroups(v.read()).length,1);
  v.click('resolve-cart',{id,event:'',outcome:'bought'});
  const other=M.cartRows(v.read())[0].wish.id;
  v.click('resolve-cart',{id:other,event:'',outcome:'declined'});
  assert.match(html(),/暂存购物车是空的/);
  assert.deepEqual(v.read().directCartItems.map(item=>item.cartOutcome),['bought','declined']);
  assert.equal(v.readInventory().items.length,0);
});

test('the shared long-press handler sorts goods and groups by pointer and touch without hijacking ordinary scrolling',()=>{
  let state=cartFixture(),inventory=T.empty();
  for(const [id,bundle] of [['p1',''],['p2','组'],['p3','组'],['p4','']]){
    const r=M.addPurchase(state,inventory,'a',{name:id,bundle,price:'100円'},{id,inventoryId:'inv-'+id});state=r.state;inventory=r.inventory;
  }
  const view=eventView(state,inventory);
  view.click('open-event',{id:'a'});view.click('toggle-section',{event:'a',section:'bought'});
  const top={scope:'purchase',eventId:'a'},initial=M.sortKeys(view.read(),top);
  const gesture=view.productGesture(top,'item:p1');
  gesture.activate();
  assert.equal(gesture.row.classList.contains('se-sort-dragging'),true);
  assert.equal(gesture.move(500),true);
  assert.deepEqual(M.sortKeys(view.read(),top),initial,'drag previews never write before release');
  gesture.finish();
  assert.deepEqual(M.sortKeys(view.read(),top),['group:组','item:p4','item:p1']);
  const group={scope:'purchase-group',eventId:'a',group:'组'};
  const touch=view.productGesture(group,'item:p2','touch');
  touch.activate();assert.equal(touch.move(500),true);touch.finish();
  assert.deepEqual(M.sortKeys(view.read(),group),['item:p3','item:p2']);
  const wish={scope:'wish',eventId:'a'},oldWish=M.sortKeys(view.read(),wish);
  const scroll=view.productGesture(wish,oldWish[0],'touch');
  assert.equal(scroll.move(100),false,'early vertical swipe remains a normal scroll');
  assert.equal(scroll.pending(),false);
  scroll.finish();
  assert.deepEqual(M.sortKeys(view.read(),wish),oldWish);
  const wishDrag=view.productGesture(wish,oldWish[0]);
  wishDrag.activate();wishDrag.move(500);wishDrag.finish();
  assert.deepEqual(M.sortKeys(view.read(),wish),oldWish.slice(1).concat(oldWish[0]));
  const cart={scope:'cart'},oldCart=M.sortKeys(view.read(),cart);
  const cartDrag=view.productGesture(cart,oldCart[0]);
  cartDrag.activate();cartDrag.move(500);cartDrag.finish();
  assert.deepEqual(M.sortKeys(view.read(),cart),oldCart.slice(1).concat(oldCart[0]));
  const cartGroup={scope:'cart-group',group:'手账'},oldGroup=M.sortKeys(view.read(),cartGroup);
  const cancelled=view.productGesture(cartGroup,oldGroup[0],'touch');
  cancelled.activate();cancelled.move(500);cancelled.finish(true);
  assert.deepEqual(M.sortKeys(view.read(),cartGroup),oldGroup,'cancelling a press never saves the preview order');
  const last=view.productGesture(cartGroup,oldGroup[0],'touch');
  last.activate();last.move(500);last.finish();
  assert.deepEqual(M.sortKeys(view.read(),cartGroup),oldGroup.slice().reverse());
  assert.equal(view.readInventory().items.length,4);
});

test('the Events tabs stick directly below the shared header and adapt to header height changes',()=>{
  const css=fs.readFileSync(path.join(__dirname,'..','stationery-events.css'),'utf8');
  assert.match(css,/\.se-subnav\{[^}]*position:sticky;top:var\(--se-sticky-top,42px\);z-index:40;background:#fff/);
  assert.match(css,/\.se-event-card\{scroll-margin-top:calc\(var\(--se-sticky-top,42px\) \+ 48px\)/);
  const {element,resizeHeader}=eventView(base(),T.empty(),{topBarHeight:43});
  assert.equal(element('seRoot').style['--se-sticky-top'],'43px');
  resizeHeader(61.5);
  assert.equal(element('seRoot').style['--se-sticky-top'],'61.5px');
});

test('TECHO purchase placement uses the selected STOCK page and column rather than a redundant category',()=>{
  let inventory=T.empty();
  inventory=T.addPage(inventory,'stock','Color Pen','pens');
  inventory=T.saveStockGroup(inventory,{name:'ZIG',pageId:'pens',memberIds:[]},null,'zig');
  inventory=T.createItem(inventory,{name:'Old pen',category:'旧物品类别',stockGroupId:'zig',remaining:'half'},'old-pen');
  const view=eventView(base(),inventory),{element,click,submit,read,readInventory}=view;
  assert.doesNotMatch(element('seRoot').innerHTML,/id="seItemCategory/);
  click('add-purchase',{event:'a'});
  assert.equal(element('seStockPlacementField').hidden,false);
  element('seItemStockPage').value='pens';
  element('seRoot').handlers.get('change')({target:{id:'seItemStockPage'}});
  assert.ok(element('seItemStockGroupTags').choices.some(choice=>choice.value==='zig'));
  element('seItemStockGroup').value='zig';element('seItemName').value='New color pen';element('seItemPrice').value='440円';
  submit('seItemForm');
  const record=M.eventById(read(),'a').purchases.find(item=>item.name==='New color pen');
  const item=T.itemById(readInventory(),record.inventoryId);
  assert.equal(item.stockGroupId,'zig');assert.equal(item.category,'');assert.equal(item.remaining,'new');
  assert.deepEqual(T.itemById(readInventory(),'old-pen'),T.itemById(inventory,'old-pen'));
  click('edit-purchase',{event:'a',id:record.id});
  assert.equal(element('seStockPlacementField').hidden,true);
  element('seItemNote').value='event snapshot edit';submit('seItemForm');
  assert.equal(T.itemById(readInventory(),item.id).stockGroupId,'zig');
  click('add-purchase',{event:'a'});
  element('seExisting').value='old-pen';element('seRoot').handlers.get('change')({target:{id:'seExisting'}});
  assert.equal(element('seStockPlacementField').hidden,true);
  submit('seItemForm');
  assert.equal(readInventory().items.length,2,'linking an existing record never creates a duplicate or relocates it');
  assert.equal(T.itemById(readInventory(),'old-pen').remaining,'half');
});

test('explicitly unclassified purchases keep their chosen page, and category-only legacy imports still resolve',()=>{
  let inventory=T.addPage(T.empty(),'stock','Pens','pens');
  const initial=M.addPurchase(base(),inventory,'a',{name:'Unfiled purchase',category:'old category',stockPageId:'pens',stockGroupId:null},{id:'p1',inventoryId:'unfiled'});
  const item=T.itemById(initial.inventory,'unfiled'),group=T.stockGroupById(initial.inventory,item.stockGroupId);
  assert.equal(group.pageId,'pens');assert.equal(group.name,'Uncategorized');
  assert.equal(item.category,'old category','the historical metadata is not discarded');
  const legacy=M.addPurchase(initial.state,initial.inventory,'a',{name:'Imported pen',category:'Pens'},{id:'p2',inventoryId:'legacy'});
  const legacyGroup=T.stockGroupById(legacy.inventory,T.itemById(legacy.inventory,'legacy').stockGroupId);
  assert.equal(legacyGroup.pageId,'pens');assert.equal(legacyGroup.name,'Pens');
});

test('old CART groups are preserved but a deliberate edit can clear the legacy category fallback',()=>{
  const seed=M.addWish(base(),'a',{name:'旧待购',category:'Legacy grouping only',reason:'hesitated'},'old');
  const view=eventView(seed),{element,click,submit,read}=view;
  assert.equal(M.cartGroupName(M.wishById(read(),'a','old')),'Legacy grouping only');
  click('edit-wish',{event:'a',id:'old'});
  assert.equal(element('seItemCartGroup').value,'Legacy grouping only');
  assert.doesNotMatch(element('seRoot').innerHTML,/id="seItemCategory/);
  assert.equal(element('seStockPlacementField').hidden,true);
  element('seItemCartGroup').value='';submit('seItemForm');
  const wish=M.wishById(read(),'a','old');
  assert.equal(wish.category,'Legacy grouping only');assert.equal(wish.cartGroupExplicit,true);
  assert.equal(M.cartGroupName(wish),'');
  assert.equal(M.cartGroupName(M.wishById(M.normalize(read()),'a','old')),'');
});

test('a fresh blank-space tap outside the EVENT category strip confirms arrangement without another write',()=>{
  const v=eventView(base());
  v.click('new-category');v.element('seCategoryName').value='Second';v.submit('seCategoryForm');
  const second=v.read().categories.find(c=>c.name==='Second').id;
  const heading=v.element('seLogHeading').textContent;
  const press=v.hold(second);v.move({...press,clientX:15});v.release({...press,clientX:15});
  assert.deepEqual(v.read().categories.map(c=>c.id),[second,M.DEFAULT_CATEGORY_ID]);
  assert.equal(v.element('seTabs').classList.contains('arranging'),true);
  const snapshot=JSON.stringify(v.read()),writes=v.storage.writes.length;
  const blank={target:{closest:()=>null},button:0,pointerId:3,preventDefault(){}};
  v.emit('click',blank);
  assert.equal(v.element('seTabs').classList.contains('arranging'),true,'the drag release click is not a confirmation');
  v.emit('pointerdown',blank);v.emit('click',blank);
  assert.equal(v.element('seTabs').classList.contains('arranging'),false);
  assert.equal(JSON.stringify(v.read()),snapshot);
  assert.equal(v.storage.writes.length,writes);
  assert.equal(v.element('seLogHeading').textContent,heading);
  v.release(v.hold(second));
  v.emit('pointerdown',{...blank,target:{closest:()=>({dataset:{action:'delete-tab',id:second}})}});
  assert.equal(v.element('seTabs').classList.contains('arranging'),true,'the delete control must remain available');
  v.emit('pointerdown',blank);
  assert.equal(v.element('seTabs').classList.contains('arranging'),false);
  assert.equal(v.storage.writes.length,writes);
});
