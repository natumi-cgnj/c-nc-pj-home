/* Image-only collection slots. A catalog design is not a physical copy. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CollectionCatalogModel=api;
})(globalThis,function(){
  'use strict';
  const TYPES=Object.freeze(['food','merch','shopping','content']);
  const text=value=>typeof value==='string'?value.trim():'';
  const price=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?String(value):text(value);
  const physical=type=>type==='merch'||type==='shopping';
  function imageURL(value){
    return typeof value==='string'&&(
      /^https:\/\//i.test(value)||
      /^cloud:\/\/[^<>"'\x00-\x1f]{1,1024}$/i.test(value)||
      (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)&&value.length<=2000000)
    )?value:'';
  }
  const typeOf=(value,fallback='food')=>TYPES.includes(value)?value:TYPES.includes(fallback)?fallback:'food';
  function requireObject(value){
    if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('invalid-catalog');
  }
  function array(value){if(value===undefined||value===null)return [];if(!Array.isArray(value))throw new Error('invalid-catalog');return value;}
  function records(value,owned){
    const result=array(value).map(input=>{
      requireObject(input);const id=text(input.id);if(!id)throw new Error('invalid-catalog-record');
      const row={id,date:text(input.date),note:text(input.note),image:text(input.image)};
      if(owned)Object.assign(row,{status:text(input.status)||'keeping',processStatus:text(input.processStatus)||'pending',price:price(input.price),soldPrice:price(input.soldPrice),inventoryId:text(input.inventoryId)||null});
      return row;
    });
    if(new Set(result.map(row=>row.id)).size!==result.length)throw new Error('duplicate-catalog-record');
    return result;
  }
  function normalizeSlot(input,fallback){
    requireObject(input);const id=text(input.id),type=typeOf(input.type,fallback);
    if(!id)throw new Error('invalid-catalog-slot');
    return {id,type,name:text(input.name),image:text(input.image),note:text(input.note),legacyMark:input.legacyMark===true,
      last:{date:text(input.last?.date),note:text(input.last?.note),image:text(input.last?.image)},
      checkins:records(input.checkins,false),copies:records(input.copies,true)};
  }
  function normalizeGroup(input){
    requireObject(input);const id=text(input.id),type=typeOf(input.type);
    if(!id)throw new Error('invalid-catalog-group');
    const slots=array(input.slots).map(item=>normalizeSlot(item,type));
    if(new Set(slots.map(item=>item.id)).size!==slots.length)throw new Error('duplicate-catalog-slot');
    return {id,name:text(input.name),type,slots};
  }
  function normalizeGroups(value){
    const groups=array(value).map(normalizeGroup);
    if(new Set(groups.map(g=>g.id)).size!==groups.length)throw new Error('duplicate-catalog-group');
    return groups;
  }
  const groupById=(groups,id)=>groups.find(group=>group.id===id);
  const slotById=(group,id)=>group?.slots.find(slot=>slot.id===id);
  const links=groups=>array(groups).flatMap(group=>group.slots.flatMap(slot=>slot.copies.filter(copy=>copy.inventoryId)));
  const allCopies=groups=>array(groups).flatMap(group=>group.slots.flatMap(slot=>slot.copies));
  function copyView(record,inventory,model){
    let status=record.status,processStatus=record.processStatus;
    if(status==='keeping'&&record.inventoryId&&inventory&&model){
      const item=model.itemById(inventory,record.inventoryId);
      if(item)processStatus=model.placement(item)==='system'?'processed':'pending';
      else status='removed';
    }
    return {...record,status,processStatus};
  }
  // Same historical semantics as the old image grid: an acquisition lights the
  // picture, while the gold check for merchandise requires every copy to be sorted.
  function slotState(slot,inventory,model){
    if(!physical(slot.type)){
      const count=slot.checkins.length+(slot.legacyMark?1:0);
      return {count,recorded:count>0,completed:count>0,dot:''};
    }
    const copies=slot.copies.map(record=>copyView(record,inventory,model));
    const kept=copies.some(record=>record.status==='keeping'),gone=copies.some(record=>record.status!=='keeping');
    return {count:copies.length,recorded:copies.length>0,completed:copies.length>0&&copies.every(record=>record.processStatus==='processed'),dot:kept&&gone?'mixed':kept?'keeping':gone?'gone':''};
  }
  function validDate(value){
    const date=text(value),parsed=new Date(date+'T00:00:00Z');
    return /^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===date;
  }
  function writeAtomically(storage,changes){
    const previous=changes.map(([key])=>[key,storage.getItem(key)]),written=[];
    try{
      for(const [key,value] of changes){storage.setItem(key,JSON.stringify(value));written.push(key);}
    }catch(error){
      for(const key of written.reverse()){
        const old=previous.find(row=>row[0]===key)[1];
        try{if(old===null)storage.removeItem(key);else storage.setItem(key,old);}catch{throw new Error('rollback-failed');}
      }
      throw error;
    }
  }
  // Update the one physical record attached to this acquisition. Sorting is a
  // change of placement, not the creation of another copy.
  function applyCopy(inventory,model,context,group,slot,record,previous=null){
    const itemId=previous?.inventoryId||record.inventoryId||null;
    const item=itemId?model.itemById(inventory,itemId):null;
    const target={...record,inventoryId:itemId};
    if(target.status!=='keeping'){
      if(item)inventory.items=inventory.items.filter(value=>value.id!==item.id);
      return target;
    }
    target.inventoryId=itemId||model.makeId('catalog_item');
    const currentPlacement=item?model.placement(item):null;
    const sorted=target.processStatus==='processed',desired=sorted?'system':'stock';
    if(item&&currentPlacement===desired){
      if(previous?.price!==target.price)item.price=target.price;
      return target;
    }
    function page(place){
      const list=place==='stock'?inventory.stockPages:inventory.systemPages;
      const name=text(context.category);
      const found=list.find(p=>p.name===name||p.heading===name);
      if(found)return found.id;
      if(!name)return list[0].id;
      const id=model.makeId(place+'_page');
      list.push({id,name,heading:name});return id;
    }
    const stockPage=page('stock'),systemPage=context.ownerType==='collection'?context.owner.pageId:page('system');
    const groupName=[context.owner.name,group.name].filter(Boolean).join(' · '),cover=slot.image||record.image;
    const stockId='activity_stock_'+encodeURIComponent(group.id);
    let stock=inventory.stockGroups.find(value=>value.id===item?.stockGroupId)||inventory.stockGroups.find(value=>value.id===stockId);
    if(!stock){
      stock={id:stockId,name:groupName,pageId:stockPage,manual:false,image:cover};
      inventory.stockGroups.push(stock);
    }
    let collection=null;
    if(sorted){
      const collectionId='activity_collection_'+encodeURIComponent(group.id);
      collection=context.ownerType==='collection'?context.owner:inventory.groups.find(value=>value.id===collectionId);
      if(!collection){
        collection={id:collectionId,name:groupName,pageId:systemPage,primaryId:null,image:cover,catalogGroups:[]};
        inventory.groups.push(collection);
      }
    }
    if(item){
      item.inUse=sorted;item.groupId=collection?.id||null;item.systemPageId=collection?.pageId||systemPage;
      item.stockGroupId=stock.id;if(previous?.price!==target.price)item.price=target.price;
    }else{
      const index=group.slots.findIndex(value=>value.id===slot.id);
      inventory.items.push({
        id:target.inventoryId,name:slot.name||group.name+' · '+Math.max(1,index+1),category:group.name,
        kind:'durable',remaining:'new',inUse:sorted,image:slot.image||record.image,price:record.price,
        note:[slot.note,record.note].filter(Boolean).join('\n'),groupId:collection?.id||null,stockGroupId:stock.id,systemPageId:collection?.pageId||systemPage
      });
    }
    return target;
  }
  return Object.freeze({TYPES,physical,imageURL,typeOf,normalizeSlot,normalizeGroup,normalizeGroups,groupById,slotById,links,allCopies,copyView,slotState,validDate,writeAtomically,applyCopy});
});
