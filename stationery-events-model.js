/* Attended stationery events. Purchases link to physical Techo records; missed items keep their historical snapshot. */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./techo-inventory-model.js') : root.TechoInventoryModel,typeof module==='object'&&module.exports?require('./collection-catalog-model.js'):root.CollectionCatalogModel);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StationeryEventsModel = api;
})(globalThis, function (Techo,Catalog) {
  'use strict';
  const DIRECT_CART = Techo.ARCHIVE === 'techo';
  const KEY = DIRECT_CART ? 'stationery_event_log_v1' : Techo.ARCHIVE + '_event_log_v1';
  const REASONS = Object.freeze(['sold-out','expensive','unusable','hesitated']);
  const SOURCES = Object.freeze(['bought','bonus']);
  const CART_OUTCOMES = Object.freeze(['declined','bought']);
  const DEFAULT_CATEGORY_ID = 'category_log';
  const defaultCategory = (id=DEFAULT_CATEGORY_ID) => ({id,name:'LOG',heading:Techo.COLLECTION?'Events':'Attended Events'});
  const empty = () => ({version:1,categoryLayout:1,categories:[defaultCategory()],events:[],cart:[]});
  const text = value => typeof value === 'string' ? value.trim() : '';
  const lines = values => (Array.isArray(values) ? values : []).map(text).filter(Boolean);
  const {priceText,parseYen,spending}=Techo;
  // Prices are the source of truth; legacy acquisition types must not change totals.
  const eventCopies=event=>Techo.COLLECTION?Catalog.allCopies(event.catalogGroups):[];
  const eventSpending = event => spending([...event.purchases,...eventCopies(event)]);
  const makeId = prefix => Techo.makeId(prefix);
  const eventById = (state,id) => state.events.find(event=>event.id===id);
  const categoryById = (state,id) => (state.categories||[]).find(category=>category.id===id);
  const purchaseById = (state,eventId,id) => eventById(state,eventId)?.purchases.find(item=>item.id===id);
  const wishById = (state,eventId,id) => eventById(state,eventId)?.missed.find(item=>item.id===id);
  const directCartItem = (state,id) => state.directCartItems?.find(item=>item.id===id);
  const cartItemById = (state,eventId,id) => eventId?wishById(state,eventId,id):directCartItem(state,id);
  function dateValue(input) {
    const date = text(input);
    const parsed = new Date(date+'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10)!==date) throw new Error('invalid-date');
    return date;
  }
  function metadata(input) {
    const result = {name:text(input.name),date:Techo.COLLECTION&&!text(input.date)?'':dateValue(input.date),location:text(input.location),poster:text(input.poster),categoryId:text(input.categoryId)||null,ticket:priceText(input.ticket),note:text(input.note),memory:Array.isArray(input.memory)?lines(input.memory):[...lines(input.happy),...lines(input.interesting)],happy:lines(input.happy),interesting:lines(input.interesting)};
    if (!result.name) throw new Error('invalid-event');
    if(Techo.COLLECTION)result.period=text(input.period);
    return result;
  }
  function itemFields(input) {
    const result = {name:text(input.name),category:text(input.category),kind:Techo.normalizeKind(input.kind),image:text(input.image),price:priceText(input.price),note:text(input.note)};
    if (!result.name) throw new Error('invalid-item');
    return result;
  }
  function purchaseRecord(input,id,inventoryId) {
    if (!id || !inventoryId) throw new Error('invalid-purchase');
    return {id,inventoryId,...itemFields(input),source:SOURCES.includes(input.source)?input.source:'bought',bundle:text(input.bundle)};
  }
  function wishRecord(input,id) {
    if (!id) throw new Error('invalid-wish');
    const record={id,...itemFields(input),reason:REASONS.includes(input.reason)?input.reason:'other',cartGroup:text(input.cartGroup)};
    if(DIRECT_CART){
      if(input.cartGroupExplicit===true)record.cartGroupExplicit=true;
      if(CART_OUTCOMES.includes(input.cartOutcome))record.cartOutcome=input.cartOutcome;
    }
    return record;
  }
  function eventRecord(input,id) {
    if (!id) throw new Error('invalid-event');
    const event={id,...metadata(input),
      purchases:(Array.isArray(input.purchases)?input.purchases:[]).map(p=>purchaseRecord(p,text(p.id),text(p.inventoryId))),
      missed:(Array.isArray(input.missed)?input.missed:[]).map(w=>wishRecord(w,text(w.id)))};
    if(Techo.COLLECTION)event.catalogGroups=Catalog.normalizeGroups(input.catalogGroups);
    return event;
  }
  function categoryRecord(input) {
    const category={id:text(input?.id),name:text(input?.name),heading:text(input?.heading)||text(input?.name)};
    if(!category.id||!category.name)throw new Error('invalid-category');
    return category;
  }
  function checkedCategoryName(state,input,excludeId=null){
    const name=text(input),key=name.toLocaleLowerCase();
    if(!name||name.length>40)throw new Error('invalid-category');
    if(key==='cart'||(state.categories||[]).some(c=>c.id!==excludeId&&c.name.toLocaleLowerCase()===key))throw new Error('duplicate-category');
    return name;
  }
  function checkCategory(state,id){if(id&&!categoryById(state,id))throw new Error('missing-category');}
  const cartKey = (eventId,wishId) => JSON.stringify([eventId,wishId]);
  function normalize(value) {
    if (!value || value.version!==1 || !Array.isArray(value.events) || !Array.isArray(value.cart)) throw new Error('invalid-event-log');
    const categories=(Array.isArray(value.categories)?value.categories:[]).map(categoryRecord);
    const categoryIds=new Set(categories.map(c=>c.id));
    if(categoryIds.size!==categories.length)throw new Error('duplicate-id');
    // Older logs had an implicit, fixed LOG page (null categoryId). Materialize it only once.
    if(value.categoryLayout!==1||!categories.length){
      let id=DEFAULT_CATEGORY_ID;
      while(categoryIds.has(id))id+='_';
      categories.unshift(defaultCategory(id));categoryIds.add(id);
    }
    const events=value.events.map(e=>eventRecord(e,text(e.id)));
    for(const event of events)if(!categoryIds.has(event.categoryId))event.categoryId=categories[0].id;
    if(new Set(events.map(e=>e.id)).size!==events.length)throw new Error('duplicate-id');
    const directCartItems=DIRECT_CART&&Array.isArray(value.directCartItems)?value.directCartItems.map(item=>wishRecord(item,text(item?.id))):[];
    if(DIRECT_CART&&value.directCartItems!==undefined&&!Array.isArray(value.directCartItems))throw new Error('invalid-event-log');
    if(new Set(directCartItems.map(item=>item.id)).size!==directCartItems.length)throw new Error('duplicate-id');
    const inventoryIds = new Set();
    const wishKeys = new Set(directCartItems.filter(item=>!item.cartOutcome).map(item=>cartKey('',item.id)));
    for(const e of events) {
      const recordIds = [...e.purchases,...e.missed].map(item=>item.id);
      if(new Set(recordIds).size!==recordIds.length)throw new Error('duplicate-id');
      for(const p of [...e.purchases,...eventCopies(e).filter(record=>record.inventoryId)]) {
        if(inventoryIds.has(p.inventoryId))throw new Error('duplicate-inventory-link');
        inventoryIds.add(p.inventoryId);
      }
      for(const w of e.missed)if(!w.cartOutcome)wishKeys.add(cartKey(e.id,w.id));
    }
    const seen=new Set(),cart=[];
    for(const ref of value.cart) {
      const eventId=text(ref?.eventId),wishId=text(ref?.wishId),key=cartKey(eventId,wishId);
      if(wishKeys.has(key)&&!seen.has(key)){seen.add(key);cart.push({eventId,wishId});}
    }
    return {version:1,categoryLayout:1,categories,events,cart,...(directCartItems.length?{directCartItems}:{}),...(Techo.COLLECTION&&value.activityImported===true?{activityImported:true}:{})};
  }
  function read(storage) {
    const raw=storage.getItem(KEY);
    return raw===null?empty():normalize(JSON.parse(raw));
  }
  function copy(state) {
    return normalize(state);
  }
  function requireEvent(state,id) {
    const event=eventById(state,id);
    if(!event)throw new Error('missing-event');
    return event;
  }
  function addCategory(state,name,id=makeId('category')){
    const next=copy(state);
    id=text(id);
    if(!id||categoryById(next,id))throw new Error('duplicate-id');
    const label=checkedCategoryName(next,name);
    next.categories.push({id,name:label,heading:label});
    return next;
  }
  function renameCategory(state,id,name){
    const next=copy(state),category=categoryById(next,id);
    if(!category)throw new Error('missing-category');
    category.name=checkedCategoryName(next,name,id);
    return next;
  }
  function setCategoryHeading(state,id,input){
    const next=copy(state),category=categoryById(next,id),heading=text(input);
    if(!category)throw new Error('missing-category');
    if(!heading||heading.length>100)throw new Error('invalid-category');
    category.heading=heading;
    return next;
  }
  function reorderCategories(state,order){
    const next=copy(state);
    if(!Array.isArray(order)||order.length!==next.categories.length||new Set(order).size!==order.length||order.some(id=>!categoryById(next,id)))throw new Error('stale');
    next.categories=order.map(id=>categoryById(next,id));
    return next;
  }
  function removeCategory(state,id){
    const next=copy(state);
    if(!categoryById(next,id))throw new Error('missing-category');
    if(next.categories.length===1)throw new Error('last-category');
    next.categories=next.categories.filter(c=>c.id!==id);
    for(const event of next.events)if(event.categoryId===id)event.categoryId=next.categories[0].id;
    return next;
  }
  function newEvent(state,fields,id=makeId('event')) {
    const next=copy(state);
    if(eventById(next,id))throw new Error('duplicate-id');
    const record=eventRecord({...fields,purchases:[],missed:[]},id);
    record.categoryId=record.categoryId||next.categories[0].id;checkCategory(next,record.categoryId);
    next.events.unshift(record);
    return next;
  }
  function updateEvent(state,id,fields) {
    const next=copy(state),event=requireEvent(next,id);
    const nextMeta=metadata({...event,...fields});
    // Legacy callers may still edit the former summary fields; never overwrite a separately edited MEMORY.
    if(!Object.hasOwn(fields,'memory')&&(Object.hasOwn(fields,'happy')||Object.hasOwn(fields,'interesting'))&&
       JSON.stringify(event.memory)===JSON.stringify([...event.happy,...event.interesting]))nextMeta.memory=[...nextMeta.happy,...nextMeta.interesting];
    nextMeta.categoryId=nextMeta.categoryId||next.categories[0].id;checkCategory(next,nextMeta.categoryId);
    Object.assign(event,nextMeta);
    return next;
  }
  function removeEvent(state,id) {
    requireEvent(state,id);
    const next=copy(state);
    next.events=next.events.filter(e=>e.id!==id);
    next.cart=next.cart.filter(ref=>ref.eventId!==id);
    return next;
  }
  function assertFreeRecordId(event,id) {
    if([...event.purchases,...event.missed].some(item=>item.id===id))throw new Error('duplicate-id');
  }
  function linkedInventoryIds(state) {
    return new Set(state.events.flatMap(e=>[...e.purchases,...eventCopies(e)].map(p=>p.inventoryId).filter(Boolean)));
  }
  const purchasePrices=state=>new Map(state.events.flatMap(event=>[...event.purchases,...eventCopies(event)].filter(record=>record.inventoryId).map(record=>[record.inventoryId,record.price])));
  // Older EVENT prices may differ from the inventory copy. Keep the recorded purchase amount.
  function currentPurchase(record,inventory){
    if(!DIRECT_CART||!record||!inventory)return record;
    const item=Techo.itemById(inventory,record.inventoryId);
    return item?{...record,...itemFields(item),price:record.price}:record;
  }
  function applyPurchaseToInventory(inventory,item,record){
    if(!item)return inventory;
    const fields=itemFields(record);
    return Object.keys(fields).some(key=>fields[key]!==item[key])?Techo.updateItem(inventory,item.id,fields):inventory;
  }
  function addPurchase(state,inventory,eventId,fields,options={}) {
    const next=copy(state),event=requireEvent(next,eventId),id=options.id||makeId('purchase');
    assertFreeRecordId(event,id);
    const existingId=text(options.existingItemId), inventoryId=existingId||options.inventoryId||makeId('event_item');
    if(linkedInventoryIds(next).has(inventoryId)||(Techo.COLLECTION&&inventory.groups.some(group=>Catalog.links(group.catalogGroups).some(record=>record.inventoryId===inventoryId))))throw new Error('duplicate-inventory-link');
    let nextInventory=inventory,record;
    if(existingId) {
      const item=Techo.itemById(inventory,existingId);
      if(!item)throw new Error('missing-inventory-item');
      record=purchaseRecord({...item,...fields,price:priceText(fields?.price)||priceText(item.price)},id,existingId);
      if(DIRECT_CART)nextInventory=applyPurchaseToInventory(inventory,item,record);
    } else {
      record=purchaseRecord(fields,id,inventoryId);
      // This is the only action that creates a physical record. Never recreate one from history on load.
      nextInventory=Techo.createItem(inventory,{
        name:record.name,category:record.category,kind:fields.kind,image:record.image,price:record.price,note:record.note,remaining:'new',inUse:false,
        ...(Techo.ARCHIVE==='techo'&&Object.hasOwn(fields,'stockPageId')?{stockPageId:fields.stockPageId}:{}),
        ...(Techo.ARCHIVE==='techo'&&Object.hasOwn(fields,'stockGroupId')?{stockGroupId:fields.stockGroupId}:{})
      },inventoryId);
    }
    event.purchases.push(record);
    return {state:next,inventory:nextInventory,record,created:!existingId};
  }
  function updatePurchase(state,eventId,id,fields) {
    const next=copy(state),event=requireEvent(next,eventId),index=event.purchases.findIndex(p=>p.id===id);
    if(index<0)throw new Error('missing-purchase');
    const old=event.purchases[index];
    event.purchases[index]=purchaseRecord({...old,...fields},id,old.inventoryId);
    return next;
  }
  function renamePurchaseBundle(state,eventId,group,input) {
    const next=copy(state),event=requireEvent(next,eventId),name=text(input);
    const members=event.purchases.filter(item=>item.bundle===group);
    if(!group||!members.length)throw new Error('stale');
    if(!name||name.length>80)throw new Error('invalid-bundle');
    if(name!==group&&event.purchases.some(item=>item.bundle===name))throw new Error('duplicate-bundle');
    for(const item of members)item.bundle=name;
    return next;
  }
  function removePurchase(state,eventId,id) {
    const next=copy(state),event=requireEvent(next,eventId);
    if(!event.purchases.some(p=>p.id===id))throw new Error('missing-purchase');
    event.purchases=event.purchases.filter(p=>p.id!==id);
    return next;
  }
  function insertCartRef(state,eventId,wishId){
    const group=cartGroupName(cartItemById(state,eventId,wishId));
    const index=group?state.cart.findIndex(ref=>cartGroupName(cartItemById(state,ref.eventId,ref.wishId))===group):-1;
    state.cart.splice(index<0?0:index,0,{eventId,wishId});
  }
  function removeCartRef(state,eventId,id){state.cart=state.cart.filter(ref=>ref.eventId!==eventId||ref.wishId!==id);}
  function regroupCartRef(state,eventId,id,previousGroup){
    if(!DIRECT_CART||!isInCart(state,eventId,id)||cartGroupName(cartItemById(state,eventId,id))===previousGroup)return;
    removeCartRef(state,eventId,id);
    insertCartRef(state,eventId,id);
  }
  function addWish(state,eventId,fields,id=makeId('wish')) {
    const next=copy(state),event=requireEvent(next,eventId);
    assertFreeRecordId(event,id);
    event.missed.push(wishRecord({...fields,cartOutcome:undefined},id));
    insertCartRef(next,eventId,id);
    return next;
  }
  function updateWish(state,eventId,id,fields) {
    const next=copy(state),event=requireEvent(next,eventId),index=event.missed.findIndex(item=>item.id===id);
    if(index<0)throw new Error('missing-wish');
    const old=event.missed[index];
    event.missed[index]=wishRecord({...old,...fields,cartOutcome:old.cartOutcome},id);
    regroupCartRef(next,eventId,id,cartGroupName(old));
    return next;
  }
  function removeWish(state,eventId,id) {
    const next=copy(state),event=requireEvent(next,eventId);
    if(!event.missed.some(w=>w.id===id))throw new Error('missing-wish');
    event.missed=event.missed.filter(w=>w.id!==id);
    removeCartRef(next,eventId,id);
    return next;
  }
  const isInCart=(state,eventId,wishId)=>state.cart.some(ref=>ref.eventId===eventId&&ref.wishId===wishId);
  function addCartItem(state,fields,id=makeId('cart_item')){
    if(!DIRECT_CART)throw new Error('invalid-cart-item');
    const next=copy(state);
    if(directCartItem(next,id))throw new Error('duplicate-id');
    const item=wishRecord({...fields,cartGroupExplicit:true,cartOutcome:undefined},id);
    (next.directCartItems??=[]).push(item);
    insertCartRef(next,'',id);
    return next;
  }
  function updateCartItem(state,id,fields){
    const next=copy(state),item=directCartItem(next,id);
    if(!item||!isInCart(next,'',id))throw new Error('stale');
    const previousGroup=cartGroupName(item);
    Object.assign(item,wishRecord({...item,...fields,cartGroupExplicit:true,cartOutcome:undefined},id));
    regroupCartRef(next,'',id,previousGroup);
    return next;
  }
  function resolveCartItem(state,eventId,id,outcome){
    if(!DIRECT_CART||!CART_OUTCOMES.includes(outcome))throw new Error('invalid-cart-outcome');
    const next=copy(state),item=cartItemById(next,eventId,id);
    if(!item)throw new Error('stale');
    if(!isInCart(next,eventId,id)){
      if(item.cartOutcome===outcome)return next;
      throw new Error('stale');
    }
    item.cartOutcome=outcome;
    removeCartRef(next,eventId,id);
    return next;
  }
  function setCartActive(state,eventId,wishId,active) {
    if(!wishById(state,eventId,wishId))throw new Error('missing-wish');
    const next=copy(state),exists=isInCart(next,eventId,wishId);
    if(active&&!exists){delete wishById(next,eventId,wishId).cartOutcome;insertCartRef(next,eventId,wishId);}
    else if(!active&&exists)removeCartRef(next,eventId,wishId);
    return next;
  }
  function cartRows(state) {
    return state.cart.flatMap(ref=>{
      const event=ref.eventId?eventById(state,ref.eventId):null,wish=cartItemById(state,ref.eventId,ref.wishId);
      return wish?[{event,wish}]:[];
    });
  }
  // Grouping is presentation only; the original event and physical inventory links stay intact.
  const itemSortKey=id=>'item:'+id;
  const cartSortKey=(eventId,wishId)=>itemSortKey(cartKey(eventId,wishId));
  const cartGroupName=wish=>text(wish?.cartGroup)||(DIRECT_CART&&wish?.cartGroupExplicit===true?'':text(wish?.category));
  function groupRecords(records,groupOf,keyOf){
    const groups=new Map(),blocks=[];
    for(const record of records){
      const group=groupOf(record);
      if(!group){blocks.push({key:keyOf(record),group:'',rows:[record]});continue;}
      if(!groups.has(group)){
        const block={key:'group:'+group,group,rows:[]};
        groups.set(group,block);blocks.push(block);
      }
      groups.get(group).rows.push(record);
    }
    return blocks;
  }
  const purchaseGroups=event=>groupRecords(event.purchases,p=>p.bundle,p=>itemSortKey(p.id));
  const cartRowKey=row=>cartSortKey(row.event?.id||'',row.wish.id);
  const cartGroups=state=>groupRecords(cartRows(state),row=>cartGroupName(row.wish),cartRowKey);
  function sortEntries(state,spec){
    const individual=(rows,keyOf)=>rows.map(row=>({key:keyOf(row),group:'',rows:[row]}));
    if(spec.scope==='wish')return individual(requireEvent(state,spec.eventId).missed,item=>itemSortKey(item.id));
    if(spec.scope==='purchase')return purchaseGroups(requireEvent(state,spec.eventId));
    if(spec.scope==='cart')return cartGroups(state);
    if(spec.scope==='purchase-group'||spec.scope==='cart-group'){
      const purchase=spec.scope==='purchase-group';
      const blocks=purchase?purchaseGroups(requireEvent(state,spec.eventId)):cartGroups(state);
      const block=blocks.find(row=>row.group&&row.group===spec.group);
      if(!block)throw new Error('stale');
      return individual(block.rows,purchase?item=>itemSortKey(item.id):cartRowKey);
    }
    throw new Error('stale');
  }
  const sortKeys=(state,spec)=>sortEntries(state,spec).map(row=>row.key);
  function reorderItems(state,spec,order,expected){
    const next=copy(state),entries=sortEntries(next,spec),current=entries.map(row=>row.key);
    if(!Array.isArray(order)||order.length!==current.length||new Set(order).size!==current.length||
       order.some(key=>!current.includes(key))||(expected&&JSON.stringify(expected)!==JSON.stringify(current)))throw new Error('stale');
    const lookup=new Map(entries.map(row=>[row.key,row]));
    const sorted=order.flatMap(key=>lookup.get(key).rows);
    const replaceSubset=(all,subset,keyOf)=>{
      const keys=new Set(subset.map(keyOf));let i=0;
      return all.map(record=>keys.has(keyOf(record))?subset[i++]:record);
    };
    if(spec.scope==='wish')requireEvent(next,spec.eventId).missed=sorted;
    else if(spec.scope==='purchase')requireEvent(next,spec.eventId).purchases=sorted;
    else if(spec.scope==='purchase-group'){
      const event=requireEvent(next,spec.eventId);
      event.purchases=replaceSubset(event.purchases,sorted,item=>item.id);
    }else{
      const orderedRefs=sorted.map(({event,wish})=>({eventId:event?.id||'',wishId:wish.id}));
      next.cart=spec.scope==='cart'?orderedRefs:replaceSubset(next.cart,orderedRefs,ref=>cartSortKey(ref.eventId,ref.wishId));
    }
    return next;
  }
  const sortedEvents=state=>state.events.slice().sort((a,b)=>b.date.localeCompare(a.date));
  function writeAtomically(storage,changes) {
    const previous=changes.map(([key])=>[key,storage.getItem(key)]),written=[];
    try {
      for(let i=0;i<changes.length;i++){
        const [key,value]=changes[i];storage.setItem(key,JSON.stringify(value));written.push(i);
      }
    } catch(error) {
      let rollbackError=false;
      for(const i of written.reverse()){
        const [key,old]=previous[i];
        try {if(old===null)storage.removeItem(key);else storage.setItem(key,old);}catch{rollbackError=true;}
      }
      if(rollbackError)throw new Error('rollback-failed');
      throw error;
    }
  }
  function saveNewPurchase(storage,eventId,fields,options={}) {
    const state=read(storage),inventory=Techo.read(storage);
    if(options.expectedItem!==undefined&&JSON.stringify(Techo.itemById(inventory,options.existingItemId)??null)!==options.expectedItem)throw new Error('stale');
    const result=addPurchase(state,inventory,eventId,fields,options);
    const changes=result.inventory!==inventory?[[Techo.KEY,result.inventory],[KEY,result.state]]:[[KEY,result.state]];
    writeAtomically(storage,changes);
    return result;
  }
  function savePurchaseEdit(storage,eventId,id,fields,expected){
    const state=read(storage),inventory=Techo.read(storage),previous=purchaseById(state,eventId,id);
    const current=currentPurchase(previous,inventory);
    if(!current||JSON.stringify(current)!==expected)throw new Error('stale');
    const next=updatePurchase(state,eventId,id,{...current,...fields}),record=purchaseById(next,eventId,id);
    const nextInventory=applyPurchaseToInventory(inventory,Techo.itemById(inventory,record.inventoryId),record);
    const changes=nextInventory!==inventory?[[Techo.KEY,nextInventory],[KEY,next]]:[[KEY,next]];
    writeAtomically(storage,changes);
    return {state:next,inventory:nextInventory};
  }
  function saveInventoryEdit(storage,inventory,id,expectedPrice){
    const state=read(storage);
    const event=state.events.find(event=>event.purchases.some(record=>record.inventoryId===id));
    const record=event?.purchases.find(record=>record.inventoryId===id);
    if(record?.price!==expectedPrice)throw new Error('stale');
    const changes=[[Techo.KEY,inventory]];
    if(record){
      const fields=itemFields(Techo.itemById(inventory,id));
      if(Object.keys(fields).some(key=>fields[key]!==record[key]))changes.push([KEY,updatePurchase(state,event.id,record.id,fields)]);
    }
    writeAtomically(storage,changes);
  }
  const eventsInCategory=(state,id=null)=>sortedEvents(state).filter(event=>(event.categoryId||state.categories[0].id)===(id||state.categories[0].id));
  return Object.freeze({KEY,REASONS,SOURCES,CART_OUTCOMES,DEFAULT_CATEGORY_ID,empty,normalize,read,makeId,metadata,parseYen,spending,eventSpending,eventById,categoryById,addCategory,renameCategory,setCategoryHeading,reorderCategories,removeCategory,eventsInCategory,purchaseById,currentPurchase,wishById,newEvent,updateEvent,removeEvent,linkedInventoryIds,purchasePrices,addPurchase,updatePurchase,renamePurchaseBundle,removePurchase,addWish,updateWish,removeWish,addCartItem,updateCartItem,resolveCartItem,cartItemById,isInCart,setCartActive,cartRows,cartGroupName,purchaseGroups,cartGroups,itemSortKey,cartSortKey,sortKeys,reorderItems,sortedEvents,saveNewPurchase,savePurchaseEdit,saveInventoryEdit});
});
