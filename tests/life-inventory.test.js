const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');
function loadModel(mode){
  const root={PhysicalArchiveModule:mode};
  new Function('globalThis','module','require',read('techo-inventory-model.js'))(root,undefined,undefined);
  return root.TechoInventoryModel;
}
const M=loadModel('life'),T=loadModel('techo');
function storage(seed={}){
  return {data:new Map(Object.entries(seed)),writes:0,getItem(k){return this.data.get(k)??null;},setItem(k,v){this.data.set(k,String(v));this.writes++;}};
}
const page=(db)=>M.firstPage(db,'stock');
test('Life loads three independent, empty areas without saving defaults or importing the old organizer',()=>{
  const local=storage({organize_db:'{"legacy":true}',techo_inventory_v1:'{"unchanged":true}'});
  assert.equal(M.KEY,'life_inventory_v1');
  assert.deepEqual(M.LIFE_AREAS,['home','closet','daily']);
  for(const area of M.LIFE_AREAS){
    const db=M.read(local,area);
    assert.equal(db.stockPages[0].name,area.toUpperCase());
    assert.equal(db.items.length,0);assert.equal(db.stockGroups.length,0);
  }
  assert.equal(local.writes,0);
  assert.equal(local.getItem(M.KEY),null);
  assert.equal(local.getItem('organize_db'),'{"legacy":true}');
});
test('saving one area preserves the latest other areas and refuses stale same-area edits',()=>{
  const local=storage(),home=M.read(local,'home'),daily=M.read(local,'daily'),closet=M.read(local,'closet');
  M.writeLifeArea(local,'home',M.createItem(home,{name:'Kettle',category:'Appliances',kind:'durable'},'kettle'),home);
  M.writeLifeArea(local,'daily',M.createItem(daily,{name:'Soap',category:'Bath',kind:'consumable'},'soap'),daily);
  M.writeLifeArea(local,'closet',M.createItem(closet,{name:'Coat',category:'Outerwear',kind:'durable'},'coat'),closet);
  assert.equal(M.read(local,'home').items[0].name,'Kettle');
  assert.equal(M.read(local,'daily').items[0].name,'Soap');
  assert.equal(M.read(local,'closet').items[0].name,'Coat');
  assert.throws(()=>M.writeLifeArea(local,'home',home,home),/stale/);
  assert.equal(M.read(local,'home').items.length,1);
  const raw=JSON.parse(local.getItem(M.KEY));
  assert.deepEqual(Object.keys(raw.areas),['home','closet','daily']);
  delete raw.areas.daily;local.setItem(M.KEY,JSON.stringify(raw));
  const bad=local.getItem(M.KEY);
  assert.throws(()=>M.writeLifeArea(local,'home',home));
  assert.equal(local.getItem(M.KEY),bad);
});
test('each area has its own custom pages, headings, columns and ordering',()=>{
  const local=storage();
  const original=M.read(local,'home');
  let home=M.addPage(original,'stock','Kitchen','kitchen');
  home=M.addPage(home,'stock','Bedroom','bedroom');
  home=M.setPageHeading(home,'stock','kitchen','Kitchen essentials');
  home=M.saveStockGroup(home,{name:'Kettles',pageId:'kitchen',layout:'grid',image:'https://example.test/cover.png'},null,'kettles');
  home=M.createItem(home,{name:'Kettle',stockGroupId:'kettles',kind:'durable'},'kettle');
  home=M.reorderPages(home,'stock',['kitchen','bedroom',page(original)],home.stockPages.map(p=>p.id));
  home=M.renamePage(home,'stock','kitchen','Kitchen area');
  assert.equal(home.stockPages[0].heading,'Kitchen essentials');
  M.writeLifeArea(local,'home',home,original);
  let closet=M.read(local,'closet');closet=M.addPage(closet,'stock','Kitchen area','other');
  M.writeLifeArea(local,'closet',closet);
  const next=M.removePage(M.read(local,'home'),'stock','kitchen');
  M.writeLifeArea(local,'home',next,home);
  assert.equal(M.stockGroupById(next,'kettles').pageId,'bedroom');
  assert.equal(M.itemById(next,'kettle').stockGroupId,'kettles');
  assert.equal(M.stockGroupById(next,'kettles').layout,'grid');
  assert.equal(M.read(local,'closet').stockPages[1].name,'Kitchen area');
  assert.equal(M.read(local,'daily').stockPages.length,1);
});
test('spent consumables remain a grey editable stock record; retained and durable items follow the same explicit deletion rule',()=>{
  let db=M.empty('daily');
  db=M.createItem(db,{name:'Soap',category:'Bath',kind:'consumable'},'soap');
  db=M.createItem(db,{name:'Keepsake',category:'Bath',kind:'retained'},'keepsake');
  db=M.createItem(db,{name:'Tray',category:'Bath',kind:'durable'},'tray');
  for(let i=0;i<4;i++)db=M.cycleRemaining(db,'soap');
  db=M.setRemaining(db,'keepsake','finished');
  assert.equal(M.light(M.itemById(db,'soap')),'consumed');
  assert.equal(M.light(M.itemById(db,'keepsake')),'finished');
  assert.equal(M.hasProgress(M.itemById(db,'tray')),false);
  assert.equal(M.placement(M.itemById(db,'soap')),'stock');
  assert.equal(M.stockItems(db).length,3);
  assert.equal(M.stockGroupItems(db,M.itemById(db,'soap').stockGroupId).length,3);
  assert.equal(db.history.length,0);
  db=M.removeItem(db,'soap');assert.equal(M.stockItems(db).length,2);
  assert.equal(M.itemById(db,'keepsake').name,'Keepsake');
  assert.equal(db.history.length,0);
  const other=T.createItem(T.empty(),{name:'Tape',kind:'consumable',remaining:'finished'},'tape');
  assert.equal(T.stockItems(other).length,0);
  assert.equal(T.placement(T.itemById(other,'tape')),'system');
});
function uiFixture(local=storage(),session=storage(),area='home'){
  const nodes=new Map(),handlers=new Map(),listeners=new Map();
  function node(id){
    if(['viewSystem','ivSystemContent','viewEvents'].includes(id))return null;
    if(nodes.has(id))return nodes.get(id);
    const classes=new Set();
    const el={id,value:'',innerHTML:'',textContent:'',dataset:{},hidden:false,open:false,disabled:false,
      style:{setProperty(){}},classList:{toggle(k,on){on?classes.add(k):classes.delete(k);},contains:k=>classes.has(k)},
      querySelectorAll(){return[];},querySelector(){return null;},removeAttribute(k){delete this[k];},addEventListener(type,fn){handlers.set(id+':'+type,fn);},
      focus(){},showModal(){this.open=true;},close(){this.open=false;handlers.get(id+':close')?.();}};
    nodes.set(id,el);return el;
  }
  const win={TechoInventoryModel:M,localStorage:local,sessionStorage:session,LifeInventoryArea:area,
    AppLanguage:{uiLanguage:'zh'},location:{search:''},TechoTags:{render(id,choices,value){node(id).value=String(value??'');node(id+'Tags').choices=choices;}},
    scrollTo(){},addEventListener(type,fn){listeners.set(type,fn);},toast(){},confirm(){return true;}};
  const doc={getElementById:node};
  new Function('window','document','URLSearchParams','console',read('techo-inventory.js'))(win,doc,class{get(){return null;}},{warn(){},info(){}});
  const ui=win.TechoInventoryPage;ui.mount();
  return {ui,local,session,node,html:()=>node('ivStockList').innerHTML,click:(action,extra={},surface='viewInventory')=>handlers.get(surface+':click')({target:{closest:()=>({dataset:{action,...extra}})},preventDefault(){}}),
    submit:id=>handlers.get(id+':submit')({preventDefault(){}}),storageEvent:()=>listeners.get('storage')?.({key:M.KEY})};
}
test('the shared inventory UI works with only STOCK: no SYSTEM view, use badges or history',()=>{
  const v=uiFixture(undefined,undefined,'daily');
  assert.equal(v.local.writes,0);assert.match(v.node('ivStockCustomTabs').innerHTML,/>DAILY<\/button>/);
  v.click('add-group',{place:'stock'});v.node('ivGroupName').value='Bath';v.node('ivGroupLayout').value='grid';v.submit('ivGroupForm');
  const group=M.read(v.local,'daily').stockGroups[0];
  assert.equal(group.name,'Bath');assert.equal(group.layout,'grid');
  v.click('add-item',{stockGroup:group.id});
  assert.equal(v.node('ivItemKind').value,'consumable');
  assert.equal(v.node('ivItemUseField').hidden,true);assert.equal(v.node('ivItemSystemPageField').hidden,true);assert.equal(v.node('ivItemStockPlacement').hidden,false);
  v.node('ivItemName').value='Soap';v.node('ivItemCategory').value='Bath';v.submit('ivItemForm');
  const id=M.read(v.local,'daily').items[0].id;
  for(let i=0;i<4;i++)v.click('cycle-progress',{id});
  assert.match(v.html(),/Soap/);assert.match(v.html(),/iv-progress-dot s4 iv-consumed/);
  assert.doesNotMatch(v.html(),/data-action="toggle-use"|HISTORY/);
  assert.equal(M.read(v.local,'daily').history.length,0);
  v.click('edit-item',{id});v.click('delete-item',{},'ivDialogRoot');
  assert.equal(M.read(v.local,'daily').items.length,0);
  assert.equal(v.ui.setLifeArea('closet'),true);
  assert.match(v.node('ivStockCustomTabs').innerHTML,/>CLOSET<\/button>/);
  v.click('add-item');
  assert.equal(v.node('ivItemKind').value,'durable');assert.equal(v.node('ivItemRemainingField').hidden,true);
  v.node('ivItemName').value='Coat';v.submit('ivItemForm');
  assert.match(v.html(),/Coat/);assert.doesNotMatch(v.html(),/data-action="cycle-progress"|data-action="toggle-use"/);
  assert.equal(M.read(v.local,'daily').items.length,0);
  assert.equal(M.read(v.local,'closet').items[0].name,'Coat');
});
test('switching and reopening Life areas remembers each selected category without merging their items',()=>{
  const v=uiFixture();
  v.click('new-page',{place:'stock'});v.node('ivPageName').value='Kitchen';v.submit('ivPageForm');
  assert.match(v.node('ivStockCustomTabs').innerHTML,/se-custom-tab active[^>]*>Kitchen/);
  v.ui.setLifeArea('daily');
  v.click('new-page',{place:'stock'});v.node('ivPageName').value='Bathroom';v.submit('ivPageForm');
  assert.match(v.node('ivStockCustomTabs').innerHTML,/se-custom-tab active[^>]*>Bathroom/);
  v.ui.setLifeArea('home');
  assert.match(v.node('ivStockCustomTabs').innerHTML,/se-custom-tab active[^>]*>Kitchen/);
  assert.doesNotMatch(v.node('ivStockCustomTabs').innerHTML,/Bathroom/);
  const reopened=uiFixture(v.local,v.session,'daily');
  assert.match(reopened.node('ivStockCustomTabs').innerHTML,/se-custom-tab active[^>]*>Bathroom/);
});
test('Life shell keeps the active bottom page in the URL and its resume state',()=>{
  const session=storage(),selected=[],events=[],buttons=M.LIFE_AREAS.map(area=>({dataset:{lifeArea:area},classList:{toggle(k,v){this.active=v;}},setAttribute(k,v){this[k]=v;}}));
  const win={location:{href:'https://local.test/life.html?tab=closet',search:'?tab=closet'},sessionStorage:session,history:{state:{},replaceState(s,t,url){events.push(url);}},TechoInventoryPage:{setLifeArea(a){selected.push(a);return true;},mount(){events.push('mounted');}},scrollY:0,scrollTo(){}};
  const doc={querySelectorAll:()=>buttons,getElementById(){return null;}};
  const change=new Function('window','document','URL','URLSearchParams',read('life-archive-shell.js')+'\nreturn switchLifeTab;')(win,doc,URL,URLSearchParams);
  assert.deepEqual(selected,['closet']);assert.equal(buttons[1]['aria-current'],'page');assert.equal(session.getItem('life_active_area_v1'),'closet');
  assert.equal(change('daily'),true);assert.equal(buttons[2]['aria-current'],'page');assert.equal(events.at(-1),'/life.html?tab=daily');
  assert.equal(change('system'),false);assert.equal(selected.at(-1),'daily');
});
test('Life is one Dailies entry and its independent state is synced and backed up',()=>{
  const home=read('index.html'),pageHTML=read('life.html'),sync=read('cloud-sync.js'),backup=read('backup.html');
  assert.ok(home.includes('href="life.html" data-entry-id="home-slot"'));
  assert.ok(!home.includes('data-entry-id="personal-slot"'));
  assert.deepEqual([...pageHTML.matchAll(/data-life-area="([^"]+)"/g)].map(x=>x[1]),M.LIFE_AREAS);
  assert.ok(pageHTML.includes('techo-inventory.js'));assert.ok(pageHTML.includes('techo-inventory.css'));
  assert.ok(!pageHTML.includes('id="viewSystem"'));assert.ok(!pageHTML.includes('id="viewEvents"'));assert.ok(!pageHTML.includes('organize.html'));
  assert.ok(sync.includes("'life.html': ['life_inventory_v1']"));
  assert.ok(sync.includes("'organize.html': ['organize_db']"));
  assert.ok(backup.includes("key:'life_inventory_v1'"));
  assert.ok(read('app-back.js').includes("'life.html': true"));
});
