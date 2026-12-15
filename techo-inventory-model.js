/* Shared physical inventory model. Each archive has independent records and reference history. */
(function (root, factory) {
  const api = factory(['doll','fandom','etc','life'].includes(root.PhysicalArchiveModule) ? root.PhysicalArchiveModule : 'techo',typeof module==='object'&&module.exports?require('./collection-catalog-model.js'):root.CollectionCatalogModel);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TechoInventoryModel = api;
})(globalThis, function (ARCHIVE,Catalog) {
  'use strict';
  const KEY = ARCHIVE + '_inventory_v1';
  const TITLE = ({techo:'Techo',doll:'Doll',fandom:'Fandom',etc:'Etc.',life:'Items'})[ARCHIVE];
  const LIFE = ARCHIVE==='life';
  const LIFE_AREAS = Object.freeze(['home','closet','daily']);
  const LIFE_HEADINGS = Object.freeze({home:'Home',closet:'Closet',daily:'Daily'});
  function requireLifeArea(area){if(!LIFE_AREAS.includes(area))throw new Error('invalid-life-area');return area;}
  const COLLECTION = ARCHIVE==='fandom'||ARCHIVE==='etc';
  const STOCK_IS_HOLDINGS = true;
  const STOCK_BUNDLES = ARCHIVE==='techo';
  const MIRROR_STOCK_SYSTEM = ARCHIVE==='techo';
  const GROUP_LAYOUTS = Object.freeze(['list','grid']);
  const DEFAULT_GROUP_LAYOUT = ARCHIVE==='fandom'?'grid':'list';
  const groupLayout = value => GROUP_LAYOUTS.includes(value)?value:DEFAULT_GROUP_LAYOUT;
  const TECHO = ARCHIVE==='techo';
  const DEFAULT_KIND = TECHO ? 'consumable' : 'durable';
  const KINDS = Object.freeze(TECHO?['consumable','counted','durable']:['consumable','retained','durable','undecided']);
  function normalizeKind(kind){
    if(TECHO&&kind==='retained')return 'consumable';
    if(TECHO&&kind==='undecided')return 'durable';
    return KINDS.includes(kind)?kind:DEFAULT_KIND;
  }
  const LEVELS = Object.freeze(['new', 'light', 'half', 'low', 'finished']);
  const YEN_PER_USE_UNIT = 20;
  const MAX_USE_UNITS = Math.floor(Number.MAX_SAFE_INTEGER/YEN_PER_USE_UNIT);
  const DAY_MS = 86400000;
  const defaultPage = (place,area='home') => ({id:place+'_page_default',name:LIFE&&place==='stock'?LIFE_HEADINGS[requireLifeArea(area)].toUpperCase():place==='system'&&COLLECTION?'COLLECTION':place.toUpperCase(),heading:place==='stock'?(LIFE?LIFE_HEADINGS[requireLifeArea(area)]:'Stock'):COLLECTION?'Collection':'System'});
  const empty = (area='home') => ({version:1,layoutVersion:1,stockPages:[defaultPage('stock',area)],systemPages:[defaultPage('system')],stockGroups:[],items:[],groups:[],history:[]});
  const text = value => typeof value === 'string' ? value.trim() : '';
  const matchingName = value => text(value).normalize('NFKC').toLocaleLowerCase();
  const priceText = value => typeof value==='number'&&Number.isFinite(value)&&value>=0?String(value):text(value);
  // Both EVENT and the physical collections use the same exact yen/unknown semantics.
  function parseYen(value){
    const raw=priceText(value).normalize('NFKC').trim();
    if(/^(?:無料|无料|免费|free)$/i.test(raw))return 0;
    const amount=raw.replace(/^(?:¥|JPY)\s*/i,'').replace(/\s*(?:円|日元|JPY|yen)$/i,'').trim();
    if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(amount))return null;
    const number=Number(amount.replace(/,/g,''));return Number.isSafeInteger(number)?number:null;
  }
  function spending(items,priceOf=item=>item.price){
    let amount=0,known=0,unknown=0;
    for(const item of items){const value=parseYen(priceOf(item));if(value===null||!Number.isSafeInteger(amount+value))unknown++;else{amount+=value;known++;}}
    return {amount,known,unknown};
  }
  const itemPrice=(item,purchasePrices)=>purchasePrices?.has(item.id)?priceText(purchasePrices.get(item.id)):priceText(item.price);
  const collectionSpending=(items,purchasePrices)=>spending([...new Map(items.map(item=>[item.id,item])).values()],item=>itemPrice(item,purchasePrices));
  const itemById = (state, id) => state.items.find(item => item.id === id);
  const groupById = (state, id) => state.groups.find(group => group.id === id);
  const historyById = (state,id) => (state.history||[]).find(entry=>entry.id===id);
  const stockGroupById = (state,id) => state.stockGroups.find(group=>group.id===id);
  const pageField = place => {if(place==='stock')return 'stockPages';if(place==='system')return 'systemPages';throw new Error('invalid-page');};
  const pages = (state,place) => state[pageField(place)];
  const pageById = (state,place,id) => pages(state,place).find(page=>page.id===id);
  const firstPage = (state,place) => pages(state,place)[0].id;
  const progressKind = kind => kind==='consumable'||!TECHO&&kind==='retained';
  const hasProgress = item => progressKind(item.kind);
  const isFinished = item => hasProgress(item)&&item.remaining==='finished';
  const isConsumed = item => item.kind==='consumable'&&isFinished(item)&&!(TECHO&&item.keepWhenFinished);
  const isPresent = item => !isConsumed(item);
  const isUsing = item => Boolean(item.inUse && !isFinished(item));
  const isMirroredStockMember = item => Boolean(MIRROR_STOCK_SYSTEM&&item?.systemPlacement==='stock'&&item.groupId&&!isFinished(item));
  const light = item => isConsumed(item)?'consumed':isFinished(item)?'finished':isUsing(item)?'using':'unlit';
  const levelBars = item => hasProgress(item)?LEVELS.length-1-LEVELS.indexOf(item.remaining):null;
  const progressLevel = item => hasProgress(item)?Math.max(0,LEVELS.indexOf(item.remaining)):null;
  const nextLevel = level => LEVELS[(LEVELS.indexOf(level)+1)%LEVELS.length];

  // The Japan workday changes at 04:00, five hours before the UTC date changes.
  function workingDate(now=Date.now()){return new Date(Number(now)+5*3600000).toISOString().slice(0,10);}
  function dateNumber(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
    const date=new Date(value+'T00:00:00Z');
    return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value?date.getTime()/DAY_MS:null;
  }
  const validUseUnits = number => Number.isSafeInteger(number)&&number>=0&&number<=MAX_USE_UNITS;
  const useUnits = number => validUseUnits(number)?number:0;
  function checkUseUnits(number){if(!validUseUnits(number))throw new Error('invalid-use-units');return number;}
  const isHoldingInUse = item => item.kind==='durable'&&Boolean(item.inUse||item.groupId);
  function holdingDays(item,today=workingDate()){
    const start=dateNumber(item.heldSince),end=dateNumber(today);
    const elapsed=start===null||end===null?0:Math.max(0,end-start);
    return Math.min(MAX_USE_UNITS,useUnits(item.heldDays)+elapsed);
  }
  // Start and close the open interval at mutations. Reading never backdates a
  // legacy item, and repeated starts or pauses on the same day add no days.
  function syncHoldingClock(item,today,editedDays){
    if(!TECHO)return;
    const active=isHoldingInUse(item);
    if(editedDays!==undefined){
      item.heldDays=checkUseUnits(editedDays);
      delete item.heldSince;
    }
    if(active){
      if(!item.heldSince)item.heldSince=today;
    }else if(item.heldSince){
      item.heldDays=holdingDays(item,today);
      delete item.heldSince;
    }
  }
  // Reserve the endpoints for genuinely unused and fully recovered amounts.
  function percentOf(ratio){
    if(ratio===null)return null;
    if(ratio===0||ratio===1)return ratio*100;
    return Math.max(1,Math.min(99,Math.round(100*ratio)));
  }
  function usageProgress(item,price=item.price,today=workingDate()){
    const amount=parseYen(price),level=progressLevel(item);
    let ratio,usedYen,units=null;
    if(level!==null){
      ratio=level/(LEVELS.length-1);
      usedYen=amount===null?null:Math.round(ratio*amount);
    }else if(TECHO&&(item.kind==='counted'||item.kind==='durable')){
      units=item.kind==='counted'?useUnits(item.useCount):holdingDays(item,today);
      const value=units*YEN_PER_USE_UNIT;
      usedYen=amount===null?value:Math.min(amount,value);
      ratio=amount>0?usedYen/amount:null;
    }else return null;
    return {ratio,percent:percentOf(ratio),usedYen,leftYen:amount===null?null:amount-usedYen,units};
  }
  // A physically finished item still contributes to its former system.
  function groupUsagePercent(state,groupId,purchasePrices,today=workingDate()){
    if(!groupId)return null;
    let total=0,count=0;
    for(const item of state.items){
      if(item.groupId!==groupId&&!(isFinished(item)&&item.completedGroupId===groupId))continue;
      const ratio=usageProgress(item,itemPrice(item,purchasePrices),today)?.ratio;
      if(ratio!=null){total+=ratio;count++;}
    }
    return count?percentOf(total/count):null;
  }
  function makeId(prefix) {
    const uuid = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
    return prefix + '_' + uuid;
  }
  function normalizeItem(input, id) {
    const kind = normalizeKind(input.kind);
    const remaining = LEVELS.includes(input.remaining) ? input.remaining : 'new';
    const item = {
      id,
      name: text(input.name),
      category: text(input.category),
      kind,
      remaining, // Kept when management type changes.
      inUse: !LIFE && input.inUse === true,
      image: text(input.image),
      price: priceText(input.price),
      note: text(input.note),
      groupId: LIFE ? null : text(input.groupId) || null,
      stockGroupId: text(input.stockGroupId) || null,
      systemPageId: text(input.systemPageId) || null
    };
    if(STOCK_BUNDLES&&text(input.stockBundle))item.stockBundle=text(input.stockBundle);
    if(MIRROR_STOCK_SYSTEM&&['stock','manual'].includes(input.systemPlacement))item.systemPlacement=input.systemPlacement;
    if(TECHO){
      // Retained notebooks use the same levels as consumables and remain owned after the last level.
      if(input.kind==='retained'||input.keepWhenFinished===true)item.keepWhenFinished=true;
      if(validUseUnits(input.useCount))item.useCount=input.useCount;
      if(validUseUnits(input.heldDays))item.heldDays=input.heldDays;
      if(dateNumber(input.heldSince)!==null)item.heldSince=input.heldSince;
    }
    if (!item.id || !item.name) throw new Error('invalid-item');
    if (isFinished(item)) {
      item.inUse = false;
      if(MIRROR_STOCK_SYSTEM&&text(input.completedGroupId)){
        item.completedGroupId=text(input.completedGroupId);
        if(input.completedWasPrimary===true)item.completedWasPrimary=true;
      }
    }
    return item;
  }
  function normalizeGroup(input, id) {
    const group = {id, name: text(input.name), primaryId: text(input.primaryId) || null,pageId:text(input.pageId)||null,image:text(input.image),layout:groupLayout(input.layout)};
    if (!group.id || !group.name) throw new Error('invalid-group');
    if(COLLECTION)group.catalogGroups=Catalog.normalizeGroups(input.catalogGroups);
    if(MIRROR_STOCK_SYSTEM&&text(input.sourceStockGroupId))group.sourceStockGroupId=text(input.sourceStockGroupId);
    return group;
  }
  function normalizePage(input){
    const page={id:text(input?.id),name:text(input?.name),heading:text(input?.heading)||text(input?.name)};
    if(!page.id||!page.name)throw new Error('invalid-page');return page;
  }
  function normalizeStockGroup(input,id){
    const group={id,name:text(input?.name),pageId:text(input?.pageId)||null,manual:input?.manual===true,image:text(input?.image),layout:groupLayout(input?.layout)};
    if(!group.id||!group.name)throw new Error('invalid-stock-group');return group;
  }
  // A subgroup belongs only to its current STOCK collection, never to SYSTEM.
  function assignStockGroup(item,id){if(item.stockGroupId!==id){item.stockGroupId=id;delete item.stockBundle;}}
  function historyDate(value){
    const date=text(value);
    if(dateNumber(date)===null)throw new Error('invalid-history-date');return date;
  }
  function snapshotItem(value){
    const {id,name,category,kind,remaining,inUse,image,price,note,keepWhenFinished}=normalizeItem(value,text(value?.id));
    return {id,name,category,kind,remaining,inUse,image,price,note,...(keepWhenFinished?{keepWhenFinished}:{})};
  }
  function normalizeHistory(value){
    if(!Array.isArray(value?.items))throw new Error('invalid-history');
    const entry={id:text(value.id),groupId:text(value.groupId),pageId:text(value.pageId),name:text(value.name),image:text(value.image),date:historyDate(value.date),primaryId:text(value.primaryId)||null,completedId:text(value.completedId),items:value.items.map(snapshotItem)};
    if(!entry.id||!entry.groupId||!entry.name||new Set(entry.items.map(item=>item.id)).size!==entry.items.length||!entry.items.some(item=>item.id===entry.completedId&&isFinished(item)))throw new Error('invalid-history');
    if(!entry.items.some(item=>item.id===entry.primaryId))entry.primaryId=null;
    return entry;
  }
  const itemStockPage=(state,item)=>stockGroupById(state,item?.stockGroupId)?.pageId;
  function legacyCompletionPage(state,entry){
    const system=groupById(state,text(entry.groupId));
    const source=stockGroupById(state,system?.sourceStockGroupId);
    const name=matchingName(pageById(state,'system',text(entry.pageId))?.name);
    return source?.pageId||state.stockPages.find(page=>matchingName(page.name)===name)?.id;
  }
  function normalizeCompletion(state,value){
    const id=text(value?.id),completedId=text(value?.completedId);
    const saved=value?.item||(completedId&&Array.isArray(value?.items)?value.items.find(item=>text(item?.id)===completedId):null);
    if(!id||!saved)throw new Error('invalid-history');
    const item=snapshotItem(saved);
    if(!isFinished(item))throw new Error('invalid-history');
    const savedPage=value.item?pageById(state,'stock',value.pageId)?.id:legacyCompletionPage(state,value);
    const pageId=itemStockPage(state,itemById(state,item.id))||savedPage||firstPage(state,'stock');
    const entry={id,pageId,date:text(value.date)?historyDate(value.date):'',item};
    if(value.autoCompletion===true)entry.autoCompletion=true;
    return entry;
  }
  function requirePage(state,place,id){if(!pageById(state,place,id))throw new Error('missing-page');return id;}
  function checkPageName(state,place,value,excludeId=null){
    const name=text(value);if(!name||name.length>40)throw new Error('invalid-page');
    if(pages(state,place).some(page=>page.id!==excludeId&&page.name.toLocaleLowerCase()===name.toLocaleLowerCase()))throw new Error('duplicate-page');
    return name;
  }
  // Assign legacy/imported records deterministically without writing anything on read.
  // A stock collection has its own name and page; it is not the item's physical type.
  function ensureStockGroup(state,category,pageId=null,excludeId=null){
    const name=text(category)||'Uncategorized';
    const namedPage=state.stockPages.find(page=>page.name.toLocaleLowerCase()===name.toLocaleLowerCase());
    const destination=pageId||namedPage?.id||firstPage(state,'stock');
    const matching=state.stockGroups.find(group=>group.id!==excludeId&&group.pageId===destination&&group.name===name)||(!pageId&&!namedPage?state.stockGroups.find(group=>group.id!==excludeId&&group.name===name):null);
    if(matching)return matching.id;
    const base='stock_auto_'+encodeURIComponent(JSON.stringify([destination,name]));let id=base;
    for(let i=2;stockGroupById(state,id);i++)id=base+'_'+i;
    state.stockGroups.push({id,name,pageId:destination,manual:false,image:'',layout:DEFAULT_GROUP_LAYOUT});return id;
  }
  // All active Techo records belong to an actual SYSTEM column. Deterministic
  // IDs also make the projection of old standalone records safe on read:
  // another refresh or device sees the same structure before the next write.
  function mirrorId(prefix,source,records){
    const base=prefix+'_'+encodeURIComponent(source);let id=base;
    for(let i=2;records.some(record=>record.id===id);i++)id=base+'_'+i;
    return id;
  }
  function ensureSystemGroup(state,item,preferredPageId=null){
    if(!MIRROR_STOCK_SYSTEM||!isUsing(item)||item.groupId)return;
    const source=stockGroupById(state,item.stockGroupId),sourcePage=pageById(state,'stock',source?.pageId);
    if(!source||!sourcePage)throw new Error('missing-stock-group');
    let page=preferredPageId?pageById(state,'system',preferredPageId):state.systemPages.find(entry=>matchingName(entry.name)===matchingName(sourcePage.name));
    const linked=state.groups.filter(entry=>entry.sourceStockGroupId===source.id);
    let group=linked.find(entry=>entry.pageId===page?.id)||(!preferredPageId?linked[0]:null);
    if(!group){
      if(!page){
        page=normalizePage({id:mirrorId('system_stock_page',sourcePage.id,state.systemPages),name:sourcePage.name,heading:sourcePage.heading});
        state.systemPages.push(page);
      }
      // A deliberate different page is independent; it must not redirect the
      // default destination of later items activated in STOCK.
      const linkSource=!preferredPageId||matchingName(page.name)===matchingName(sourcePage.name);
      group=state.groups.find(entry=>entry.pageId===page.id&&!entry.sourceStockGroupId&&matchingName(entry.name)===matchingName(source.name));
      if(group){if(linkSource)group.sourceStockGroupId=source.id;}
      else{
        group=normalizeGroup({name:source.name,pageId:page.id,image:source.image,layout:source.layout,sourceStockGroupId:linkSource?source.id:null},mirrorId('system_stock_group',JSON.stringify([source.id,page.id]),state.groups));
        state.groups.unshift(group);
      }
    }
    item.groupId=group.id;item.systemPageId=group.pageId;item.systemPlacement='stock';
  }
  // Preserve the last SYSTEM assignment for undo. The completion itself
  // records only the finished item, including when it was used without a set.
  function archiveFinishedItems(state,completedId=null,date=null,purchasePrices=null){
    if(!TECHO)return;
    const recorded=new Set(state.history.map(entry=>entry.item.id));
    for(const item of state.items){
      if(!isFinished(item))continue;
      const group=groupById(state,item.groupId),newlyFinished=item.id===completedId;
      if(!group&&!newlyFinished)continue;
      if(group){
        item.completedGroupId=group.id;
        if(group.primaryId===item.id)item.completedWasPrimary=true;
        item.groupId=null;item.inUse=false;
      }
      if(recorded.has(item.id))continue;
      const id=mirrorId('history_completed',item.id,state.history);
      const pageId=itemStockPage(state,item)||firstPage(state,'stock');
      const snapshot=snapshotItem({...item,price:itemPrice(item,purchasePrices)});
      state.history.unshift({id,pageId,date:newlyFinished?historyDate(date):'',item:snapshot,autoCompletion:true});
    }
  }
  function normalize(value,area='home') {
    if (!value || value.version !== 1 || !Array.isArray(value.items) || !Array.isArray(value.groups)) {
      throw new Error('invalid-inventory');
    }
    if(value.layoutVersion!==undefined&&value.layoutVersion!==1)throw new Error('invalid-inventory-layout');
    const legacy=value.layoutVersion===undefined;
    if(!legacy&&(!Array.isArray(value.stockPages)||!value.stockPages.length||!Array.isArray(value.systemPages)||!value.systemPages.length||!Array.isArray(value.stockGroups)))throw new Error('invalid-inventory-layout');
    if(value.history!==undefined&&!Array.isArray(value.history))throw new Error('invalid-history');
    const result = {
      version:1,layoutVersion:1,
      stockPages:legacy?[defaultPage('stock',area)]:value.stockPages.map(normalizePage),
      systemPages:legacy?[defaultPage('system')]:value.systemPages.map(normalizePage),
      stockGroups:legacy?[]:value.stockGroups.map(group=>normalizeStockGroup(group,text(group.id))),
      items: value.items.map(item => normalizeItem(item, text(item.id))),
      groups: value.groups.map(group => normalizeGroup(group, text(group.id))),
      history: []
    };
    if(COLLECTION&&value.activityImported===true)result.activityImported=true;
    for (const records of [result.items,result.groups,result.stockPages,result.systemPages,result.stockGroups]) {
      if (new Set(records.map(record => record.id)).size !== records.length) throw new Error('duplicate-id');
    }
    for(const group of result.stockGroups)if(!pageById(result,'stock',group.pageId))group.pageId=firstPage(result,'stock');
    for(const group of result.groups)if(!pageById(result,'system',group.pageId))group.pageId=firstPage(result,'system');
    const groupIds = new Set(result.groups.map(group => group.id));
    for (const item of result.items) {
      if (!groupIds.has(item.groupId)) item.groupId = null;
      if(!stockGroupById(result,item.stockGroupId))assignStockGroup(item,ensureStockGroup(result,item.category));
      item.systemPageId=groupById(result,item.groupId)?.pageId||(pageById(result,'system',item.systemPageId)?item.systemPageId:firstPage(result,'system'));
    }
    const history=(value.history||[]).map(entry=>TECHO?normalizeCompletion(result,entry):normalizeHistory(entry));
    if(new Set(history.map(entry=>entry.id)).size!==history.length)throw new Error('duplicate-id');
    if(TECHO){
      const byItem=new Map();
      for(const entry of history){
        const previous=byItem.get(entry.item.id);
        if(!previous||entry.date>previous.date)byItem.set(entry.item.id,entry);
      }
      result.history=[...byItem.values()];
    }else{
      for(const entry of history)if(!pageById(result,'system',entry.pageId))entry.pageId=firstPage(result,'system');
      result.history=history;
    }
    if(MIRROR_STOCK_SYSTEM)for(const item of result.items)ensureSystemGroup(result,item,item.systemPlacement==='manual'?item.systemPageId:null);
    archiveFinishedItems(result);
    repairPrimaries(result);
    return result;
  }
  // The old Doll catalog and reference lists remain in their original archive.
  // Only still-owned physical items and their assignments are projected into the new layout.
  // Do not write on read or re-import after an explicit save (even an empty inventory).
  function fromDollLegacy(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        (value.items !== undefined && !Array.isArray(value.items)) ||
        (value.sections !== undefined && !Array.isArray(value.sections))) throw new Error('invalid-doll-legacy');
    const sectionIds = new Map(), used = new Set();
    function legacyId(prefix, record, index){
      const base=prefix+encodeURIComponent(text(record.id)||String(index));
      let id=base;
      for(let n=2;used.has(id);n++)id=base+'_'+n;
      used.add(id);
      return id;
    }
    const groups=(value.sections||[]).map((section,index)=>{
      if(!section||typeof section!=='object')throw new Error('invalid-doll-legacy');
      const id=legacyId('legacy_system_',section,index);
      if(text(section.id)&&!sectionIds.has(text(section.id)))sectionIds.set(text(section.id),id);
      return {id,name:text(section.name),primaryId:null,image:''};
    });
    const items=(value.items||[]).flatMap((item,index)=>{
      if(!item||typeof item!=='object')throw new Error('invalid-doll-legacy');
      if(item.disposition||!['pending','active'].includes(item.status))return [];
      const inUse=item.status==='active';
      return [{
        id:legacyId('legacy_item_',item,index),name:item.name,
        kind:item.category==='consumable'?'consumable':'durable',
        category:'',remaining:'new',inUse,
        groupId:inUse?(sectionIds.get(text(item.assignment))||null):null,
        image:text(item.img),note:text(item.note),
        price:typeof item.cost==='number'&&item.cost>0?String(item.cost):''
      }];
    });
    return normalize({...empty(),groups,items});
  }
  // Life is one synced notebook containing three independent stock surfaces.
  // Read-only initialization never writes empty areas or imports other stores.
  function readLifeStore(storage) {
    const raw=storage.getItem(KEY);
    if(raw===null)return {version:1,areas:Object.fromEntries(LIFE_AREAS.map(area=>[area,empty(area)]))};
    const store=JSON.parse(raw);
    if(!store||store.version!==1||!store.areas||LIFE_AREAS.some(area=>!Object.hasOwn(store.areas,area)))throw new Error('invalid-inventory');
    for(const area of LIFE_AREAS)normalize(store.areas[area],area);
    return store;
  }
  function writeLifeArea(storage,area,state,expected) {
    if(!LIFE)throw new Error('invalid-life-area');
    requireLifeArea(area);
    const store=readLifeStore(storage);
    if(expected!==undefined&&JSON.stringify(normalize(store.areas[area],area))!==JSON.stringify(expected))throw new Error('stale');
    const next=normalize(state,area);
    // Re-read the whole store before a mutation and replace only this area.
    // Other areas' latest records and layout are kept unchanged.
    storage.setItem(KEY,JSON.stringify({...store,areas:{...store.areas,[area]:next}}));
    return next;
  }
  function read(storage,area='home') {
    if(LIFE)return normalize(readLifeStore(storage).areas[requireLifeArea(area)],area);
    const raw = storage.getItem(KEY);
    if(raw!==null)return normalize(JSON.parse(raw));
    if(ARCHIVE==='doll'){
      const legacy=storage.getItem('doll_db2');
      if(legacy!==null)return fromDollLegacy(JSON.parse(legacy));
    }
    return empty();
  }
  function copy(state) {
    return normalize(state);
  }
  function repairPrimaries(state) {
    const members = new Map(state.items.map(item => [item.id, item.groupId]));
    for (const group of state.groups) {
      if (members.get(group.primaryId) !== group.id) group.primaryId = null;
    }
  }
  function assertGroup(state, groupId) {
    if (groupId && !groupById(state, groupId)) throw new Error('missing-group');
  }
  // Explicit page/column selection supersedes the old category fallback.
  // Imports that still supply only category continue to resolve as before.
  const stockFallbackCategory=(fields,item)=>ARCHIVE==='techo'&&text(fields.stockPageId)&&Object.hasOwn(fields,'stockGroupId')&&!text(fields.stockGroupId)?'':item.category;
  function createItem(state, fields, id = makeId('item'), date=workingDate()) {
    if (itemById(state, id)) throw new Error('duplicate-id');
    if(TECHO&&fields.useCount!==undefined)checkUseUnits(fields.useCount);
    const next = copy(state);
    const item = normalizeItem(fields, id);
    assertGroup(next, item.groupId);
    if(item.stockGroupId&&!stockGroupById(next,item.stockGroupId))throw new Error('missing-stock-group');
    item.stockGroupId=item.stockGroupId||ensureStockGroup(next,stockFallbackCategory(fields,item),fields.stockPageId?requirePage(next,'stock',fields.stockPageId):null);
    item.systemPageId=groupById(next,item.groupId)?.pageId||(item.systemPageId?requirePage(next,'system',item.systemPageId):firstPage(next,'system'));
    if(MIRROR_STOCK_SYSTEM&&!item.systemPlacement&&(item.groupId||text(fields.systemPageId)))item.systemPlacement='manual';
    next.items.unshift(item);
    ensureSystemGroup(next,item,text(fields.systemPageId)||null);
    syncHoldingClock(item,date,fields.totalHeldDays);
    archiveFinishedItems(next,isFinished(item)?id:null,date);
    repairPrimaries(next);
    return next;
  }
  function updateItem(state, id, patch, completion={}) {
    if(TECHO&&patch.useCount!==undefined)checkUseUnits(patch.useCount);
    const next = copy(state);
    const index = next.items.findIndex(item => item.id === id);
    if (index < 0) throw new Error('missing-item');
    const previous=next.items[index],item = normalizeItem({...previous, ...patch}, id);
    assertGroup(next, item.groupId);
    if(item.stockGroupId&&!stockGroupById(next,item.stockGroupId))throw new Error('missing-stock-group');
    item.stockGroupId=item.stockGroupId||ensureStockGroup(next,stockFallbackCategory(patch,item),patch.stockPageId?requirePage(next,'stock',patch.stockPageId):null);
    if(item.stockGroupId!==previous.stockGroupId&&!Object.hasOwn(patch,'stockBundle'))delete item.stockBundle;
    item.systemPageId=groupById(next,item.groupId)?.pageId||(item.systemPageId?requirePage(next,'system',item.systemPageId):firstPage(next,'system'));
    if(MIRROR_STOCK_SYSTEM){
      if(isMirroredStockMember(previous)&&item.groupId===previous.groupId&&patch.inUse===false&&!isFinished(item)){
        item.groupId=null;item.systemPlacement='stock';
      }else if(item.groupId!==previous.groupId||item.systemPageId!==previous.systemPageId){
        item.systemPlacement='manual';
        if(previous.groupId&&!item.groupId&&!Object.hasOwn(patch,'inUse'))item.inUse=false;
      }
    }
    next.items[index] = item;
    ensureSystemGroup(next,item,text(patch.systemPageId)||null);
    const date=completion.date||workingDate();
    syncHoldingClock(item,date,patch.totalHeldDays);
    archiveFinishedItems(next,!isFinished(previous)&&isFinished(item)?id:null,date,completion.purchasePrices);
    repairPrimaries(next);
    return next;
  }
  function setRemaining(state, id, remaining, completion={}) {
    const item = itemById(state, id);
    if (!item || !hasProgress(item) || !LEVELS.includes(remaining)) throw new Error('invalid-status');
    return updateItem(state, id, {remaining},completion);
  }
  function cycleRemaining(state,id,completion={}){const item=itemById(state,id);if(!item||!hasProgress(item))throw new Error('invalid-status');return setRemaining(state,id,nextLevel(item.remaining),completion);}
  // Restart an accidentally completed item from 0% in its previous combination,
  // without adding a STOCK progress control.
  function restoreCompletion(state,id){
    const next=copy(state),item=itemById(next,id);
    if(!MIRROR_STOCK_SYSTEM||!item||!isFinished(item))throw new Error('invalid-status');
    const group=groupById(next,item.completedGroupId);
    item.remaining='new';item.inUse=true;
    if(group){
      item.groupId=group.id;item.systemPageId=group.pageId;
      if(item.completedWasPrimary&&!group.primaryId)group.primaryId=item.id;
    }else ensureSystemGroup(next,item);
    delete item.completedGroupId;delete item.completedWasPrimary;
    next.history=next.history.filter(entry=>entry.item.id!==id||!entry.autoCompletion);
    repairPrimaries(next);return next;
  }
  function setUsing(state, id, inUse, date) {
    const item = itemById(state, id);
    if (!item || (inUse && isFinished(item))) throw new Error('invalid-status');
    return updateItem(state, id, {inUse},{date});
  }
  function removeItem(state, id) {
    if (!itemById(state, id)) throw new Error('missing-item');
    const next = copy(state);
    next.items = next.items.filter(item => item.id !== id);
    repairPrimaries(next);
    return next;
  }
  function saveGroup(state, fields, id = null, newId = makeId('group')) {
    const next = copy(state);
    if (id && !groupById(next, id)) throw new Error('missing-group');
    if (!id && groupById(next, newId)) throw new Error('duplicate-id');
    const old=groupById(next,id);
    const group = normalizeGroup({...fields,pageId:fields.pageId||old?.pageId||firstPage(next,'system'),image:fields.image===undefined?old?.image:fields.image,catalogGroups:fields.catalogGroups===undefined?old?.catalogGroups:fields.catalogGroups,layout:fields.layout===undefined?old?.layout:fields.layout,sourceStockGroupId:old?.sourceStockGroupId}, id || newId);
    requirePage(next,'system',group.pageId);
    // One physical object, one current group. The primary is also a member.
    const desired = new Set([...(fields.memberIds || []), ...(group.primaryId ? [group.primaryId] : [])]);
    for (const memberId of desired) {
      const item=itemById(next,memberId);if(!item)throw new Error('missing-item');
      if(MIRROR_STOCK_SYSTEM&&isFinished(item))throw new Error('invalid-status');
    }
    const date=workingDate();
    for (const item of next.items) {
      const previousGroup=item.groupId;
      if (desired.has(item.id)) {if(MIRROR_STOCK_SYSTEM&&item.groupId!==group.id)item.systemPlacement='manual';item.groupId=group.id;item.systemPageId=group.pageId;}
      else if (item.groupId === group.id) {item.groupId=null;if(MIRROR_STOCK_SYSTEM){item.inUse=false;item.systemPlacement='manual';}}
      if(previousGroup!==item.groupId)syncHoldingClock(item,date);
    }
    if (id) next.groups[next.groups.findIndex(entry => entry.id === id)] = group;
    else next.groups.unshift(group);
    repairPrimaries(next);
    return next;
  }
  function removeGroup(state, id) {
    if (!groupById(state, id)) throw new Error('missing-group');
    const next = copy(state);
    next.groups = next.groups.filter(group => group.id !== id);
    const date=workingDate();
    for (const item of next.items) if (item.groupId === id) {item.groupId=null;if(MIRROR_STOCK_SYSTEM){item.inUse=false;item.systemPlacement='manual';}syncHoldingClock(item,date);}
    return next;
  }
  // Other archives can still record a set from their SYSTEM view.
  function logCompletion(state,groupId,fields,id=makeId('history'),purchasePrices=null){
    if(TECHO)throw new Error('invalid-status');
    const next=copy(state),group=groupById(next,groupId);if(!group)throw new Error('missing-group');
    if(historyById(next,id))throw new Error('duplicate-id');
    const completedId=text(fields?.completedId),items=members(next,groupId);
    if(!items.some(item=>item.id===completedId&&isFinished(item)))throw new Error('invalid-status');
    if(next.history.some(entry=>entry.completedId===completedId))throw new Error('duplicate-history');
    const entry=normalizeHistory({id,groupId,pageId:group.pageId,name:group.name,image:group.image,date:fields.date,primaryId:group.primaryId,completedId,items:items.map(item=>({...item,price:itemPrice(item,purchasePrices)}))});
    next.history.unshift(entry);return next;
  }
  function historyPageId(state,entry,place='system'){
    if(!TECHO)return entry.pageId;
    return place==='stock'?(itemStockPage(state,itemById(state,entry.item.id))||entry.pageId):null;
  }
  const historyInPage=(state,pageId,place='system')=>(state.history||[]).filter(entry=>historyPageId(state,entry,place)===pageId).sort((a,b)=>b.date.localeCompare(a.date));
  function stockHistoryItems(state,pageId){
    if(!TECHO)return [];
    const rows=historyInPage(state,pageId,'stock').map(entry=>({entry,item:entry.item}));
    const recorded=new Set(rows.map(row=>row.item.id));
    for(const item of state.items){
      if(isFinished(item)&&itemStockPage(state,item)===pageId&&!recorded.has(item.id))rows.push({entry:null,item});
    }
    return rows;
  }
  function removeHistory(state,id){const next=copy(state);if(!historyById(next,id))throw new Error('missing-history');next.history=next.history.filter(entry=>entry.id!==id);return next;}
  function addPage(state,place,name,id=makeId(place+'_page')){
    const next=copy(state),label=checkPageName(next,place,name);if(!text(id)||pageById(next,place,id))throw new Error('duplicate-id');
    pages(next,place).push({id,name:label,heading:label});return next;
  }
  function renamePage(state,place,id,name){const next=copy(state),page=pageById(next,place,id);if(!page)throw new Error('missing-page');page.name=checkPageName(next,place,name,id);return next;}
  function setPageHeading(state,place,id,value){const next=copy(state),page=pageById(next,place,id),heading=text(value);if(!page)throw new Error('missing-page');if(!heading||heading.length>100)throw new Error('invalid-page');page.heading=heading;return next;}
  function validOrder(keys,order,expected){if(!Array.isArray(order)||order.length!==keys.length||new Set(order).size!==keys.length||order.some(key=>!keys.includes(key))||(expected&&JSON.stringify(expected)!==JSON.stringify(keys)))throw new Error('stale');}
  function reorderPages(state,place,order,expected){const next=copy(state),keys=pages(next,place).map(page=>page.id);validOrder(keys,order,expected);next[pageField(place)]=order.map(id=>pageById(next,place,id));return next;}
  function removePage(state,place,id){
    const next=copy(state);requirePage(next,place,id);if(pages(next,place).length===1)throw new Error('last-page');
    next[pageField(place)]=pages(next,place).filter(page=>page.id!==id);const target=firstPage(next,place);
    if(place==='stock')for(const group of next.stockGroups){if(group.pageId===id)group.pageId=target;}
    else {for(const group of next.groups){if(group.pageId===id)group.pageId=target;}for(const item of next.items){if(item.systemPageId===id)item.systemPageId=target;}}
    if(place===(TECHO?'stock':'system'))for(const entry of next.history){if(entry.pageId===id)entry.pageId=target;}
    return next;
  }
  function saveStockGroup(state,fields,id=null,newId=makeId('stock_group')){
    const next=copy(state),old=id?stockGroupById(next,id):null;
    if(id&&!old)throw new Error('missing-stock-group');if(!id&&stockGroupById(next,newId))throw new Error('duplicate-id');
    const group=normalizeStockGroup({name:fields.name,pageId:fields.pageId||old?.pageId||firstPage(next,'stock'),manual:true,image:fields.image===undefined?old?.image:fields.image,layout:fields.layout===undefined?old?.layout:fields.layout},id||newId);
    requirePage(next,'stock',group.pageId);
    if(id)next.stockGroups[next.stockGroups.findIndex(entry=>entry.id===id)]=group;else next.stockGroups.unshift(group);
    if(Array.isArray(fields.memberIds)){
      const desired=new Set(fields.memberIds),available=stockItems(next),availableIds=new Set(available.map(item=>item.id));
      for(const memberId of desired)if(!availableIds.has(memberId))throw new Error('stale');
      for(const item of available){
        if(desired.has(item.id))assignStockGroup(item,group.id);
        else if(item.stockGroupId===group.id)assignStockGroup(item,ensureStockGroup(next,'',group.pageId,group.id));
      }
    }
    return next;
  }
  function removeStockGroup(state,id){
    const next=copy(state),group=stockGroupById(next,id);if(!group)throw new Error('missing-stock-group');
    const affected=next.items.filter(item=>item.stockGroupId===id);
    next.stockGroups=next.stockGroups.filter(entry=>entry.id!==id);
    if(affected.length){const target=ensureStockGroup(next,'',group.pageId);for(const item of affected)assignStockGroup(item,target);}
    return next;
  }
  const members = (state, groupId) => state.items.filter(item => item.groupId === groupId);
  const categories = state => [...new Set(state.items.map(item => item.category).filter(Boolean))].sort((a,b) => a.localeCompare(b));
  // placement is the preferred working page, not necessarily exclusive visibility.
  // All physical archive modules show every still-owned object in STOCK,
  // even while in use, in a combination, or sorted into a collection.
  // Techo retains completed objects for STOCK history and restoration.
  // Other archive modules keep their established placement rules.
  const placement=item=>LIFE||MIRROR_STOCK_SYSTEM&&isFinished(item)?'stock':(item.groupId||isUsing(item)||isFinished(item)?'system':'stock');
  const stockItems=state=>LIFE||MIRROR_STOCK_SYSTEM?state.items.slice():state.items.filter(isPresent);
  const activeItems=(state,pageId=null)=>state.items.filter(item=>!item.groupId&&isUsing(item)&&(!pageId||item.systemPageId===pageId));
  const completedItems=(state,pageId=null)=>MIRROR_STOCK_SYSTEM?[]:state.items.filter(item=>!item.groupId&&isFinished(item)&&(!pageId||item.systemPageId===pageId));
  const stockGroupItems=(state,id)=>stockItems(state).filter(item=>item.stockGroupId===id);
  const currentStockGroupItems=(state,id)=>stockGroupItems(state,id).filter(item=>!TECHO||!isFinished(item));
  const stockBundleMembers=(state,id,name)=>state.items.filter(item=>item.stockGroupId===id&&item.stockBundle===name);
  const stockBundleNames=(state,id)=>[...new Set(state.items.filter(item=>item.stockGroupId===id).map(item=>item.stockBundle).filter(Boolean))];
  // Like EVENT shopping bundles, each item remains one physical record.
  function stockBlocks(state,id){
    const blocks=[],byName=new Map();
    for(const item of currentStockGroupItems(state,id)){
      const bundle=STOCK_BUNDLES?item.stockBundle||'':'';
      if(!bundle){blocks.push({key:'item:'+item.id,bundle:'',items:[item]});continue;}
      if(!byName.has(bundle)){const block={key:'bundle:'+bundle,bundle,items:[]};byName.set(bundle,block);blocks.push(block);}
      byName.get(bundle).items.push(item);
    }
    return blocks;
  }
  function renameStockBundle(state,groupId,oldName,value){
    const next=copy(state),name=text(value),members=stockBundleMembers(next,groupId,oldName);
    if(!STOCK_BUNDLES||!stockGroupById(next,groupId)||!oldName||!members.length)throw new Error('missing-stock-bundle');
    if(name.length>80)throw new Error('invalid-stock-bundle');
    if(name&&name!==oldName&&stockBundleNames(next,groupId).includes(name))throw new Error('duplicate-stock-bundle');
    for(const item of members){if(name)item.stockBundle=name;else delete item.stockBundle;}
    return next;
  }
  const stockGroupsInPage=(state,pageId)=>state.stockGroups.filter(group=>group.pageId===pageId&&(group.manual||stockGroupItems(state,group.id).length));
  const systemsInPage=(state,pageId)=>state.groups.filter(group=>(!pageId||group.pageId===pageId)&&(!MIRROR_STOCK_SYSTEM||!(group.sourceStockGroupId||group.id.startsWith('system_stock_group_')||state.items.some(item=>isFinished(item)&&item.completedGroupId===group.id))||members(state,group.id).length));
  function sortEntries(state,spec){
    const records=items=>items.map(item=>({key:item.id,items:[item]}));
    if(spec.scope==='stock-groups')return stockGroupsInPage(state,spec.pageId).map(group=>({key:group.id,group}));
    if(spec.scope==='stock-items')return records(currentStockGroupItems(state,spec.groupId));
    if(spec.scope==='stock-blocks')return stockBlocks(state,spec.groupId);
    if(spec.scope==='stock-bundle'){
      const block=stockBlocks(state,spec.groupId).find(entry=>entry.bundle&&entry.bundle===spec.bundle);
      if(!block)throw new Error('stale');
      return records(block.items);
    }
    if(spec.scope==='systems')return systemsInPage(state,spec.pageId).map(group=>({key:group.id,group}));
    if(spec.scope==='members'){
      const group=groupById(state,spec.groupId);if(!group)throw new Error('stale');
      return records(members(state,group.id).filter(item=>item.id!==group.primaryId));
    }
    if(spec.scope==='using')return records(activeItems(state,spec.pageId));
    if(spec.scope==='finished')return records(completedItems(state,spec.pageId));
    throw new Error('stale');
  }
  const sortKeys=(state,spec)=>sortEntries(state,spec).map(entry=>entry.key);
  function reorder(state,spec,order,expected){
    const next=copy(state),entries=sortEntries(next,spec),keys=entries.map(entry=>entry.key);
    validOrder(keys,order,expected);
    const lookup=new Map(entries.map(entry=>[entry.key,entry]));
    if(spec.scope==='systems'||spec.scope==='stock-groups'){
      const field=spec.scope==='systems'?'groups':'stockGroups',ids=new Set(keys),ordered=order.map(key=>lookup.get(key).group);let i=0;
      next[field]=next[field].map(group=>ids.has(group.id)?ordered[i++]:group);
    }
    else{
      const ordered=order.flatMap(key=>lookup.get(key).items),ids=new Set(ordered.map(item=>item.id));let i=0;
      next.items=next.items.map(item=>ids.has(item.id)?ordered[i++]:item);
    }
    return next;
  }
  function stats(state) {
    const result = {total: state.items.length, consumables: 0, retained: 0, durables: 0, undecided: 0, unfinished: 0, low: 0, finished: 0, using: 0, groups: state.groups.length};
    for (const item of state.items) {
      if (isUsing(item)) result.using++;
      if (item.kind === 'durable'||item.kind==='counted') result.durables++;
      else if (item.kind === 'undecided') result.undecided++;
      else if (hasProgress(item)) {
        if(item.kind==='retained')result.retained++;else result.consumables++;
        if (isFinished(item)) result.finished++;
        else {
          result.unfinished++;
          if (item.remaining === 'low') result.low++;
        }
      }
    }
    return result;
  }
  function statusMatches(item, status) {
    if (!status || status === 'all') return true;
    if (status === 'using') return isUsing(item);
    if (status === 'idle') return !isFinished(item) && !isUsing(item);
    if (status === 'unfinished') return hasProgress(item)&&!isFinished(item);
    return hasProgress(item)&&item.remaining===status;
  }
  const searchable = values => values.join(' ').toLocaleLowerCase();
  function filterItems(state, filters = {}) {
    const query = text(filters.query).toLocaleLowerCase();
    const names = new Map(state.groups.map(group => [group.id, group.name]));
    return state.items.filter(item => (
      (!filters.kind || filters.kind === 'all' || item.kind === filters.kind) &&
      (!filters.category || item.category === filters.category) &&
      statusMatches(item, filters.status) &&
      (!query || searchable([item.name, item.category, item.note, item.stockBundle, names.get(item.groupId)]).includes(query))
    ));
  }
  function filterGroups(state, query = '') {
    const term = text(query).toLocaleLowerCase();
    return state.groups.filter(group => !term || searchable([group.name, ...members(state, group.id).flatMap(item => [item.name, item.category, item.note])]).includes(term));
  }
  return Object.freeze({KEY,ARCHIVE,TITLE,COLLECTION,LIFE,LIFE_AREAS,STOCK_IS_HOLDINGS,STOCK_BUNDLES,MIRROR_STOCK_SYSTEM,GROUP_LAYOUTS,DEFAULT_GROUP_LAYOUT,DEFAULT_KIND,KINDS,LEVELS,empty,normalize,normalizeKind,read,writeLifeArea,makeId,itemById,groupById,stockGroupById,historyById,pages,pageById,firstPage,progressKind,hasProgress,isFinished,isConsumed,isPresent,isUsing,isMirroredStockMember,light,levelBars,progressLevel,nextLevel,workingDate,holdingDays,usageProgress,groupUsagePercent,priceText,parseYen,spending,itemPrice,collectionSpending,createItem,updateItem,setRemaining,cycleRemaining,restoreCompletion,setUsing,removeItem,saveGroup,removeGroup,logCompletion,historyPageId,historyInPage,stockHistoryItems,removeHistory,addPage,renamePage,setPageHeading,reorderPages,removePage,saveStockGroup,removeStockGroup,members,categories,placement,stockItems,activeItems,completedItems,stockGroupItems,currentStockGroupItems,stockBlocks,stockBundleMembers,stockBundleNames,renameStockBundle,stockGroupsInPage,systemsInPage,sortKeys,reorder,stats,filterItems,filterGroups});
});
