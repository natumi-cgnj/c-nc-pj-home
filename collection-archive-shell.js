'use strict';
const collectionViews={events:'viewEvents',stock:'viewInventory',system:'viewSystem'};
const collectionScroll={events:0,stock:0,system:0};
const collectionTabFromView=id=>Object.keys(collectionViews).find(key=>collectionViews[key]===id);
const collectionTabFrom=value=>value==='event'?'events':value==='inventory'?'stock':value==='collection'?'system':Object.hasOwn(collectionViews,value)?value:'system';
let activeCollectionTab='system';
function toast(msg,duration=2000){const el=document.getElementById('toast');el.textContent=msg;el.style.display='block';clearTimeout(el._t);el._t=setTimeout(()=>el.style.display='none',duration);}
function showView(id,options={}){
  const key=collectionTabFromView(id);if(!key)return;
  const previous=activeCollectionTab;
  if(previous!==key)collectionScroll[previous]=Math.max(0,window.scrollY||0);
  activeCollectionTab=key;
  document.querySelectorAll('.view').forEach(view=>view.classList.toggle('active',view.id===id));
  document.querySelectorAll('.tab-bar button').forEach(button=>{
    const selected=button.id==='tab-'+key;
    button.classList.toggle('active',selected);
    button.setAttribute('aria-current',selected?'page':'false');
  });
  if(key==='events')window.StationeryEventsPage?.refresh();
  else window.TechoInventoryPage?.refresh();
  try{
    const url=new URL(window.location.href);
    url.searchParams.set('tab',key==='system'?'collection':key);
    window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
  }catch{}
  if(!options.preserveScroll||previous!==key)window.scrollTo(0,collectionScroll[key]);
}
function switchTechoTab(key){showView(collectionViews[collectionTabFrom(key)],{preserveScroll:true});}
(function initializeCollectionArchive(){
  const params=new URLSearchParams(window.location.search);
  switchTechoTab(params.has('inventoryItem')?'stock':collectionTabFrom(params.get('tab')));
  window.TechoInventoryPage?.mount();
  if(window.CollectionArchiveMigration&&window.CollectionCatalogPage){
    window.CollectionCatalogPage.mount();
    const migrate=()=>{
      try{
        window.CollectionArchiveMigration.ensure(window.localStorage,window.TechoInventoryModel,window.StationeryEventsModel);
        window.CollectionCatalogPage.setReady(true);
        window.StationeryEventsPage?.refresh();window.TechoInventoryPage?.refresh();
      }catch(error){
        console.warn('Activity migration failed:',error);
        toast(window.AppLanguage?.uiLanguage==='en'?'Migration not saved. The Legacy archive is intact.':'旧图鉴迁移未保存，Legacy 数据仍保留。',3500);
      }
    };
    if(typeof window.CloudSync?.whenReady==='function')Promise.resolve().then(()=>window.CloudSync.whenReady()).then(migrate,()=>{
      toast(window.AppLanguage?.uiLanguage==='en'?'Cloud sync unavailable. Legacy archive is intact.':'云同步暂不可用，Legacy 数据仍保留。',3500);
    });
    else migrate();
  }
})();
