/* Attended stationery events. Purchases link to physical Techo records; missed items keep their historical snapshot. */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./techo-inventory-model.js') : root.TechoInventoryModel);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StationeryEventsModel = api;
})(globalThis, function (Techo) {
  'use strict';
  const KEY = 'stationery_event_log_v1';
  const REASONS = Object.freeze(['expensive','sold-out','hesitated','other']);
  const empty = () => ({version:1,categories:[],events:[],cart:[]});
  const text = value => typeof value === 'string' ? value.trim() : '';
  const lines = values => (Array.isArray(values) ? values : []).map(text).filter(Boolean);
  const makeId = prefix => Techo.makeId(prefix);
  const eventById = (state,id) => state.events.find(event=>event.id===id);
  const categoryById = (state,id) => (state.categories||[]).find(category=>category.id===id);
  const purchaseById = (state,eventId,id) => eventById(state,eventId)?.purchases.find(item=>item.id===id);
  const wishById = (state,eventId,id) => eventById(state,eventId)?.missed.find(item=>item.id===id);
  function dateValue(input) {
    const date = text(input);
    const parsed = new Date(date+'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10)!==date) throw new Error('invalid-date');
    return date;
  }
  function metadata(input) {
    const result = {name:text(input.name),date:dateValue(input.date),location:text(input.location),poster:text(input.poster),categoryId:text(input.categoryId)||null,ticket:typeof input.ticket==='number'&&Number.isFinite(input.ticket)&&input.ticket>=0?String(input.ticket):text(input.ticket),note:text(input.note),happy:lines(input.happy),interesting:lines(input.interesting)};
    if (!result.name) throw new Error('invalid-event');
    return result;
  }
  function itemFields(input) {
    const result = {name:text(input.name),category:text(input.category),kind:Techo.KINDS.includes(input.kind)?input.kind:'consumable',image:text(input.image),price:text(input.price),note:text(input.note)};
    if (!result.name) throw new Error('invalid-item');
    return result;
  }
  function purchaseRecord(input,id,inventoryId) {
    if (!id || !inventoryId) throw new Error('invalid-purchase');
    return {id,inventoryId,...itemFields(input)};
  }
  function wishRecord(input,id) {
    if (!id) throw new Error('invalid-wish');
    return {id,...itemFields(input),reason:REASONS.includes(input.reason)?input.reason:'other'};
  }
  function eventRecord(input,id) {
    if (!id) throw new Error('invalid-event');
    return {id,...metadata(input),
      purchases:(Array.isArray(input.purchases)?input.purchases:[]).map(p=>purchaseRecord(p,text(p.id),text(p.inventoryId))),
      missed:(Array.isArray(input.missed)?input.missed:[]).map(w=>wishRecord(w,text(w.id)))};
  }
  function categoryRecord(input) {
    const category={id:text(input?.id),name:text(input?.name)};
    if(!category.id||!category.name)throw new Error('invalid-category');
    return category;
  }
  function checkedCategoryName(state,input,excludeId=null){
    const name=text(input),key=name.toLocaleLowerCase();
    if(!name||name.length>40)throw new Error('invalid-category');
    if(['log','cart'].includes(key)||(state.categories||[]).some(c=>c.id!==excludeId&&c.name.toLocaleLowerCase()===key))throw new Error('duplicate-category');
    return name;
  }
  function checkCategory(state,id){if(id&&!categoryById(state,id))throw new Error('missing-category');}
  const cartKey = (eventId,wishId) => JSON.stringify([eventId,wishId]);
  function normalize(value) {
    if (!value || value.version!==1 || !Array.isArray(value.events) || !Array.isArray(value.cart)) throw new Error('invalid-event-log');
    const categories=(Array.isArray(value.categories)?value.categories:[]).map(categoryRecord);
    const categoryIds=new Set(categories.map(c=>c.id));
    if(categoryIds.size!==categories.length)throw new Error('duplicate-id');
    const events=value.events.map(e=>eventRecord(e,text(e.id)));
    for(const event of events)if(event.categoryId&&!categoryIds.has(event.categoryId))event.categoryId=null;
    if(new Set(events.map(e=>e.id)).size!==events.length)throw new Error('duplicate-id');
    const inventoryIds = new Set(), wishKeys = new Set();
    for(const e of events) {
      const recordIds = [...e.purchases,...e.missed].map(item=>item.id);
      if(new Set(recordIds).size!==recordIds.length)throw new Error('duplicate-id');
      for(const p of e.purchases) {
        if(inventoryIds.has(p.inventoryId))throw new Error('duplicate-inventory-link');
        inventoryIds.add(p.inventoryId);
      }
      for(const w of e.missed)wishKeys.add(cartKey(e.id,w.id));
    }
    const seen=new Set(),cart=[];
    for(const ref of value.cart) {
      const eventId=text(ref?.eventId),wishId=text(ref?.wishId),key=cartKey(eventId,wishId);
      if(wishKeys.has(key)&&!seen.has(key)){seen.add(key);cart.push({eventId,wishId});}
    }
    return {version:1,categories,events,cart};
  }
  function read(storage) {
    const raw=storage.getItem(KEY);
    return raw===null?empty():normalize(JSON.parse(raw));
  }
  function copy(state) {
    return {version:1,categories:(state.categories||[]).map(c=>({...c})),events:state.events.map(e=>({...e,happy:[...e.happy],interesting:[...e.interesting],purchases:e.purchases.map(p=>({...p})),missed:e.missed.map(w=>({...w}))})),cart:state.cart.map(ref=>({...ref}))};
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
    next.categories.push({id,name:checkedCategoryName(next,name)});
    return next;
  }
  function renameCategory(state,id,name){
    const next=copy(state),category=categoryById(next,id);
    if(!category)throw new Error('missing-category');
    category.name=checkedCategoryName(next,name,id);
    return next;
  }
  function removeCategory(state,id){
    const next=copy(state);
    if(!categoryById(next,id))throw new Error('missing-category');
    next.categories=next.categories.filter(c=>c.id!==id);
    for(const event of next.events)if(event.categoryId===id)event.categoryId=null;
    return next;
  }
  function newEvent(state,fields,id=makeId('event')) {
    const next=copy(state);
    if(eventById(next,id))throw new Error('duplicate-id');
    const record=eventRecord({...fields,purchases:[],missed:[]},id);checkCategory(next,record.categoryId);
    next.events.unshift(record);
    return next;
  }
  function updateEvent(state,id,fields) {
    const next=copy(state),event=requireEvent(next,id);
    const nextMeta=metadata({...event,...fields});checkCategory(next,nextMeta.categoryId);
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
    return new Set(state.events.flatMap(e=>e.purchases.map(p=>p.inventoryId)));
  }
  function addPurchase(state,inventory,eventId,fields,options={}) {
    const next=copy(state),event=requireEvent(next,eventId),id=options.id||makeId('purchase');
    assertFreeRecordId(event,id);
    const existingId=text(options.existingItemId), inventoryId=existingId||options.inventoryId||makeId('event_item');
    if(linkedInventoryIds(next).has(inventoryId))throw new Error('duplicate-inventory-link');
    let nextInventory=inventory,record;
    if(existingId) {
      const item=Techo.itemById(inventory,existingId);
      if(!item)throw new Error('missing-inventory-item');
      record=purchaseRecord({...item,...fields},id,existingId);
    } else {
      record=purchaseRecord(fields,id,inventoryId);
      // This is the only action that creates a physical record. Never recreate one from history on load.
      nextInventory=Techo.createItem(inventory,{
        name:record.name,category:record.category,kind:record.kind,image:record.image,note:record.note,remaining:'new',inUse:false
      },inventoryId);
    }
    event.purchases.push(record);
    return {state:next,inventory:nextInventory,record,created:!existingId};
  }
  function updatePurchase(state,eventId,id,fields) {
    const next=copy(state),event=requireEvent(next,eventId),index=event.purchases.findIndex(p=>p.id===id);
    if(index<0)throw new Error('missing-purchase');
    const old=event.purchases[index];
    // Event history is a snapshot. The user can edit the physical record in Techo independently.
    event.purchases[index]=purchaseRecord({...old,...fields},id,old.inventoryId);
    return next;
  }
  function removePurchase(state,eventId,id) {
    const next=copy(state),event=requireEvent(next,eventId);
    if(!event.purchases.some(p=>p.id===id))throw new Error('missing-purchase');
    event.purchases=event.purchases.filter(p=>p.id!==id);
    return next;
  }
  function addWish(state,eventId,fields,id=makeId('wish')) {
    const next=copy(state),event=requireEvent(next,eventId);
    assertFreeRecordId(event,id);
    event.missed.push(wishRecord(fields,id));
    next.cart.unshift({eventId,wishId:id});
    return next;
  }
  function updateWish(state,eventId,id,fields) {
    const next=copy(state),event=requireEvent(next,eventId),index=event.missed.findIndex(item=>item.id===id);
    if(index<0)throw new Error('missing-wish');
    event.missed[index]=wishRecord({...event.missed[index],...fields},id);
    return next;
  }
  function removeWish(state,eventId,id) {
    const next=copy(state),event=requireEvent(next,eventId);
    if(!event.missed.some(w=>w.id===id))throw new Error('missing-wish');
    event.missed=event.missed.filter(w=>w.id!==id);
    next.cart=next.cart.filter(ref=>ref.eventId!==eventId||ref.wishId!==id);
    return next;
  }
  const isInCart=(state,eventId,wishId)=>state.cart.some(ref=>ref.eventId===eventId&&ref.wishId===wishId);
  function setCartActive(state,eventId,wishId,active) {
    if(!wishById(state,eventId,wishId))throw new Error('missing-wish');
    const next=copy(state),exists=isInCart(next,eventId,wishId);
    if(active&&!exists)next.cart.unshift({eventId,wishId});
    else if(!active&&exists)next.cart=next.cart.filter(ref=>ref.eventId!==eventId||ref.wishId!==wishId);
    return next;
  }
  function cartRows(state) {
    return state.cart.flatMap(ref=>{
      const event=eventById(state,ref.eventId),wish=event?.missed.find(w=>w.id===ref.wishId);
      return event&&wish?[{event,wish}]:[];
    });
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
    const result=addPurchase(state,inventory,eventId,fields,options);
    const changes=result.created?[[Techo.KEY,result.inventory],[KEY,result.state]]:[[KEY,result.state]];
    writeAtomically(storage,changes);
    return result;
  }
  const eventsInCategory=(state,id=null)=>sortedEvents(state).filter(event=>(event.categoryId||null)===(id||null));
  return Object.freeze({KEY,REASONS,empty,normalize,read,makeId,metadata,eventById,categoryById,addCategory,renameCategory,removeCategory,eventsInCategory,purchaseById,wishById,newEvent,updateEvent,removeEvent,linkedInventoryIds,addPurchase,updatePurchase,removePurchase,addWish,updateWish,removeWish,isInCart,setCartActive,cartRows,sortedEvents,saveNewPurchase});
});
