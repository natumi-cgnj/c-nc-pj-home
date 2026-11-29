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
  assert.equal(result.inventory,inventory);
  assert.equal(result.record.name,'已经录入的本子');
  assert.equal(result.record.inventoryId,'existing');
  assert.throws(()=>M.addPurchase(result.state,inventory,'b',{name:'same'},{existingItemId:'existing'}),/duplicate-inventory-link/);
  assert.throws(()=>M.addPurchase(result.state,inventory,'b',{name:'missing'},{existingItemId:'missing'}),/missing-inventory-item/);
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
  assert.match(source,/const expandedIds=new Set\(\)/);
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
  let timer=0,capture=null;
  function element(id){
    if(nodes.has(id))return nodes.get(id);
    const classes=new Set(),handlers=new Map();
    const node={id,value:'',innerHTML:'',textContent:'',hidden:false,open:false,disabled:false,dataset:{},style:{},handlers,scrollLeft:0,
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
  const storage=new MemoryStorage({[M.KEY]:JSON.stringify(seed),[T.KEY]:JSON.stringify(inventory)});
  const sessionStorage=options.sessionStorage||new MemoryStorage();
  const w={StationeryEventsModel:M,TechoInventoryModel:T,localStorage:storage,sessionStorage,CloudSync:options.cloudSync,AppLanguage:{uiLanguage:'zh'},
    TechoTags:{render(id,choices,value){element(id).value=String(value??'');element(id+'Tags').choices=choices;}},
    scrollTo(){},confirm(message){confirmations.push(message);return true;},addEventListener(type,fn){listeners.set(type,fn);}};
  vm.runInNewContext(src,{window:w,document:{getElementById:element},console,setTimeout(fn,ms){timers.set(++timer,{fn,ms});return timer;},clearTimeout(id){timers.delete(id);}});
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
  const click=(action,extra={})=>{
    const ev=event(action,extra);element('seRoot').handlers.get('pointerdown')(ev);listeners.get('pointerup')(ev);element('seRoot').handlers.get('click')(ev);
  };
  function hold(id,x=150){
    const ev=event('category-tab',{id},x);element('seRoot').handlers.get('pointerdown')(ev);
    const pending=Array.from(timers).find(([_,timer])=>timer.ms===460);
    assert.ok(pending,'long press timer is set');
    timers.delete(pending[0]);pending[1].fn();
    return ev;
  }
  function release(ev){listeners.get('pointerup')(ev);}
  const submit=id=>element(id).handlers.get('submit')({preventDefault(){}});
  return {element,click,hold,release,move:ev=>listeners.get('pointermove')(ev),submit,read:()=>M.read(storage),readInventory:()=>T.read(storage),storage,sessionStorage,emit:(type,event)=>listeners.get(type)?.(event),w,confirmations};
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
  assert.equal(eventView(read()).element('seLogHeading').textContent,'FRIENDS','a fresh session starts on the first ordered category');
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
  assert.match(html(),/蓝色手账/);assert.match(html(),/se-row-price">1000円</);
  assert.match(html(),/纸片/);assert.match(html(),/se-row-price">¥500</);
  assert.equal(Array.from(html().matchAll(/data-action="toggle-bundle"/g)).length,1,'one group even across legacy source types');
  assert.match(html(),/特典小卡/);assert.match(html(),/se-row-price">無料</);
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

test('an undecided acquisition keeps its category in both the event history and the inventory',()=>{
  const r=M.addPurchase(base(),T.empty(),'a',{name:'待整理的赠品',kind:'undecided',source:'bonus',price:'無料'},{id:'undecided-acquisition',inventoryId:'undecided-item'});
  assert.equal(M.purchaseById(M.normalize(r.state),'a','undecided-acquisition').kind,'undecided');
  assert.equal(T.itemById(T.normalize(r.inventory),'undecided-item').kind,'undecided');
  assert.equal(T.stats(r.inventory).undecided,1);
  assert.equal(T.stats(r.inventory).consumables,0);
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

test('CART stays before the reorderable category tabs and the first category opens by default',()=>{
  const {element}=eventView(M.addCategory(base(),'REMOTE','remote'));
  const markup=element('seRoot').innerHTML;
  assert.match(markup,/id="seTabs"[\s\S]*?id="seCartTab" data-action="cart"[\s\S]*?id="seCustomTabs"/);
  assert.doesNotMatch(element('seCustomTabs').innerHTML,/seCartTab|data-action="cart"/);
  assert.equal(element('seLogHeading').textContent,'Attended Events');
});

function exhibitionCategories(){
  let state=M.renameCategory(base(),M.DEFAULT_CATEGORY_ID,'FROM AFAR');
  state=M.setCategoryHeading(state,M.DEFAULT_CATEGORY_ID,'From Afar');
  state=M.addCategory(state,'IN PERSON','in-person');
  state=M.setCategoryHeading(state,'in-person','In Person');
  return M.updateEvent(state,'a',{categoryId:'in-person'});
}
test('a refresh remembers the selected event category and CART within the browser session',()=>{
  const state=exhibitionCategories(),sessionStorage=new MemoryStorage();
  const options={sessionStorage};
  const first=eventView(state,T.empty(),options);
  assert.equal(first.element('seLogHeading').textContent,'From Afar');
  first.click('category-tab',{id:'in-person'});
  assert.equal(first.element('seLogHeading').textContent,'In Person');
  const refreshed=eventView(first.read(),T.empty(),options);
  assert.equal(refreshed.element('seLogHeading').textContent,'In Person');
  assert.match(refreshed.element('seLogList').innerHTML,/纸博 A/);
  assert.doesNotMatch(refreshed.element('seLogList').innerHTML,/市集 B/);
  assert.equal(refreshed.storage.writes.length,0,'remembering navigation never writes event data');
  refreshed.click('cart');
  const cart=eventView(refreshed.read(),T.empty(),options);
  assert.equal(cart.element('seCartTab').classList.contains('active'),true);
  assert.equal(cart.w.StationeryEventsPage.back(),true);
  assert.equal(cart.element('seLogHeading').textContent,'In Person');
  const deleted=eventView(M.removeCategory(cart.read(),'in-person'),T.empty(),options);
  assert.equal(deleted.element('seLogHeading').textContent,'From Afar');
  assert.deepEqual(JSON.parse(sessionStorage.getItem('stationery_event_view_v1')),{view:'log',categoryId:M.DEFAULT_CATEGORY_ID});
});

test('cloud startup does not erase a remembered category before it is loaded',()=>{
  const state=exhibitionCategories();
  const sessionStorage=new MemoryStorage({'stationery_event_view_v1':JSON.stringify({view:'log',categoryId:'in-person'})});
  const startup=eventView(M.empty(),T.empty(),{sessionStorage,cloudSync:{whenReady:()=>new Promise(()=>{})}});
  assert.equal(JSON.parse(sessionStorage.getItem('stationery_event_view_v1')).categoryId,'in-person');
  startup.storage.setItem(M.KEY,JSON.stringify(state));
  startup.emit('liminal-cloud-ready');
  assert.equal(startup.element('seLogHeading').textContent,'In Person');
  assert.match(startup.element('seLogList').innerHTML,/纸博 A/);
});

test('saved wishes have no removal action in the event, while CART removal and adding back still work',()=>{
  const seed=M.addWish(base(),'a',{name:'喜欢的绿本',reason:'sold-out',price:'3000円'},'wish');
  const {element,click,read}=eventView(seed);
  click('open-event',{id:'a'});
  click('toggle-section',{event:'a',section:'missed'});
  const list=()=>element('seLogList').innerHTML;
  assert.match(list(),/>WISH LIST</);
  assert.match(list(),/喜欢的绿本/);
  assert.doesNotMatch(list(),/data-action="toggle-cart"|移出暂存|class="se-wish-links"/);
  click('cart');
  assert.match(element('seCartList').innerHTML,/data-action="toggle-cart"[^>]*data-add="false"/);
  click('toggle-cart',{event:'a',id:'wish',add:'false'});
  assert.equal(M.isInCart(read(),'a','wish'),false);
  assert.equal(M.wishById(read(),'a','wish').name,'喜欢的绿本');
  click('category-tab',{id:M.DEFAULT_CATEGORY_ID});
  assert.match(list(),/喜欢的绿本/);
  assert.match(list(),/data-action="toggle-cart"[^>]*data-add="true"/);
  click('toggle-cart',{event:'a',id:'wish',add:'true'});
  assert.equal(M.isInCart(read(),'a','wish'),true);
  assert.doesNotMatch(list(),/data-action="toggle-cart"|class="se-wish-links"/);
});
