/* One shared presentation skin for personal modules, independent of world archives and records. */
(function (root, factory) {
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WorldSkin=api;
})(typeof window!=='undefined'?window:globalThis,function(global){
  'use strict';
  const KEY='omniverse_world_skin_v1';
  const WALLET_KEY='wallet_accounts_v1', DIET_KEY='diet_world_state_v1';
  const DEFAULTS=Object.freeze([
    {id:'meta',title:'META世界'},{id:'sacramento',title:'萨克门托'},
    {id:'palace',title:'古代后宫'},{id:'fox',title:'狐狸AU'},
    {id:'heist',title:'Leverage AU'}
  ].map(Object.freeze));
  const valid=id=>DEFAULTS.some(world=>world.id===id);
  const cleanTitle=value=>typeof value==='string'?value.trim().slice(0,30):'';
  const storageOf=storage=>storage||global.localStorage;
  function safeRead(key,storage){
    try{const raw=storageOf(storage)?.getItem(key);return raw==null?null:JSON.parse(raw);}catch(_){return null;}
  }
  function readStrict(storage){
    const raw=storageOf(storage).getItem(KEY);
    if(raw===null)return null;
    const value=JSON.parse(raw);
    if(!value||value.version!==1||!valid(value.activeWorldId))throw new Error('invalid-world-skin');
    if(value.titles!==undefined&&(!value.titles||typeof value.titles!=='object'||Array.isArray(value.titles)))throw new Error('invalid-world-skin');
    const titles={};
    for(const world of DEFAULTS){
      const title=cleanTitle(value.titles?.[world.id]);
      if(title)titles[world.id]=title;
    }
    return {...value,version:1,activeWorldId:value.activeWorldId,titles};
  }
  function readSkin(storage){
    try{return readStrict(storage);}catch(_){return null;}
  }
  function legacyActive(storage){
    const wallet=safeRead(WALLET_KEY,storage), diet=safeRead(DIET_KEY,storage);
    // Use the old Fund selection as the consistent initial choice; Diet is
    // the fallback when there is no valid Fund selection. Never write on read.
    const id=wallet?.stage?.activeWorldId;
    return valid(id)?id:valid(diet?.activeWorldId)?diet.activeWorldId:'meta';
  }
  function activeId(storage){
    return readSkin(storage)?.activeWorldId||legacyActive(storage);
  }
  function legacyTitles(storage){
    const wallet=safeRead(WALLET_KEY,storage);
    return Array.isArray(wallet?.stage?.worlds)?wallet.stage.worlds:[];
  }
  function title(id,fallback,storage){
    const defaultWorld=DEFAULTS.find(world=>world.id===id);
    if(!defaultWorld)return cleanTitle(fallback)||String(id||'');
    const override=readSkin(storage)?.titles?.[id];
    const original=cleanTitle(fallback)||cleanTitle(legacyTitles(storage).find(world=>world?.id===id)?.title);
    return override||original||defaultWorld.title;
  }
  function list(storage){
    const overrides=readSkin(storage)?.titles||{}, legacy=legacyTitles(storage);
    return DEFAULTS.map(world=>({id:world.id,title:overrides[world.id]||cleanTitle(legacy.find(item=>item?.id===world.id)?.title)||world.title}));
  }
  function applyDocument(){
    if(global.document?.body)global.document.body.dataset.worldSkin=activeId();
  }
  function notify(id){
    applyDocument();
    if(typeof global.dispatchEvent==='function'&&typeof global.CustomEvent==='function'){
      global.dispatchEvent(new global.CustomEvent('omniverse:skinchange',{detail:{id}}));
    }
  }
  function select(id,storage){
    if(!valid(id))throw new Error('invalid-world-skin');
    const store=storageOf(storage), previous=readStrict(store);
    // Persist an explicit choice even if it equals a legacy fallback.
    if(!previous||previous.activeWorldId!==id){
      store.setItem(KEY,JSON.stringify({...previous,version:1,activeWorldId:id,titles:previous?.titles||{}}));
      notify(id);
    }
    return id;
  }
  function rename(id,name,storage){
    const value=cleanTitle(name);
    if(!valid(id)||!value)throw new Error('invalid-world-skin-title');
    const store=storageOf(storage), previous=readStrict(store);
    const active=previous?.activeWorldId||legacyActive(store);
    if(!previous||previous.titles[id]!==value){
      store.setItem(KEY,JSON.stringify({...previous,version:1,activeWorldId:active,titles:{...previous?.titles,[id]:value}}));
      notify(active);
    }
    return value;
  }
  const isRelevantKey=key=>!key||[KEY,WALLET_KEY,DIET_KEY].includes(key);
  return Object.freeze({storageKey:KEY,legacyWalletKey:WALLET_KEY,legacyDietKey:DIET_KEY,valid,activeId,list,title,select,rename,applyDocument,isRelevantKey});
});
