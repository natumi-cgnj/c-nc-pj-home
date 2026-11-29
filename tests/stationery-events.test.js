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
test('attended events retain poster, date, place, one-line note and two separate short summaries',()=>{
  let state=base();
  assert.deepEqual(M.sortedEvents(state).map(e=>e.id),['b','a']);
  const before=M.eventById(state,'a');
  assert.equal(before.poster,'https://example.test/a.jpg');
  assert.equal(before.note,'很开心');
  assert.deepEqual(before.happy,['遇到喜欢的系列','聊了几句']);
  assert.deepEqual(before.interesting,['意外碰到旧款']);
  state=M.addWish(state,'a',{name:'mt',reason:'expensive'},'w');
  state=M.updateEvent(state,'a',{note:'改了一句',happy:['又买到喜欢的']});
  assert.equal(M.eventById(state,'a').missed.length,1);
  assert.deepEqual(M.eventById(state,'a').happy,['又买到喜欢的']);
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
  assert.match(read('stationery-events.js'),/data-action="open-inventory"/);
  assert.match(read('stationery-events.js'),/TechoInventoryPage\?\.openStoredItem/);
  assert.match(read('techo-inventory.js'),/get\('inventoryItem'\)/);
});

test('Events has a four-field objective editor and a separate subjective editor',()=>{
  const source=fs.readFileSync(path.join(__dirname,'..','stationery-events.js'),'utf8');
  const basic=source.match(/<form class="se-form" id="seEventForm"[\s\S]*?<\/form>/)[0];
  const summary=source.match(/<form class="se-form" id="seSummaryForm"[\s\S]*?<\/form>/)[0];
  for(const id of ['seEventName','seEventDate','seEventLocation'])assert.match(basic,new RegExp('id="'+id+'"'));
  assert.match(basic,/imageEditor\('Event',true\)/);
  assert.doesNotMatch(basic,/textarea|seEventNote|seEventHappy|seEventInteresting/);
  for(const id of ['seEventNote','seEventHappy','seEventInteresting'])assert.match(summary,new RegExp('id="'+id+'"'));
  assert.doesNotMatch(summary,/seEventName|seEventDate|seEventLocation|imageEditor\(/);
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
