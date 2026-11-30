/* Convert Activity into the two new collection archives without modifying its
   original storage. Stable IDs, retained source photos and a two-key commit
   make this a one-time, repeatable migration rather than a destructive move. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./activity-archive-plan.js'):root.ActivityArchivePlan,
    typeof module==='object'&&module.exports?require('./collection-catalog-model.js'):root.CollectionCatalogModel);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CollectionArchiveMigration=api;
})(globalThis,function(P,C){
  'use strict';
  const SOURCE='kitchen_db',text=v=>typeof v==='string'?v.trim():'';
  const escId=v=>encodeURIComponent(String(v));
  const id=(prefix,...values)=>prefix+'_'+values.map(escId).join('_');
  const price=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?String(v):text(v);
  const isPeriod=name=>/\b\d{4}\s*[|｜.\-/年]\s*\d{1,2}/.test(text(name));
  const categoryId=(place,name)=>id('activity_'+place,name);
  const laneLabel=type=>({food:'FOOD',merch:'BONUS',shopping:'SHOPPING',content:'CONTENT'}[type]||'CATALOG');
  const firstPhoto=slots=>slots.find(slot=>slot.image)?.image||'';
  const count=value=>Math.max(0,Math.trunc(Number(value)||0));
  const keepKey=part=>id('activity_source',part.sourceId,part.sourceIndex);
  function campaign(part){
    const project=text(part.project.name),label=text(part.section?.tagText),section=text(part.section?.name);
    const prefix=project.split(/\s*[ｘ×xX]\s*/)[0];
    if(/サブウェイ|\bsubway\b/i.test(project))return 'サブウェイ × '+(section||label);
    const characters={'布丁狗':'ポムポムプリン','Hello Kitty':'ハローキティ','すみっコ':'すみっコ','はなまるおばけ':'はなまるおばけ'};
    if(characters[label]&&prefix!==project)return prefix+' × '+characters[label];
    if(!isPeriod(section)&&part.project.sections?.length>1&&label&&/^\d+$/.test(label))return [project,section].filter(Boolean).join(' · ');
    return project;
  }
  function eventKey(part){
    // A project without separately dated campaigns stays together (e.g. the
    // Chiikawa themed series with 7-Eleven, stationery, and restaurant groups).
    const name=text(part.project.name);
    return isPeriod(part.section?.name)||/サブウェイ|\bsubway\b/i.test(name)||(/^\d+$/.test(text(part.section?.tagText)))
      ?id('activity_event',keepKey(part),part.sectionIndex):id('activity_event',keepKey(part));
  }
  function addPage(state,place,name){
    const field=place==='stock'?'stockPages':'systemPages',idValue=categoryId(place,name);
    if(state[field].some(p=>p.id===idValue))return idValue;
    state[field].push({id:idValue,name,heading:name});
    return idValue;
  }
  function ensurePages(state,category){
    return {stock:addPage(state,'stock',category),system:addPage(state,'system',category)};
  }
  function importLanes(part){
    const result=[],source=part.slots,section=part.section;let offset=0;
    function append(name,length,type){
      const sourceSlots=source.slice(offset,offset+length);
      const typeValue=C.typeOf(type,sourceSlots[0]?.type);
      const groupId=id('activity_lane',keepKey(part),part.sectionIndex,result.length);
      const slots=sourceSlots.map((slot,index)=>{
        const old=slot.item,slotId=id('activity_slot',groupId,offset+index),itemType=C.typeOf(slot.type,typeValue);
        const checks=slot.checkins.map((record,n)=>({id:id('activity_check',slotId,n),date:text(record?.date),note:text(record?.note),image:text(record?.img||record?.image)}));
        const copies=slot.records.map(({record,destination},n)=>({
          id:id('activity_copy',slotId,n),date:text(record?.date),note:text(record?.note),image:text(record?.img||record?.image),
          status:text(record?.status)||'keeping',processStatus:text(record?.processStatus)||'pending',
          price:price(record?.cost??record?.price),soldPrice:price(record?.soldPrice),
          inventoryId:destination==='stock'||destination==='collection'?id('activity_item',slotId,n):null,
          destination
        }));
        return {id:slotId,type:itemType,name:text(old.name),image:text(old.img||old.image),note:text(old.note),legacyMark:old.collected===true&&!C.physical(itemType)&&checks.length===0,last:{date:text(old.collectedDate),note:text(old.checkinNote),image:text(old.checkinImg)},checkins:checks,copies};
      });
      result.push({id:groupId,name:text(name)||laneLabel(typeValue),type:typeValue,slots});
      offset+=length;
    }
    for(const sub of section?.subsections||[])append(sub.name,Math.min(count(sub.count),source.length-offset),sub.legacyType||sub.itemType);
    if(offset<source.length||!result.length){
      const name=section?.name;
      append(isPeriod(name)?'':name,source.length-offset,section?.itemType);
    }
    return result;
  }
  function importCopies(state,groups,part,title,pages,existingGroup=null){
    for(const lane of groups){
      const collectionId=existingGroup?.id||id('activity_collection',lane.id);
      const stockId=id('activity_stock',lane.id);
      const groupName=[title,lane.name].filter(Boolean).join(' · ');
      const cover=firstPhoto(lane.slots)||text(part.project.icon);
      let stockGroup=null,collectionGroup=existingGroup;
      lane.slots.forEach((slot,slotIndex)=>slot.copies.forEach(record=>{
        if(!record.inventoryId)return;
        if(!stockGroup){
          stockGroup={id:stockId,name:groupName,pageId:pages.stock,manual:false,image:cover};
          state.stockGroups.push(stockGroup);
        }
        const sorted=record.destination==='collection';
        if(sorted&&!collectionGroup){
          collectionGroup={id:collectionId,name:groupName,primaryId:null,pageId:pages.system,image:cover,catalogGroups:[]};
          state.groups.push(collectionGroup);
        }
        state.items.push({
          id:record.inventoryId,name:slot.name||lane.name+' · '+(slotIndex+1),category:lane.name,
          kind:'durable',remaining:'new',inUse:sorted,image:slot.image||record.image,price:record.price,
          note:[slot.note,record.note].filter(Boolean).join('\n'),groupId:sorted?collectionGroup.id:null,
          stockGroupId:stockGroup.id,systemPageId:pages.system
        });
      }));
    }
  }
  function latestDate(groups){
    const dates=groups.flatMap(group=>group.slots.flatMap(slot=>[slot.last.date,...slot.checkins.map(r=>r.date),...slot.copies.map(r=>r.date)]));
    return dates.filter(C.validDate).sort().at(-1)||'';
  }
  function project(projects,module,I,E){
    if(!I.COLLECTION||I.ARCHIVE!==module)throw new Error('invalid-collection-module');
    const plan=P.plan(projects),inventory=I.empty(),eventLog=E.empty(),events=new Map(),etcGroups=new Map(),eventCategories=new Map();
    inventory.stockPages=[];inventory.systemPages=[];
    for(const part of plan.parts){
      if(part.module!==module)continue;
      // One known obsolete empty duplicate is retained in Legacy, not shown as
      // an attended occasion. No actual image slot or history is skipped.
      if(module==='fandom'&&part.empty&&/^スシロー\s*[ｘ×xX]\s*プリン$/.test(text(part.project.name)))continue;
      const pages=ensurePages(inventory,part.category||'Collection');
      const groups=importLanes(part);
      let collectionGroup=null;
      if(module==='fandom'){
        const key=eventKey(part),category=part.category||'LOG';
        if(!eventCategories.has(category))eventCategories.set(category,{id:categoryId('event',category),name:category,heading:category});
        let event=events.get(key);
        if(!event){
          event={id:key,name:campaign(part)||text(part.project.name)||'Event',date:'',period:isPeriod(part.section?.name)?text(part.section.name):'',
            categoryId:eventCategories.get(category).id,poster:text(part.project.icon),location:'',ticket:'',note:text(part.project.note),memory:[],happy:[],interesting:[],purchases:[],missed:[],catalogGroups:[]};
          events.set(key,event);
        }
        event.catalogGroups.push(...groups);event.date=latestDate(event.catalogGroups);
        importCopies(inventory,groups,part,event.name,pages);
      }else{
        // A completed tasting is an experience, not an owned object.
        const key=keepKey(part),name=text(part.project.name)||'Collection';
        collectionGroup=etcGroups.get(key);
        if(!collectionGroup){
          collectionGroup={id:id('activity_experience',key),name,pageId:pages.system,primaryId:null,image:text(part.project.icon),catalogGroups:[]};
          etcGroups.set(key,collectionGroup);inventory.groups.push(collectionGroup);
        }
        collectionGroup.catalogGroups.push(...groups);
        importCopies(inventory,groups,part,name,pages,collectionGroup);
      }
    }
    if(!inventory.stockPages.length)inventory.stockPages=I.empty().stockPages;
    if(!inventory.systemPages.length)inventory.systemPages=I.empty().systemPages;
    if(eventCategories.size)eventLog.categories=[...eventCategories.values()];
    eventLog.events=[...events.values()];inventory.activityImported=true;eventLog.activityImported=true;
    return {inventory:I.normalize(inventory),eventLog:E.normalize(eventLog),totals:plan.byModule[module]};
  }
  const mergeById=(existing,imported)=>[...existing,...imported.filter(item=>!existing.some(old=>old.id===item.id))];
  function mergeInventory(I,existing,imported){
    if(!existing)return imported;
    if(existing.activityImported)return existing;
    const merged={...existing,activityImported:true};
    for(const field of ['stockPages','systemPages','stockGroups','items','groups','history'])merged[field]=mergeById(existing[field],imported[field]);
    return I.normalize(merged);
  }
  function mergeEvents(E,existing,imported){
    if(!existing)return imported;
    if(existing.activityImported)return existing;
    return E.normalize({...existing,activityImported:true,categories:mergeById(existing.categories,imported.categories),events:mergeById(existing.events,imported.events)});
  }
  function ensure(storage,I,E){
    if(!I.COLLECTION)return {changed:false};
    const inventory=storage.getItem(I.KEY)===null?null:I.read(storage),events=storage.getItem(E.KEY)===null?null:E.read(storage);
    if(inventory?.activityImported&&events?.activityImported)return {changed:false};
    const raw=storage.getItem(SOURCE);if(raw===null)return {changed:false};
    const result=project(JSON.parse(raw),I.ARCHIVE,I,E);
    const newInventory=mergeInventory(I,inventory,result.inventory),newEvents=mergeEvents(E,events,result.eventLog);
    const changes=[];
    if(!inventory?.activityImported)changes.push([I.KEY,newInventory]);
    if(!events?.activityImported)changes.push([E.KEY,newEvents]);
    C.writeAtomically(storage,changes);
    return {changed:changes.length>0,totals:result.totals};
  }
  return Object.freeze({SOURCE,project,ensure});
});
