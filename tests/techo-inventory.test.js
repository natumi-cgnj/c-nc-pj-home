const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const inv = require('../techo-inventory-model.js');

function fixture() {
  let state = inv.empty();
  state = inv.createItem(state,{name:'Rollbahn 换芯本',category:'本子',kind:'durable'},'notebook-a');
  state = inv.createItem(state,{name:'Rollbahn 消耗本',category:'本子',kind:'consumable'},'notebook-b');
  state = inv.createItem(state,{name:'mt 纸胶带',category:'纸胶带',kind:'consumable'},'tape');
  state = inv.createItem(state,{name:'狐狸挂件',category:'挂件',kind:'durable'},'charm');
  state = inv.createItem(state,{name:'替换内页',category:'内页',kind:'consumable',remaining:'half'},'refill');
  return state;
}

test('management type is independent of the item category, with five coarse remaining levels', () => {
  let state = fixture();
  assert.deepEqual(inv.KINDS,['consumable','counted','durable']);
  assert.deepEqual(inv.LEVELS,['new','light','half','low','finished']);
  assert.deepEqual(inv.filterItems(state,{category:'本子'}).map(item => item.id),['notebook-b','notebook-a']);
  assert.deepEqual(inv.filterItems(state,{category:'本子',kind:'durable'}).map(item => item.id),['notebook-a']);
  assert.deepEqual(inv.filterItems(state,{category:'本子',kind:'consumable'}).map(item => item.id),['notebook-b']);
  assert.equal(inv.levelBars(inv.itemById(state,'notebook-a')),null);
  for (const [index,level] of inv.LEVELS.entries()) {
    state = inv.setRemaining(state,'tape',level);
    assert.equal(inv.levelBars(inv.itemById(state,'tape')),4-index);
    assert.equal(inv.light(inv.itemById(state,'tape')),level === 'finished' ? 'consumed' : 'unlit');
  }
  assert.throws(()=>inv.setRemaining(state,'notebook-a','low'),/invalid-status/);
});

test('in-use and used-up highlights are distinct; finishing ends usage and can be undone', () => {
  let state = fixture();
  state = inv.setUsing(state,'notebook-a',true);
  state = inv.setUsing(state,'notebook-b',true);
  state = inv.setUsing(state,'tape',true);
  assert.equal(inv.light(inv.itemById(state,'notebook-a')),'using');
  assert.equal(inv.light(inv.itemById(state,'notebook-b')),'using');
  state = inv.setRemaining(state,'tape','low');
  assert.equal(inv.light(inv.itemById(state,'tape')),'using');
  state = inv.setRemaining(state,'tape','finished');
  assert.equal(inv.light(inv.itemById(state,'tape')),'consumed');
  assert.equal(inv.itemById(state,'tape').inUse,false);
  assert.throws(()=>inv.setUsing(state,'tape',true),/invalid-status/);
  assert.deepEqual(inv.stats(state),{total:5,consumables:3,retained:0,durables:2,undecided:0,unfinished:2,low:0,finished:1,using:2,groups:2});
  assert.deepEqual(inv.filterItems(state,{status:'using'}).map(item=>item.id),['notebook-b','notebook-a']);
  assert.deepEqual(inv.filterItems(state,{status:'finished'}).map(item=>item.id),['tape']);
  state = inv.setRemaining(state,'tape','half');
  assert.equal(inv.light(inv.itemById(state,'tape')),'unlit');
  state = inv.updateItem(state,'tape',{kind:'durable'});
  assert.equal(inv.levelBars(inv.itemById(state,'tape')),null);
  state = inv.updateItem(state,'tape',{kind:'consumable'});
  assert.equal(inv.itemById(state,'tape').remaining,'half','changing the management type preserves the prior coarse level');
});

test('an existing physical item can move to another set without duplication or losing data', () => {
  let state = fixture();
  state = inv.updateItem(state,'charm',{image:'https://example.test/fox.jpg',note:'最喜欢的',inUse:true});
  state = inv.saveGroup(state,{name:'日常体系',primaryId:'notebook-a',memberIds:['charm','refill']},null,'set-a');
  state = inv.saveGroup(state,{name:'消耗体系',primaryId:'notebook-b',memberIds:[]},null,'set-b');
  const before = inv.itemById(state,'charm');
  state = inv.saveGroup(state,{name:'消耗体系',primaryId:'notebook-b',memberIds:['charm']},'set-b');
  assert.deepEqual(inv.members(state,'set-a').map(item=>item.id).sort(),['notebook-a','refill']);
  assert.deepEqual(inv.members(state,'set-b').map(item=>item.id).sort(),['charm','notebook-b']);
  assert.deepEqual(inv.itemById(state,'charm'),{...before,groupId:'set-b'});
  assert.equal(state.items.length,5,'moving a part does not create another physical item record');
  assert.deepEqual(inv.filterItems(state,{query:'消耗体系'}).map(item=>item.id).sort(),['charm','notebook-b']);
  state = inv.updateItem(state,'charm',{groupId:null});
  assert.equal(inv.itemById(state,'charm').groupId,null);
  assert.deepEqual(inv.members(state,'set-b').map(item=>item.id),['notebook-b']);
});

test('group editing, moving a primary, discarding and dissolving never cascade-delete other records', () => {
  let state = fixture();
  state = inv.saveGroup(state,{name:'本子体系',primaryId:'notebook-a',memberIds:['refill','charm']},null,'set-a');
  state = inv.saveGroup(state,{name:'另一个组合',primaryId:'notebook-b',memberIds:['notebook-a']},null,'set-b');
  assert.equal(inv.groupById(state,'set-a').primaryId,null,'moving the anchor clears its old role');
  assert.equal(inv.groupById(state,'set-b').primaryId,'notebook-b');
  state = inv.removeItem(state,'notebook-b');
  assert.equal(inv.groupById(state,'set-b').primaryId,null);
  assert.equal(inv.members(state,'set-b').length,1);
  assert.equal(inv.members(state,'set-a').length,2);
  assert.ok(!inv.itemById(state,'notebook-b'));
  state = inv.removeGroup(state,'set-b');
  assert.equal(inv.itemById(state,'notebook-a').groupId,null);
  assert.equal(state.items.length,4);
  assert.equal(state.groups.length,1);
  state = inv.saveGroup(state,{name:'重新安排',primaryId:'charm',memberIds:[]},'set-a');
  assert.equal(inv.itemById(state,'refill').groupId,null);
  assert.equal(inv.itemById(state,'refill').remaining,'half');
  assert.equal(state.items.length,4);
  assert.throws(()=>inv.updateItem(state,'charm',{groupId:'missing'}),/missing-group/);
  assert.throws(()=>inv.saveGroup(state,{name:'invalid',primaryId:'missing'},'set-a'),/missing-item/);
});

test('inventory loads without writing empty or malformed data, and has its own synced backup key', () => {
  let writes = 0;
  const storage = {data:new Map(),getItem(key){return this.data.get(key) ?? null;},setItem(key,value){writes++;this.data.set(key,value);}};
  storage.data.set('techo_archive_db','{"items":[{"name":"Original"}]}');
  assert.deepEqual(inv.read(storage),inv.empty());
  assert.equal(writes,0);
  const state = inv.saveGroup(fixture(),{name:'组合',primaryId:'notebook-a',memberIds:['charm']},null,'set-a');
  storage.setItem(inv.KEY,JSON.stringify(state));
  assert.deepEqual(inv.read(storage),state);
  assert.equal(storage.getItem('techo_archive_db'),'{"items":[{"name":"Original"}]}');
  storage.setItem(inv.KEY,'malformed');
  const before = writes;
  assert.throws(()=>inv.read(storage));
  assert.equal(writes,before);
  const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
  assert.match(read('techo.html'),/id="viewInventory"/);
  assert.match(read('techo.html'),/class="active" id="tab-system"/);
  assert.match(read('cloud-sync.js'),/'techo_archive_db', 'techo_inventory_v1'/);
  assert.match(read('cloud-sync.js'),/'techo.html': \['techo_archive_db', 'techo_inventory_v1'/);
  assert.match(read('backup.html'),/key:'techo_inventory_v1'/);
});

test('legacy undecided items load as holdings with their identity, notes and status intact',()=>{
  const legacy=fixture();
  legacy.items.push({id:'pending',name:'待决定的小卡',category:'纸片',kind:'undecided',remaining:'half',note:'留待决定',inUse:true});
  const v=workView(legacy);
  let state=v.read();
  assert.equal(v.storage.writes,0);
  const before=inv.itemById(state,'pending');
  assert.equal(before.kind,'durable');
  assert.equal(before.heldSince,undefined);
  assert.equal(inv.levelBars(before),null);
  assert.equal(inv.isFinished(before),false);
  assert.equal(inv.isUsing(before),true);
  assert.equal(inv.stats(state).durables,3);
  assert.equal(inv.stats(state).consumables,3);
  assert.throws(()=>inv.setRemaining(state,'pending','low'),/invalid-status/);
  state=inv.updateItem(state,'pending',{kind:'consumable'});
  assert.equal(inv.itemById(state,'pending').remaining,'half');
  assert.equal(inv.stats(state).consumables,4);
  state=inv.updateItem(state,'pending',{kind:'durable'});
  assert.equal(inv.itemById(state,'pending').note,'留待决定');
  assert.equal(inv.itemById(state,'pending').kind,'durable');
});

test('STOCK uses custom collection pages and keeps management kinds in the item editor',async()=>{
  const vm=require('node:vm');
  const nodes=new Map(),handlers=new Map();
  function node(id){
    if(nodes.has(id))return nodes.get(id);
    const el={id,value:'',innerHTML:'',textContent:'',dataset:{},hidden:false,open:false,disabled:false,
      classList:{toggle(){},contains(){return false;}},querySelectorAll(){return [];},
      removeAttribute(key){delete this[key];},addEventListener(type,fn){handlers.set(id+':'+type,fn);},
      focus(){},showModal(){this.open=true;},close(){this.open=false;handlers.get(id+':close')?.();}};
    nodes.set(id,el);return el;
  }
  const store={data:new Map([[inv.KEY,JSON.stringify(fixture())]]),
    getItem(key){return this.data.get(key)??null;},setItem(key,value){this.data.set(key,value);}};
  const window={TechoInventoryModel:inv,localStorage:store,AppLanguage:{uiLanguage:'zh'},location:{search:''},
    TechoTags:{render(id,choices,value){node(id).value=String(value??'');node(id+'Tags').choices=choices;}},
    scrollTo(){},addEventListener(){},toast(){},
    CloudinaryAssets:{async uploadImage(){const err=new Error('Cloudinary HTTP 401: Upload preset not found');err.status=401;throw err;},
      describeError(error){return error.message;}}};
  const source=fs.readFileSync(path.join(__dirname,'..','techo-inventory.js'),'utf8');
  vm.runInNewContext(source,{window,document:{getElementById:node},URLSearchParams:class{get(){return null;}},console:{warn(){},info(){}}});
  window.TechoInventoryPage.mount();
  assert.match(node('ivStockCustomTabs').innerHTML,/>STOCK<\/button>/);
  assert.doesNotMatch(node('ivStockCustomTabs').innerHTML,/>消耗<\/button>|>留存<\/button>|>持有<\/button>|>未定<\/button>/);
  const click=(action,extra={})=>handlers.get('viewInventory:click')({target:{closest:()=>({dataset:{action,...extra}})}});
  const change=id=>handlers.get('viewInventory:change')({target:{id}});
  const stockGroup=inv.itemById(inv.read(store),'tape').stockGroupId;
  click('add-item',{stockGroup});
  node('ivItemKind').value='counted';change('ivItemKind');
  assert.deepEqual(Array.from(node('ivItemKindTags').choices,tag=>tag.label),['消耗','使用','持有']);
  assert.doesNotMatch(node('ivDialogRoot').innerHTML,/id="(?:ivItemCategory|ivItemRemainingField|ivDraftProgress)"/);
  node('ivItemPhoto').files=[{type:'image/gif',size:100}];change('ivItemPhoto');
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  assert.match(node('ivItemMessage').textContent,/HTTP 401: Upload preset not found/);
  assert.equal(node('ivSaveItem').disabled,false);
  node('ivItemName').value='待决定物品';
  handlers.get('ivItemForm:submit')({preventDefault(){}});
  const stored=inv.read(store).items.find(item=>item.name==='待决定物品');
  assert.equal(stored.kind,'counted');assert.equal(stored.category,'');assert.equal(stored.stockGroupId,stockGroup);
  assert.match(node('ivStockList').innerHTML,/待决定物品/);
  assert.doesNotMatch(node('ivStockList').innerHTML,/data-action="cycle-progress"/);
  click('edit-item',{id:stored.id});node('ivItemKind').value='consumable';change('ivItemKind');
  assert.doesNotMatch(node('ivDialogRoot').innerHTML,/ivDraftProgress|ivItemRemainingField/);
  click('cycle-draft-progress');
  handlers.get('ivItemForm:submit')({preventDefault(){}});
  assert.equal(inv.itemById(inv.read(store),stored.id).kind,'consumable');
  assert.equal(inv.itemById(inv.read(store),stored.id).remaining,'new');
  assert.doesNotMatch(node('ivStockList').innerHTML,/data-action="cycle-progress"/);
  click('cycle-progress',{id:stored.id});
  assert.equal(inv.itemById(inv.read(store),stored.id).remaining,'new','STOCK cannot change use progress');
});

test('STOCK keeps completed records for history and restoration without duplicating them',()=>{
  let state=fixture();
  state=inv.saveGroup(state,{name:'日常本',primaryId:'notebook-a',memberIds:['tape']},null,'daily');
  state=inv.setUsing(state,'notebook-b',true);
  state=inv.setRemaining(state,'refill','finished');
  const snapshot=JSON.stringify(state);
  assert.deepEqual(inv.stockItems(state).map(item=>item.id),['refill','charm','tape','notebook-b','notebook-a']);
  assert.equal(inv.isPresent(inv.itemById(state,'refill')),false);
  assert.deepEqual(inv.activeItems(state),[]);
  assert.ok(inv.itemById(state,'notebook-b').groupId);
  assert.deepEqual(inv.completedItems(state),[]);
  assert.equal(inv.placement(inv.itemById(state,'refill')),'stock');
  const refillGroup=inv.itemById(state,'refill').stockGroupId;
  assert.deepEqual(inv.currentStockGroupItems(state,refillGroup),[]);
  const [historyGroup]=inv.stockHistoryGroups(state,inv.firstPage(state,'stock'));
  assert.equal(historyGroup.group.id,refillGroup);
  assert.deepEqual(historyGroup.rows,[{entry:null,item:inv.itemById(state,'refill')}]);
  const visible=[...inv.stockItems(state),...inv.activeItems(state),...inv.completedItems(state),...state.groups.flatMap(group=>inv.members(state,group.id))];
  assert.ok(visible.length>state.items.length,'the two views overlap');
  assert.equal(new Set(visible.map(item=>item.id)).size,state.items.length);
  assert.equal(new Set(inv.stockItems(state).map(item=>item.id)).size,inv.stockItems(state).length);
  assert.equal(JSON.stringify(state),snapshot,'rendering views never changes records');
  assert.equal(inv.placement(inv.itemById(state,'tape')),'system');
  state=inv.removeGroup(state,'daily');
  assert.equal(inv.placement(inv.itemById(state,'notebook-a')),'stock');
  assert.equal(inv.placement(inv.itemById(state,'tape')),'stock');
  state=inv.setUsing(state,'notebook-b',false);
  assert.equal(inv.placement(inv.itemById(state,'notebook-b')),'stock');
  assert.equal(state.items.length,5);
});

test('the stock collections, sets and individual items support isolated persistent ordering',()=>{
  let state=fixture();
  state=inv.createItem(state,{name:'另一卷胶带',category:'纸胶带',kind:'consumable'},'tape-2');
  const categorySpec={scope:'stock-groups',pageId:inv.firstPage(state,'stock')},itemsSpec={scope:'stock-items',groupId:inv.itemById(state,'tape').stockGroupId};
  const categories=inv.sortKeys(state,categorySpec),itemOrder=inv.sortKeys(state,itemsSpec);
  state=inv.reorder(state,categorySpec,categories.slice().reverse(),categories);
  assert.deepEqual(inv.sortKeys(state,categorySpec),categories.slice().reverse());
  state=inv.reorder(state,itemsSpec,itemOrder.slice().reverse(),itemOrder);
  assert.deepEqual(inv.sortKeys(state,itemsSpec),itemOrder.slice().reverse());
  state=inv.saveGroup(state,{name:'书写套装',primaryId:'notebook-a',memberIds:['tape','refill']},null,'set-a');
  state=inv.saveGroup(state,{name:'另一套',primaryId:'notebook-b',memberIds:['charm']},null,'set-b');
  const systemSpec={scope:'systems'},membersSpec={scope:'members',groupId:'set-a'};
  const systems=inv.sortKeys(state,systemSpec),members=inv.sortKeys(state,membersSpec);
  state=inv.reorder(state,systemSpec,systems.slice().reverse(),systems);
  state=inv.reorder(state,membersSpec,members.slice().reverse(),members);
  assert.deepEqual(inv.sortKeys(inv.normalize(state),systemSpec),systems.slice().reverse());
  assert.deepEqual(inv.sortKeys(state,membersSpec),members.slice().reverse());
  assert.equal(inv.groupById(state,'set-a').primaryId,'notebook-a');
  assert.equal(inv.itemById(state,'tape').groupId,'set-a');
  assert.equal(state.items.length,6);
  assert.throws(()=>inv.reorder(state,systemSpec,systems,systems),/stale/);
});

function workView(seed,initial='system',priorSession=null,model=inv,catalog=null,priorStorage=null,cloudSync=null){
  const vm=require('node:vm'),nodes=new Map(),handlers=new Map(),listeners=new Map(),timers=new Map(),switches=[];
  let seq=0,capture=null;
  function node(id){
    if(nodes.has(id))return nodes.get(id);
    const classes=new Set();
    const el={id,value:'',innerHTML:'',textContent:'',dataset:{},hidden:false,open:false,disabled:false,
      style:{setProperty(key,value){this[key]=value;}},classList:{toggle(key,on){on?classes.add(key):classes.delete(key);},contains(key){return classes.has(key);}},
      querySelectorAll(){return [];},querySelector(){return null;},removeAttribute(key){delete this[key];},scrollLeft:0,getBoundingClientRect(){return{left:0,right:400,width:400,top:0,bottom:40,height:40};},
      addEventListener(type,fn){handlers.set(id+':'+type,fn);},
      setPointerCapture(id){capture=id;},hasPointerCapture(id){return capture===id;},releasePointerCapture(){capture=null;},
      focus(){},showModal(){this.open=true;},close(){this.open=false;handlers.get(id+':close')?.();}};
    nodes.set(id,el);return el;
  }
  const storage=priorStorage||{data:new Map([[model.KEY,JSON.stringify(seed)]]),writes:0,getItem(key){return this.data.get(key)??null;},setItem(key,value){this.data.set(key,value);if(key===model.KEY)this.writes++;}};
  const sessionStorage=priorSession||{data:new Map(),getItem(key){return this.data.get(key)??null;},setItem(key,value){this.data.set(key,value);}};
  function setMode(key){node('viewSystem').classList.toggle('active',key==='system');node('viewInventory').classList.toggle('active',key==='stock');node('viewEvents').classList.toggle('active',key==='events');}
  setMode(initial);
  const window={TechoInventoryModel:model,CollectionCatalogModel:catalog,localStorage:storage,sessionStorage,CloudSync:cloudSync,AppLanguage:{uiLanguage:'zh'},location:{search:''},
    TechoTags:{render(id,choices,value){node(id).value=String(value??'');node(id+'Tags').choices=choices;}},
    scrollTo(){},addEventListener(type,fn){listeners.set(type,fn);},toast(){},confirm(){return true;},
    switchTechoTab(key){switches.push(key);setMode(key);window.TechoInventoryPage.refresh();}};
  const source=fs.readFileSync(path.join(__dirname,'..','techo-inventory.js'),'utf8');
  vm.runInNewContext(source,{window,document:{getElementById:node},URLSearchParams:class{get(){return null;}},console:{warn(){},info(){}},
    setTimeout(fn,ms){timers.set(++seq,{fn,ms});return seq;},clearTimeout(id){timers.delete(id);}});
  window.TechoInventoryPage.mount();
  const gesture=(type,action,extra={},surface='ivDialogRoot',event={})=>handlers.get(surface+':'+type)({type,target:{closest:()=>({dataset:{action,...extra}})},preventDefault(){},...event});
  const click=(action,extra={},surface='ivDialogRoot',event={})=>gesture('click',action,extra,surface,event);
  const submit=id=>handlers.get(id+':submit')({preventDefault(){}});
  const change=id=>handlers.get('ivDialogRoot:change')({target:{id}});
  function drag(spec,key,surface='viewSystem',grid=false){
    const list={dataset:{ivSortScope:spec.scope,ivSortPage:spec.pageId||'',ivSortGroup:spec.groupId||'',ivSortBundle:spec.bundle||'',ivSortLayout:grid?'grid':'list'},children:[],isConnected:true,
      insertBefore(row,before){this.children.splice(this.children.indexOf(row),1);this.children.splice(before?this.children.indexOf(before):this.children.length,0,row);}};
    for(const id of model.sortKeys(model.read(storage),spec)){
      const classes=new Set();
      const row={dataset:{ivSortKey:id},parentElement:list,classList:{toggle(k,on){on?classes.add(k):classes.delete(k);},contains(k){return classes.has(k);}},getBoundingClientRect(){const index=list.children.indexOf(row);return grid?{top:Math.floor(index/2)*90,left:(index%2)*90,width:80,height:80}:{top:index*80,left:0,width:400,height:80};}};
      list.children.push(row);
    }
    const row=list.children.find(n=>n.dataset.ivSortKey===key),handle={closest:()=>row},target={closest:selector=>selector==='[data-iv-sort-handle]'?handle:null};
    const rect=row.getBoundingClientRect(),y=rect.top+20,x=grid?rect.left+20:30,ev=(pos,px=x)=>({target,pointerType:'mouse',pointerId:1,button:0,clientX:px,clientY:pos,preventDefault(){}});
    handlers.get(surface+':pointerdown')(ev(y));
    const hold=Array.from(timers).find(([_,t])=>t.ms===460);assert.ok(hold);timers.delete(hold[0]);hold[1].fn();
    return {move(pos,px=x){listeners.get('pointermove')(ev(pos,px));},finish(){listeners.get('pointerup')(ev(y));},cancel(){listeners.get('pointercancel')(ev(y));}};
  }
  function dragPage(place,id){
    const p=place==='stock'?'ivStock':'ivSystem',surface=place==='stock'?'viewInventory':'viewSystem';
    const tabs=node(p+'CustomTabs');tabs.querySelectorAll=()=>Array.from(tabs.innerHTML.matchAll(/data-category="([^"]+)"/g),(match,i)=>({dataset:{category:match[1]},getBoundingClientRect(){return{left:i*90,width:90};}}));
    const x=tabs.querySelectorAll().find(entry=>entry.dataset.category===id).getBoundingClientRect().left+30;
    const target={closest:selector=>selector.includes('page-tab')?{dataset:{action:'page-tab',place,id}}:null};
    const ev=pos=>({target,pointerType:'mouse',pointerId:2,button:0,clientX:pos,clientY:15,preventDefault(){}});
    handlers.get(surface+':pointerdown')(ev(x));const hold=Array.from(timers).find(([_,t])=>t.ms===460);assert.ok(hold);timers.delete(hold[0]);hold[1].fn();
    return {move(pos){listeners.get('pointermove')(ev(pos));},finish(){listeners.get('pointerup')(ev(x));}};
  }
  return {node,click,gesture,submit,change,read:()=>model.read(storage),setMode,storage,window,switches,drag,dragPage,emitGlobal:(type,event)=>listeners.get(type)?.(event),storageEvent:key=>listeners.get('storage')?.({key})};
}

function openStockHistory(view,itemId){
  const state=view.read(),item=inv.itemById(state,itemId),group=inv.stockGroupById(state,item.stockGroupId);
  view.click('toggle-history',{id:group.pageId},'viewInventory');
  view.click('toggle-history-group',{id:'stock:'+group.id},'viewInventory');
}

test('the same grouped and active items stay in STOCK while SYSTEM adds or removes its active view',()=>{
  let seed=fixture();
  seed=inv.renamePage(seed,'system',inv.firstPage(seed,'system'),'STOCK');
  seed=inv.saveGroup(seed,{name:'日常手账体系',primaryId:'notebook-a',memberIds:['tape']},null,'daily');
  seed=inv.setUsing(seed,'notebook-b',true);
  seed=inv.setRemaining(seed,'refill','finished');
  const v=workView(seed),stock=()=>v.node('ivStockList').innerHTML,system=()=>v.node('ivSystemList').innerHTML;
  assert.equal(v.storage.writes,0);
  assert.match(system(),/日常手账体系/);
  assert.doesNotMatch(system(),/IN USE/);
  const automaticGroup=inv.itemById(v.read(),'notebook-b').groupId;
  v.click('toggle-system',{id:automaticGroup},'viewSystem');
  assert.match(system(),/Rollbahn 消耗本/);
  assert.doesNotMatch(system(),/USED UP/);
  assert.doesNotMatch(system(),/mt 纸胶带|替换内页/);
  v.click('toggle-system',{id:'daily'},'viewSystem');
  assert.match(system(),/Rollbahn 换芯本/);assert.match(system(),/mt 纸胶带/);
  v.setMode('stock');
  const notebookGroup=inv.itemById(v.read(),'notebook-b').stockGroupId,tapeGroup=inv.itemById(v.read(),'tape').stockGroupId;
  v.click('toggle-stock-group',{id:notebookGroup},'viewInventory');
  v.click('toggle-stock-group',{id:tapeGroup},'viewInventory');
  assert.match(stock(),/Rollbahn 换芯本/);assert.match(stock(),/mt 纸胶带/);assert.match(stock(),/Rollbahn 消耗本/);
  assert.match(stock(),/iv-static-state[^>]*>在用/);
  v.click('toggle-stock-group',{id:inv.itemById(v.read(),'refill').stockGroupId},'viewInventory');
  assert.doesNotMatch(stock(),/替换内页|data-action="restore-completion"/);
  openStockHistory(v,'refill');
  assert.match(stock(),/替换内页/);assert.match(stock(),/data-action="restore-completion" data-id="refill"/);
  assert.doesNotMatch(stock(),/data-action="cycle-progress"/);
  assert.doesNotMatch(system(),/替换内页|USED UP/);
  v.click('toggle-use',{id:'notebook-b'},'viewInventory');
  assert.doesNotMatch(system(),/Rollbahn 消耗本/);
  // The original collection stays visible; using and stopping are the same record.
  assert.match(stock(),/Rollbahn 消耗本/);
  v.click('toggle-use',{id:'notebook-b'},'viewInventory');
  assert.match(stock(),/Rollbahn 消耗本/);
  assert.match(system(),/Rollbahn 消耗本/);
  assert.equal(inv.itemById(v.read(),'notebook-b').stockGroupId,notebookGroup);
  v.setMode('system');
  v.click('add-group',{},'viewSystem');
  v.node('ivGroupName').value='新组合';
  v.submit('ivGroupForm');
  const group=v.read().groups.find(group=>group.name==='新组合');
  assert.equal(group.primaryId,null);assert.equal(inv.members(v.read(),group.id).length,0);
  v.setMode('stock');v.click('toggle-use',{id:'charm'},'viewInventory');
  v.setMode('system');v.click('edit-item',{id:'charm'},'viewSystem');
  v.node('ivItemGroup').value=group.id;v.change('ivItemGroup');v.submit('ivItemForm');
  assert.equal(inv.groupById(v.read(),group.id).primaryId,null);assert.equal(inv.itemById(v.read(),'charm').groupId,group.id);
  assert.equal(v.read().items.length,5);
  assert.match(system(),/新组合/);
  v.click('edit-group',{id:group.id},'viewSystem');v.click('delete-group');
  assert.equal(inv.placement(inv.itemById(v.read(),'charm')),'stock');
  assert.equal(v.read().items.length,5);
});

test('links open the right working page, and long-press sorting persists without rewriting unrelated items',()=>{
  let seed=fixture();
  seed=inv.saveGroup(seed,{name:'一号',primaryId:'notebook-a',memberIds:['tape']},null,'one');
  seed=inv.saveGroup(seed,{name:'二号',primaryId:'notebook-b',memberIds:[]},null,'two');
  const v=workView(seed,'stock');
  assert.equal(v.window.TechoInventoryPage.openStoredItem('tape'),true);
  assert.equal(v.switches.at(-1),'system');
  v.click('close-item');
  const systemSpec={scope:'systems'},before=inv.sortKeys(v.read(),systemSpec);
  const drag=v.drag(systemSpec,before[0]);
  drag.move(500);assert.deepEqual(inv.sortKeys(v.read(),systemSpec),before);
  drag.finish();assert.deepEqual(inv.sortKeys(v.read(),systemSpec),before.slice().reverse());
  assert.equal(inv.itemById(v.read(),'tape').groupId,'one');
  assert.equal(v.window.TechoInventoryPage.openStoredItem('charm'),true);
  assert.equal(v.switches.at(-1),'stock');
});

test('old synced records migrate deterministically into the new page layout without dropping physical data',()=>{
  let source=fixture();source=inv.saveGroup(source,{name:'旧手账组合',primaryId:'notebook-a',memberIds:['refill']},null,'set');
  source=inv.updateItem(source,'tape',{image:'https://example.test/tape.jpg',note:'原本的记录',remaining:'half'});
  const legacy={version:1,items:source.items.map(({stockGroupId,systemPageId,systemPlacement,...item})=>item.id==='charm'?{...item,inUse:true}:item),groups:source.groups.map(({pageId,...group})=>group)};
  const migrated=inv.normalize(legacy),second=inv.normalize(JSON.parse(JSON.stringify(legacy)));
  assert.deepEqual(migrated,second);assert.deepEqual(inv.normalize(migrated),migrated);
  const physical=({stockGroupId,systemPageId,systemPlacement,groupId,...item})=>item;
  assert.deepEqual(migrated.items.map(physical),legacy.items.map(physical));
  assert.deepEqual(migrated.groups.filter(group=>group.id==='set').map(({pageId,...group})=>group),legacy.groups);
  assert.deepEqual(inv.pages(migrated,'stock').map(page=>page.name),['STOCK']);
  assert.deepEqual(inv.pages(migrated,'system').map(page=>page.name),['SYSTEM','STOCK']);
  assert.deepEqual(inv.stockGroupItems(migrated,inv.itemById(migrated,'tape').stockGroupId).map(item=>item.id),['tape']);
  assert.deepEqual(inv.members(migrated,'set').map(item=>item.id).sort(),['notebook-a','refill']);
  assert.deepEqual(inv.activeItems(migrated),[]);
  const charm=inv.itemById(migrated,'charm'),group=inv.groupById(migrated,charm.groupId);
  assert.equal(group.name,'挂件');assert.equal(group.pageId,charm.systemPageId);
  const v=workView(legacy,'stock');assert.equal(v.storage.writes,0);
  assert.match(v.node('ivStockList').innerHTML,/纸胶带/);
});

test('five usage phases fill from empty to full and wrap without affecting timed or counted records',()=>{
  let state=fixture();const durable=inv.itemById(state,'notebook-a');
  state=inv.createItem(state,{name:'Stamp',kind:'counted'},'pending');
  for(const [index,level] of inv.LEVELS.entries()){
    const item=inv.itemById(state,'tape');assert.equal(item.remaining,level);assert.equal(inv.progressLevel(item),index);
    state=inv.cycleRemaining(state,item.id);
  }
  assert.equal(inv.itemById(state,'tape').remaining,'new');assert.equal(inv.progressLevel(durable),null);
  assert.equal(inv.progressLevel(inv.itemById(state,'pending')),null);
  assert.throws(()=>inv.cycleRemaining(state,durable.id),/invalid-status/);
  assert.throws(()=>inv.cycleRemaining(state,'pending'),/invalid-status/);
});

test('categories, collection titles, and physical membership are independent across both pages',()=>{
  let state=fixture(),stockDefault=inv.firstPage(state,'stock'),systemDefault=inv.firstPage(state,'system');
  state=inv.addPage(state,'stock','胶带','tape-page');state=inv.addPage(state,'system','M5','m5-page');
  state=inv.renamePage(state,'stock','tape-page','Tape');state=inv.setPageHeading(state,'stock','tape-page','My Washi Tape');
  assert.deepEqual(inv.pageById(state,'stock','tape-page'),{id:'tape-page',name:'Tape',heading:'My Washi Tape'});
  assert.throws(()=>inv.addPage(state,'stock','tape','duplicate'),/duplicate-page/);
  assert.deepEqual(inv.pages(state,'system').map(page=>page.name),['SYSTEM','M5']);
  state=inv.saveStockGroup(state,{name:'mt',pageId:'tape-page',memberIds:['tape']},null,'mt');
  state=inv.saveStockGroup(state,{name:'BGM',pageId:'tape-page',memberIds:[]},null,'bgm');
  assert.deepEqual(inv.stockGroupsInPage(state,'tape-page').map(group=>group.id),['bgm','mt']);
  assert.equal(inv.itemById(state,'tape').stockGroupId,'mt');
  state=inv.saveGroup(state,{name:'Plotter M5',primaryId:'notebook-a',memberIds:['tape','refill'],pageId:'m5-page'},null,'plotter');
  assert.deepEqual(inv.stockGroupItems(state,'mt').map(item=>item.id),['tape']);assert.equal(inv.itemById(state,'tape').systemPageId,'m5-page');
  state=inv.saveGroup(state,{name:'Plotter M5',primaryId:'notebook-a',memberIds:['refill'],pageId:'m5-page'},'plotter');
  assert.deepEqual(inv.stockGroupItems(state,'mt').map(item=>item.id),['tape'],'removing a system member never changes its stock collection');
  state=inv.reorderPages(state,'stock',['tape-page',stockDefault],[stockDefault,'tape-page']);
  assert.deepEqual(inv.pages(state,'stock').map(page=>page.id),['tape-page',stockDefault]);
  assert.throws(()=>inv.reorderPages(state,'stock',[stockDefault,'tape-page'],[stockDefault,'tape-page']),/stale/);
  state=inv.removePage(state,'system','m5-page');assert.equal(inv.groupById(state,'plotter').pageId,systemDefault);assert.equal(inv.itemById(state,'refill').systemPageId,systemDefault);
  state=inv.removePage(state,'stock','tape-page');assert.equal(inv.stockGroupById(state,'mt').pageId,stockDefault);assert.equal(inv.itemById(state,'tape').stockGroupId,'mt');
  state=inv.removeStockGroup(state,'mt');assert.equal(inv.stockGroupById(state,inv.itemById(state,'tape').stockGroupId).name,'Uncategorized');
  assert.equal(state.items.length,5);assert.equal(new Set(state.items.map(item=>item.id)).size,5);
  assert.throws(()=>inv.removePage(state,'stock',stockDefault),/last-page/);
});

test('both EVENT-style category strips edit independent headings, reorder, delete and restore selection',()=>{
  const v=workView(fixture(),'stock'),stockDefault=inv.firstPage(v.read(),'stock');
  const clickStock=(action,extra={})=>v.click(action,{place:'stock',...extra},'viewInventory');
  const clickSystem=(action,extra={})=>v.click(action,{place:'system',...extra},'viewSystem');
  assert.match(v.node('ivContent').innerHTML,/se-list-toolbar[\s\S]*\+ Collection/);
  assert.match(v.node('ivSystemContent').innerHTML,/se-list-toolbar[\s\S]*\+ System/);
  clickStock('new-page');v.node('ivPageName').value='Tape';v.submit('ivPageForm');
  const page=v.read().stockPages.find(page=>page.name==='Tape');assert.equal(v.node('ivStockHeading').textContent,'Tape');
  clickStock('heading-tap');clickStock('heading-tap');assert.equal(v.node('ivPageDialog').open,true);
  v.node('ivPageName').value='Washi Collection';v.submit('ivPageForm');assert.equal(v.node('ivStockHeading').textContent,'Washi Collection');
  clickStock('page-tab',{id:page.id});clickStock('page-tab',{id:page.id});assert.equal(v.node('ivPageName').value,'Tape');
  v.node('ivPageName').value='MASKING';v.submit('ivPageForm');assert.equal(v.node('ivStockHeading').textContent,'Washi Collection');assert.match(v.node('ivStockCustomTabs').innerHTML,/>MASKING<\/button>/);
  clickStock('add-group');v.node('ivGroupName').value='mt';v.submit('ivGroupForm');
  const group=v.read().stockGroups.find(group=>group.name==='mt');assert.equal(group.pageId,page.id);
  clickStock('edit-item',{id:'tape'});v.node('ivItemStockPage').value=page.id;v.change('ivItemStockPage');v.node('ivItemStockGroup').value=group.id;v.submit('ivItemForm');
  assert.match(v.node('ivStockList').innerHTML,/mt 纸胶带/);
  const afterRefresh=workView(v.read(),'stock',v.window.sessionStorage);assert.equal(afterRefresh.node('ivStockHeading').textContent,'Washi Collection');
  assert.match(afterRefresh.node('ivStockCustomTabs').innerHTML,/class="se-custom-tab active"[^>]*>MASKING/);
  const drag=v.dragPage('stock',page.id);assert.equal(v.node('ivStockTabs').classList.contains('arranging'),true);drag.move(-50);drag.finish();
  assert.deepEqual(inv.pages(v.read(),'stock').map(page=>page.id),[page.id,stockDefault]);
  clickStock('delete-page',{id:page.id});assert.equal(v.read().stockPages.length,1);assert.equal(inv.stockGroupById(v.read(),group.id).pageId,stockDefault);assert.equal(v.read().items.length,5);
  v.setMode('system');clickSystem('new-page');v.node('ivPageName').value='Notebooks';v.submit('ivPageForm');
  const systemPage=v.read().systemPages.find(page=>page.name==='Notebooks');clickSystem('add-group');v.node('ivGroupName').value='FREAKS M5';v.submit('ivGroupForm');
  const system=v.read().groups.find(group=>group.name==='FREAKS M5');assert.equal(system.pageId,systemPage.id);
  for(const id of ['notebook-a','refill']){
    v.setMode('stock');clickStock('toggle-use',{id});v.setMode('system');
    clickSystem('edit-item',{id});v.node('ivItemGroup').value=system.id;v.change('ivItemGroup');v.submit('ivItemForm');
  }
  assert.match(v.node('ivSystemList').innerHTML,/替换内页/);
  const systemRefresh=workView(v.read(),'system',v.window.sessionStorage);assert.equal(systemRefresh.node('ivSystemHeading').textContent,'Notebooks');
  assert.equal(systemRefresh.window.TechoInventoryPage.openStoredItem('refill'),true);assert.equal(systemRefresh.node('ivSystemHeading').textContent,'Notebooks');
  systemRefresh.click('close-item');
  clickSystem('add-item',{systemGroup:system.id});v.node('ivItemName').value='笔插';v.node('ivItemKind').value='durable';v.change('ivItemKind');v.submit('ivItemForm');
  const newItem=v.read().items.find(item=>item.name==='笔插');assert.equal(newItem.groupId,system.id);assert.equal(newItem.systemPageId,systemPage.id);assert.match(v.node('ivSystemList').innerHTML,/笔插/);
  clickSystem('edit-group',{id:system.id});v.node('ivGroupPage').value=inv.firstPage(v.read(),'system');v.submit('ivGroupForm');
  assert.equal(inv.groupById(v.read(),system.id).pageId,inv.firstPage(v.read(),'system'));assert.equal(v.read().items.length,6);
});

test('clicking a usage circle cycles in place without a modal; durable items have no progress circle',()=>{
  let seed=fixture();seed=inv.saveGroup(seed,{name:'M5 set',primaryId:'notebook-a',memberIds:['tape','charm']},null,'daily');
  const v=workView(seed),html=()=>v.node('ivSystemList').innerHTML;
  v.click('toggle-system',{id:'daily'},'viewSystem');
  assert.equal((html().match(/data-action="cycle-progress"/g)||[]).length,1);
  assert.doesNotMatch(html(),/data-action="cycle-progress" data-id="(?:notebook-a|charm)"/);
  assert.doesNotMatch(v.node('ivDialogRoot').innerHTML,/ivStatusDialog/);
  for(let i=0;i<4;i++){
    assert.match(html(),new RegExp('iv-progress-dot s'+i+'"'));
    v.click('cycle-progress',{id:'tape'},'viewSystem');
    assert.equal(inv.itemById(v.read(),'tape').remaining,inv.LEVELS[i+1]);
    assert.equal(inv.itemById(v.read(),'tape').groupId,i===3?null:'daily');
  }
  assert.doesNotMatch(html(),/data-action="cycle-progress" data-id="tape"|USED UP/);
  assert.equal(v.node('ivItemDialog').open,false);
  v.setMode('stock');openStockHistory(v,'tape');
  assert.match(v.node('ivStockList').innerHTML,/data-action="restore-completion" data-id="tape"/);
  assert.doesNotMatch(v.node('ivStockList').innerHTML,/data-action="cycle-progress"/);
  v.click('restore-completion',{id:'tape'},'viewInventory');
  assert.equal(inv.itemById(v.read(),'tape').remaining,'new');
  assert.equal(inv.itemById(v.read(),'tape').groupId,'daily');
  assert.equal(inv.groupUsagePercent(v.read(),'daily'),0);
  assert.equal(v.read().history.some(entry=>entry.completedId==='tape'&&entry.autoCompletion),false);
  v.setMode('system');assert.match(html(),/iv-progress-dot s0/);
  v.click('cycle-progress',{id:'tape'},'viewSystem');
  assert.equal(inv.itemById(v.read(),'tape').remaining,'light');
  assert.equal(inv.groupUsagePercent(v.read(),'daily'),25);
});

test('expanded SYSTEM and STOCK details keep their item groups and controls in compact indented lists',()=>{
  let seed=fixture();seed=inv.saveGroup(seed,{name:'M5 set',primaryId:'notebook-a',memberIds:['tape','refill']},null,'daily');
  const v=workView(seed),system=()=>v.node('ivSystemList').innerHTML,stock=()=>v.node('ivStockList').innerHTML;
  v.click('toggle-system',{id:'daily'},'viewSystem');
  assert.equal((system().match(/class="iv-detail-group"/g)||[]).length,2);
  assert.match(system(),/<h3>PRIMARY<\/h3><\/div><div class="se-bundle-items se-item-list">/);
  assert.match(system(),/<h3>MEMBERS<\/h3>[\s\S]*?data-system-group="daily"[\s\S]*?class="se-bundle-items se-item-list" data-iv-sort-scope="members"/);
  assert.doesNotMatch(system(),/class="se-section"|class="se-section-head"/);
  assert.match(system(),/data-action="cycle-progress" data-id="tape"/);
  v.setMode('stock');const group=inv.itemById(v.read(),'charm').stockGroupId;
  v.click('toggle-stock-group',{id:group},'viewInventory');
  assert.doesNotMatch(stock(),/<h3>ITEMS<\/h3>/);
  assert.match(stock(),/class="iv-detail-heading iv-detail-heading-untitled"><button[^>]*data-action="add-item" data-stock-group=[\s\S]*?class="se-bundle-items se-item-list" data-iv-sort-scope="stock-items"/);
  assert.doesNotMatch(stock(),/class="se-section"|class="se-section-head"/);
  assert.match(stock(),/狐狸挂件/);assert.equal(v.storage.writes,0);
});

test('TECHO uses actual stock columns instead of category fields and preserves legacy category data',()=>{
  const empty=workView(inv.empty(),'stock');empty.click('add-item',{},'viewInventory');
  assert.doesNotMatch(empty.node('ivDialogRoot').innerHTML,/id="ivItemCategory/);
  let seed=inv.empty();
  seed=inv.addPage(seed,'stock','Clips','clip-page');
  seed=inv.saveStockGroup(seed,{name:'My clips',pageId:'clip-page',memberIds:[]},null,'clip-column');
  seed=inv.createItem(seed,{name:'クリップ',category:'old-private-category',kind:'durable',stockGroupId:'clip-column'},'clip');
  seed=inv.createItem(seed,{name:'M5',category:'システム手帳',kind:'durable'},'m5');
  seed=inv.createItem(seed,{name:'ボールペン',category:'ペン',kind:'consumable'},'pen');
  seed=inv.saveGroup(seed,{name:'M5 set',primaryId:'m5',memberIds:[]},null,'daily');
  const v=workView(seed,'stock');
  v.click('page-tab',{place:'stock',id:'clip-page'},'viewInventory');v.click('toggle-stock-group',{id:'clip-column'},'viewInventory');
  assert.match(v.node('ivStockList').innerHTML,/クリップ/);assert.doesNotMatch(v.node('ivStockList').innerHTML,/old-private-category/);
  v.click('edit-item',{id:'clip'},'viewInventory');
  assert.doesNotMatch(v.node('ivDialogRoot').innerHTML,/id="(?:ivItemCategory|ivItemRemainingField|ivDraftProgress)"/);
  assert.equal(v.node('ivItemGroupField').hidden,true);assert.deepEqual(Array.from(v.node('ivItemGroupTags').choices),[]);
  assert.equal(v.node('ivItemStockPlacement').hidden,false);
  assert.equal(v.node('ivItemStockGroup').value,'clip-column');
  v.node('ivItemNote').value='我的夹子';v.node('ivItemGroup').value='daily';v.submit('ivItemForm');
  assert.equal(inv.itemById(v.read(),'clip').groupId,null,'a hidden group control cannot change STOCK membership');
  assert.equal(inv.itemById(v.read(),'clip').category,'old-private-category');
  v.click('edit-item',{id:'clip'},'viewInventory');
  v.node('ivItemUse').value='using';v.change('ivItemUse');
  assert.equal(v.node('ivItemGroupField').hidden,true);assert.equal(v.node('ivItemSystemPageField').hidden,true);
  v.submit('ivItemForm');assert.equal(inv.placement(inv.itemById(v.read(),'clip')),'system');
  assert.equal(inv.groupById(v.read(),inv.itemById(v.read(),'clip').groupId).sourceStockGroupId,'clip-column');
  v.setMode('system');v.click('edit-item',{id:'clip'},'viewSystem');
  assert.equal(v.node('ivItemGroupField').hidden,false);assert.ok(v.node('ivItemGroupTags').choices.some(choice=>choice.value==='daily'));
  v.node('ivItemGroup').value='daily';v.change('ivItemGroup');v.submit('ivItemForm');assert.equal(inv.itemById(v.read(),'clip').groupId,'daily');
  v.click('edit-item',{id:'m5'},'viewSystem');assert.equal(v.node('ivItemGroupField').hidden,false);assert.equal(v.node('ivItemGroup').value,'daily');
});

test('collection covers persist separately from item photos through editing, page moves, and normalization',()=>{
  let state=fixture();state=inv.updateItem(state,'tape',{image:'https://example.test/tape.jpg',price:'800円'});
  state=inv.addPage(state,'stock','Tape','tape-page');state=inv.addPage(state,'system','Notebooks','set-page');
  state=inv.saveStockGroup(state,{name:'mt',image:'https://example.test/brand.jpg',memberIds:['tape']},null,'mt');
  state=inv.saveGroup(state,{name:'M5',primaryId:'notebook-a',memberIds:['refill'],image:'https://example.test/notebook-set.jpg'},null,'set');
  state=inv.saveStockGroup(state,{name:'mt collection',pageId:'tape-page'},'mt');
  state=inv.saveGroup(state,{name:'M5 daily',primaryId:'notebook-a',memberIds:['refill'],pageId:'set-page'},'set');
  state=inv.normalize(JSON.parse(JSON.stringify(state)));
  assert.equal(inv.stockGroupById(state,'mt').image,'https://example.test/brand.jpg');
  assert.equal(inv.groupById(state,'set').image,'https://example.test/notebook-set.jpg');
  assert.equal(inv.itemById(state,'tape').image,'https://example.test/tape.jpg');
  assert.equal(inv.itemById(state,'tape').price,'800円');
  state=inv.saveStockGroup(state,{name:'mt collection',image:''},'mt');
  assert.equal(inv.stockGroupById(state,'mt').image,'');assert.equal(inv.itemById(state,'tape').image,'https://example.test/tape.jpg');
});

test('both collection editors upload and remove an independent cover without changing member photos',async()=>{
  let seed=fixture();seed=inv.updateItem(seed,'charm',{image:'https://example.test/charm.jpg'});seed=inv.updateItem(seed,'notebook-a',{image:'https://example.test/notebook.jpg'});
  seed=inv.saveGroup(seed,{name:'Daily',primaryId:'notebook-a',memberIds:['refill']},null,'daily');
  const v=workView(seed,'stock'),groupId=inv.itemById(seed,'charm').stockGroupId,stock=()=>v.node('ivStockList').innerHTML,system=()=>v.node('ivSystemList').innerHTML;
  assert.match(stock(),/charm\.jpg/);assert.match(system(),/notebook\.jpg/);
  v.click('edit-group',{id:groupId,place:'stock'},'viewInventory');
  assert.equal(v.node('ivGroupEditPhoto').hidden,true);
  let resolve;v.window.CloudinaryAssets={uploadImage:()=>new Promise(r=>{resolve=r;}),describeError:e=>e.message};
  v.node('ivGroupPhoto').files=[{type:'image/jpeg',size:100}];v.change('ivGroupPhoto');
  assert.equal(v.node('ivSaveGroup').disabled,true);v.submit('ivGroupForm');assert.equal(v.storage.writes,0);
  resolve('https://example.test/clip-cover.jpg');await new Promise(setImmediate);
  assert.equal(v.node('ivSaveGroup').disabled,false);assert.equal(v.node('ivGroupEditPhoto').src,'https://example.test/clip-cover.jpg');v.submit('ivGroupForm');
  assert.equal(inv.stockGroupById(v.read(),groupId).image,'https://example.test/clip-cover.jpg');assert.match(stock(),/clip-cover\.jpg/);assert.equal(inv.itemById(v.read(),'charm').image,'https://example.test/charm.jpg');
  v.setMode('system');v.click('edit-group',{id:'daily',place:'system'},'viewSystem');
  v.node('ivGroupPhoto').files=[{type:'image/png',size:100}];v.change('ivGroupPhoto');resolve('https://example.test/system-cover.png');await new Promise(setImmediate);v.submit('ivGroupForm');
  assert.equal(inv.groupById(v.read(),'daily').image,'https://example.test/system-cover.png');assert.match(system(),/system-cover\.png/);
  assert.equal(inv.itemById(v.read(),'notebook-a').image,'https://example.test/notebook.jpg');
  v.click('edit-group',{id:'daily',place:'system'},'viewSystem');assert.equal(v.node('ivGroupEditPhoto').src,'https://example.test/system-cover.png');
  v.click('remove-group-image');v.submit('ivGroupForm');assert.equal(inv.groupById(v.read(),'daily').image,'');assert.doesNotMatch(system(),/system-cover\.png/);assert.match(system(),/notebook\.jpg/);
  v.click('edit-group',{id:'daily',place:'system'},'viewSystem');v.node('ivGroupPhoto').files=[{type:'image/png',size:100}];v.change('ivGroupPhoto');const oldResolve=resolve;
  v.click('close-group');v.setMode('stock');v.click('edit-group',{id:groupId,place:'stock'},'viewInventory');oldResolve('https://example.test/late.png');await new Promise(setImmediate);
  assert.equal(v.node('ivGroupEditPhoto').src,'https://example.test/clip-cover.jpg','a late upload cannot overwrite a different draft');
  v.window.CloudinaryAssets.uploadImage=async()=>{throw new Error('Cloudinary upload failed');};v.node('ivGroupPhoto').files=[{type:'image/png',size:100}];v.change('ivGroupPhoto');await new Promise(setImmediate);
  assert.match(v.node('ivGroupMessage').textContent,/Cloudinary upload failed/);assert.equal(v.node('ivSaveGroup').disabled,false);assert.equal(v.node('ivGroupEditPhoto').src,'https://example.test/clip-cover.jpg');
});

test('STOCK spending still uses linked EVENT prices, manual prices, free and unknown while SYSTEM shows progress',()=>{
  const E=require('../stationery-events-model.js');let seed=inv.empty();
  for(const [id,name,category,price] of [['tape','Tape A','胶带',''],['other','Tape B','胶带','２５０円'],['free','Gift','胶带','無料'],['unknown','Unknown tape','胶带',''],['book','M5','本子',''],['refill','Refill','内页','660']])seed=inv.createItem(seed,{name,category,price,kind:id==='book'?'durable':'consumable'},id);
  seed=inv.saveGroup(seed,{name:'M5 set',primaryId:'book',memberIds:['refill']},null,'daily');
  let events=E.newEvent(E.empty(),{name:'Stationery meeting',date:'2026-11-28'},'event');
  events=E.addPurchase(events,seed,'event',{price:'500円'},{existingItemId:'tape',id:'bought-tape'}).state;
  events=E.addPurchase(events,seed,'event',{price:'¥7,700'},{existingItemId:'book',id:'bought-book'}).state;
  events=E.addWish(events,'event',{name:'Not bought',price:'99999'},'wish');
  const v=workView(seed,'stock');v.window.StationeryEventsModel=E;v.storage.data.set(E.KEY,JSON.stringify(events));v.storageEvent(E.KEY);
  const stock=()=>v.node('ivStockList').innerHTML,system=()=>v.node('ivSystemList').innerHTML;
  assert.match(stock(),/<span class="se-event-spend"[^>]*>¥750\+<\/span>/);
  assert.match(system(),/<span class="se-event-spend iv-system-progress"[^>]*>0%<\/span>/);
  assert.doesNotMatch(stock(),/8,360|99,999/);assert.doesNotMatch(system(),/99,999/);
  const groupId=inv.itemById(seed,'tape').stockGroupId,items=inv.stockGroupItems(seed,groupId);
  v.click('toggle-stock-group',{id:groupId},'viewInventory');
  const rowPrice=(id,price)=>assert.match(stock(),new RegExp(`data-action="toggle-use" data-id="${id}"[^>]*>[^<]*</button><span class="se-row-price iv-stock-item-price"[^>]*>${price}</span>`));
  rowPrice('tape','¥500');rowPrice('other','¥250');rowPrice('free','¥0');rowPrice('unknown','—');
  assert.deepEqual(inv.collectionSpending([...items,items[0]],E.purchasePrices(events)),{amount:750,known:3,unknown:1});
  assert.deepEqual(inv.collectionSpending([{id:'only',price:''}],new Map()),{amount:0,known:0,unknown:1});
  assert.deepEqual(inv.collectionSpending([{id:'only',price:'900円'}],new Map([['only','']])),{amount:0,known:0,unknown:1},'clearing an EVENT price does not reuse an outdated purchase snapshot');
  v.click('edit-item',{id:'tape'},'viewInventory');assert.equal(v.node('ivItemPrice').value,'500円');assert.equal(v.node('ivItemPrice').readOnly,false);
  assert.equal(v.node('ivItemPriceSource').hidden,false);v.node('ivItemPrice').value='1';v.submit('ivItemForm');
  assert.equal(inv.itemById(v.read(),'tape').price,'1');assert.equal(E.purchaseById(E.read(v.storage),'event','bought-tape').price,'1');assert.match(stock(),/>¥251\+<\/span>/);
  v.click('edit-item',{id:'unknown'},'viewInventory');assert.equal(v.node('ivItemPrice').readOnly,false);v.node('ivItemPrice').value='无料';v.submit('ivItemForm');assert.match(stock(),/>¥251<\/span>/);
  events=E.updatePurchase(E.read(v.storage),'event','bought-tape',{price:'800円'});v.storage.data.set(E.KEY,JSON.stringify(events));v.storageEvent(E.KEY);assert.match(stock(),/>¥1,050<\/span>/);rowPrice('tape','¥800');
  events=E.updatePurchase(events,'event','bought-tape',{price:''});v.storage.data.set(E.KEY,JSON.stringify(events));v.storageEvent(E.KEY);assert.match(stock(),/>¥250\+<\/span>/);rowPrice('tape','—');
  v.click('edit-item',{id:'tape'},'viewInventory');assert.equal(v.node('ivItemPrice').value,'');assert.equal(v.node('ivItemPrice').readOnly,false);v.click('close-item');
  v.setMode('system');v.click('edit-item',{id:'refill'},'viewSystem');v.node('ivItemPrice').value='440円';v.submit('ivItemForm');assert.match(system(),/>0%<\/span>/);assert.doesNotMatch(system(),/¥8,140|¥8,360/);
  assert.equal(inv.itemById(v.read(),'refill').price,'440円');
  v.click('edit-item',{id:'book'},'viewSystem');
  v.node('ivItemName').value='M5 改名';v.node('ivItemPrice').value='¥4,700';v.node('ivItemNote').value='在用备注';v.submit('ivItemForm');
  const updated=E.purchaseById(E.read(v.storage),'event','bought-book');
  assert.equal(updated.name,'M5 改名');assert.equal(updated.price,'¥4,700');assert.equal(updated.note,'在用备注');
  assert.equal(inv.itemById(v.read(),'book').groupId,'daily');assert.match(stock(),/>¥4,700<\/span>/);
});

test('legacy retained notebooks share consumption levels and remain held when finished',()=>{
  let state=inv.empty();state=inv.createItem(state,{name:'Rollbahn',kind:'retained',inUse:true},'book');state=inv.createItem(state,{name:'mt',kind:'consumable',inUse:true},'tape');
  for(const [index,level] of inv.LEVELS.entries()){
    for(const id of ['book','tape']){const item=inv.itemById(state,id);assert.equal(item.remaining,level);assert.equal(inv.progressLevel(item),index);assert.equal(inv.levelBars(item),4-index);}
    if(index<4){state=inv.cycleRemaining(state,'book');state=inv.cycleRemaining(state,'tape');}
  }
  const book=inv.itemById(state,'book'),tape=inv.itemById(state,'tape');
  assert.equal(book.kind,'consumable');
  assert.equal(inv.light(book),'finished');assert.equal(inv.isPresent(book),true);assert.equal(inv.isFinished(book),true);
  assert.equal(inv.light(tape),'consumed');assert.equal(inv.isPresent(tape),false);assert.equal(inv.isFinished(tape),true);
  assert.equal(inv.isUsing(book),false);assert.equal(inv.isUsing(tape),false);assert.deepEqual(inv.stockItems(state).map(item=>item.id),['tape','book']);
  assert.equal(inv.stats(state).finished,2);assert.equal(inv.stats(state).consumables,2);
  assert.equal(state.items.length,2);assert.equal(state.history.length,2,'each completed member retains its composition snapshot');
  const legacy=JSON.parse(JSON.stringify(state));
  const legacyBookSnapshots=legacy.history.flatMap(entry=>entry.items).filter(item=>item.id==='book');
  for(const item of [inv.itemById(legacy,'book'),...legacyBookSnapshots]){
    item.kind='retained';delete item.keepWhenFinished;
  }
  assert.deepEqual(inv.normalize(legacy),state);
  assert.equal(inv.completedItems(state).length,0);assert.ok(state.items.every(item=>item.groupId===null));
  state=inv.restoreCompletion(state,'tape');assert.equal(inv.isPresent(inv.itemById(state,'tape')),true,'an accidental full-circle tap can be corrected');
  assert.equal(inv.itemById(state,'tape').remaining,'new');
});

test('completion history freezes the set before returning its finished item to STOCK',()=>{
  let state=fixture();state=inv.updateItem(state,'notebook-a',{kind:'retained',remaining:'low',image:'https://example.test/book-before.jpg',price:'800円'});
  state=inv.updateItem(state,'charm',{image:'https://example.test/clip-before.jpg',note:'original combination'});
  state=inv.addPage(state,'stock','M5','stock-m5');
  state=inv.saveStockGroup(state,{name:'M5 binders',pageId:'stock-m5',memberIds:['notebook-a']},null,'stock-binders');
  state=inv.addPage(state,'system','M5','m5');state=inv.saveGroup(state,{name:'Original set',pageId:'m5',primaryId:'notebook-a',memberIds:['tape','charm'],image:'https://example.test/set-before.jpg'},null,'old-set');
  assert.throws(()=>inv.logCompletion(state,'old-set',{completedId:'tape',date:'2026-11-30'},'invalid'),/invalid-status/);
  assert.throws(()=>inv.setRemaining(state,'notebook-a','finished',{date:'2026-02-30'}),/invalid-history-date/);
  state=inv.setRemaining(state,'notebook-a','finished',{date:'2026-11-30',purchasePrices:new Map([['notebook-a','1000円']])});
  assert.equal(inv.itemById(state,'notebook-a').groupId,null);
  assert.equal(inv.placement(inv.itemById(state,'notebook-a')),'stock');
  assert.equal(inv.groupById(state,'old-set').primaryId,null);
  const entry=state.history[0],id=entry.id,snapshot=JSON.stringify(entry);
  assert.equal(entry.name,'Original set');assert.equal(entry.image,'https://example.test/set-before.jpg');assert.equal(entry.completedId,'notebook-a');assert.equal(entry.items.find(item=>item.id==='notebook-a').price,'1000円');
  assert.equal(entry.primaryId,'notebook-a');assert.equal(entry.date,'2026-11-30');
  assert.equal(entry.items.length,3);assert.equal(inv.stats(state).total,5);
  const changedSystem=inv.renamePage(state,'system','m5','Desk');
  assert.deepEqual(inv.historyInPage(changedSystem,'stock-m5','stock').map(history=>history.id),[id],'a current physical item takes precedence over the SYSTEM page name');
  state=inv.saveGroup(state,{name:'New combination',primaryId:'notebook-b',memberIds:['charm']},null,'new-set');
  state=inv.updateItem(state,'charm',{name:'Changed accessory',image:'https://example.test/clip-after.jpg'});
  state=inv.removeGroup(state,'old-set');state=inv.removeItem(state,'notebook-a');state=inv.normalize(JSON.parse(JSON.stringify(state)));
  assert.equal(inv.itemById(state,'charm').groupId,'new-set');assert.equal(JSON.stringify(inv.historyById(state,id)),snapshot);
  assert.equal(inv.historyInPage(state,'m5').length,1);assert.equal(inv.stats(state).total,4);
  assert.deepEqual(inv.historyInPage(state,'stock-m5','stock').map(history=>history.id),[id],'an older snapshot can use the matching STOCK page after the item is removed');
  state=inv.removePage(state,'system','m5');assert.equal(inv.historyById(state,id).pageId,inv.firstPage(state,'system'));
  assert.deepEqual(inv.historyInPage(state,inv.firstPage(state,'stock'),'stock').map(history=>history.id),[id],'an unlinked snapshot is still visible in STOCK');
  const [unlinked]=inv.stockHistoryGroups(state,inv.firstPage(state,'stock'));
  assert.equal(unlinked.name,'Original set');assert.equal(unlinked.rows[0].item.id,'notebook-a');
  const live=JSON.stringify(state.items);state=inv.removeHistory(state,id);assert.equal(state.history.length,0);assert.equal(JSON.stringify(state.items),live);
  const legacy=JSON.parse(JSON.stringify(state));delete legacy.history;assert.deepEqual(inv.normalize(legacy).history,[]);
});
test('STOCK history mirrors the original column for completions, and keeps snapshots after SYSTEM recombination',()=>{
  let seed=fixture();seed=inv.updateItem(seed,'notebook-a',{kind:'retained',remaining:'low',image:'https://example.test/book-original.jpg'});
  seed=inv.updateItem(seed,'tape',{remaining:'low'});seed=inv.saveGroup(seed,{name:'Daily notebook',primaryId:'notebook-a',memberIds:['tape','charm'],image:'https://example.test/group-original.jpg'},null,'daily');
  seed=inv.saveStockGroup(seed,{name:'笔记本栏目',image:'https://example.test/current-column.jpg',memberIds:['notebook-a','tape','charm']},null,'paper-stock');
  const v=workView(seed),html=()=>v.node('ivSystemList').innerHTML,stock=()=>v.node('ivStockList').innerHTML;
  const upper=()=>stock().split('class="iv-history-section"')[0],history=()=>stock().split('class="iv-history-section"')[1];
  v.click('toggle-system',{id:'daily'},'viewSystem');assert.doesNotMatch(html(),/data-action="log-completion"/);
  v.click('cycle-progress',{id:'notebook-a'},'viewSystem');v.click('cycle-progress',{id:'tape'},'viewSystem');
  assert.doesNotMatch(html(),/data-action="cycle-progress" data-id="(?:notebook-a|tape)"|USED UP|iv-history-section/);
  const stored=v.read(),entry=stored.history.find(entry=>entry.completedId==='notebook-a');
  assert.equal(stored.history.length,2);assert.equal(stored.items.length,5);
  assert.deepEqual(inv.members(stored,'daily').map(item=>item.id),['charm']);
  assert.match(entry.date,/^\d{4}-\d{2}-\d{2}$/);
  v.setMode('stock');
  v.click('toggle-stock-group',{id:'paper-stock'},'viewInventory');
  assert.match(upper(),/狐狸挂件/);
  assert.doesNotMatch(upper(),/Rollbahn 换芯本|mt 纸胶带|is-finished|is-consumed|data-action="cycle-progress"/);
  openStockHistory(v,'notebook-a');
  assert.equal((history().match(/data-action="toggle-history-group"/g)||[]).length,1);
  assert.match(history(),/HISTORY[^<]*<span class="se-count">2/);
  assert.match(history(),/笔记本栏目/);assert.match(history(),/Rollbahn 换芯本/);assert.match(history(),/mt 纸胶带/);
  assert.match(upper(),/current-column\.jpg/);assert.match(history(),/current-column\.jpg/);
  assert.doesNotMatch(history(),/group-original\.jpg|Daily notebook|狐狸挂件/);
  assert.equal(v.read().stockGroups.length,seed.stockGroups.length);
  v.click('toggle-history-entry',{id:entry.id},'viewInventory');
  v.click('edit-item',{id:'notebook-a'},'viewInventory');
  assert.doesNotMatch(v.node('ivDialogRoot').innerHTML,/ivItemRemainingField|ivDraftProgress/);
  v.submit('ivItemForm');assert.equal(inv.itemById(v.read(),'notebook-a').remaining,'finished');
  assert.match(history(),/is-finished/);assert.match(history(),/狐狸挂件/);
  assert.doesNotMatch(history(),/data-action="(?:cycle-progress|toggle-use)"/);
  const changed=inv.saveStockGroup(v.read(),{name:'更新后的栏目',image:'https://example.test/changed-column.jpg'},'paper-stock');
  v.storage.data.set(inv.KEY,JSON.stringify(changed));v.storageEvent(inv.KEY);
  for(const section of [upper(),history()]){
    assert.match(section,/更新后的栏目/);assert.match(section,/changed-column\.jpg/);
    assert.doesNotMatch(section,/current-column\.jpg/);
  }
  assert.equal(v.window.TechoInventoryPage.back(),true);
  assert.doesNotMatch(history(),/狐狸挂件/);
  assert.equal(v.window.TechoInventoryPage.back(),true);
  assert.doesNotMatch(history(),/data-action="toggle-history-entry"/);
  assert.equal(v.window.TechoInventoryPage.back(),true);
  assert.doesNotMatch(history(),/data-action="toggle-history-group"/);
  v.setMode('system');
  v.click('add-group',{place:'system'},'viewSystem');v.node('ivGroupName').value='Next notebook';v.submit('ivGroupForm');
  const nextGroup=v.read().groups.find(group=>group.name==='Next notebook');
  v.click('edit-item',{id:'charm'},'viewSystem');v.node('ivItemGroup').value=nextGroup.id;v.change('ivItemGroup');v.submit('ivItemForm');
  assert.equal(inv.itemById(v.read(),'charm').groupId,nextGroup.id);assert.ok(inv.historyById(v.read(),entry.id).items.some(item=>item.id==='charm'));
  const refreshed=workView(inv.removeGroup(v.read(),'daily'),'stock',v.window.sessionStorage);
  openStockHistory(refreshed,'notebook-a');refreshed.click('toggle-history-entry',{id:entry.id},'viewInventory');
  const historyHTML=refreshed.node('ivStockList').innerHTML.split('class="iv-history-section"')[1];assert.match(historyHTML,/更新后的栏目/);assert.match(historyHTML,/狐狸挂件/);assert.match(historyHTML,/iv-progress-static/);
  const before=JSON.stringify(refreshed.read().items);refreshed.click('delete-history',{id:entry.id},'viewInventory');assert.equal(refreshed.read().history.length,1);assert.equal(JSON.stringify(refreshed.read().items),before);
});
test('editing and reclassifying a system member from STOCK preserves its current combination, usage and identity',()=>{
  let seed=fixture();
  seed=inv.addPage(seed,'stock','Pens','pens');
  seed=inv.saveStockGroup(seed,{name:'New stock collection',pageId:'pens',memberIds:[]},null,'stock-new');
  seed=inv.addPage(seed,'system','Daily','daily-page');
  seed=inv.setUsing(seed,'tape',true);
  seed=inv.saveGroup(seed,{name:'Daily system',primaryId:'notebook-a',memberIds:['tape'],pageId:'daily-page'},null,'daily-system');
  const v=workView(seed,'stock'),old=inv.itemById(v.read(),'tape');
  const stockGroup=old.stockGroupId;
  v.click('page-tab',{place:'stock',id:inv.stockGroupById(seed,stockGroup).pageId},'viewInventory');
  v.click('toggle-stock-group',{id:stockGroup},'viewInventory');
  assert.match(v.node('ivStockList').innerHTML,/mt 纸胶带/);
  v.click('edit-item',{id:'tape'},'viewInventory');
  assert.equal(v.node('ivItemGroupField').hidden,true);
  assert.equal(v.node('ivItemStockPlacement').hidden,false);
  assert.equal(v.node('ivItemUseField').hidden,true);
  v.node('ivItemNote').value='edited from stock';
  v.node('ivItemStockPage').value='pens';v.change('ivItemStockPage');
  v.node('ivItemStockGroup').value='stock-new';
  v.node('ivItemGroup').value='';v.node('ivItemUse').value='idle'; // Hidden UI must not clear membership or usage.
  v.submit('ivItemForm');
  const current=inv.itemById(v.read(),'tape');
  assert.equal(current.groupId,'daily-system');assert.equal(current.systemPageId,'daily-page');
  assert.equal(current.inUse,true);assert.equal(current.stockGroupId,'stock-new');
  assert.equal(current.note,'edited from stock');assert.equal(current.remaining,old.remaining);
  assert.equal(v.read().items.length,seed.items.length);
  assert.equal(v.node('ivStockHeading').textContent,'Pens');
  assert.match(v.node('ivStockList').innerHTML,/mt 纸胶带/);
  assert.doesNotMatch(v.node('ivStockList').innerHTML,/data-action="cycle-progress"/);
  v.click('cycle-progress',{id:'tape'},'viewInventory');
  assert.equal(inv.itemById(v.read(),'tape').remaining,old.remaining);
  v.setMode('system');
  v.click('page-tab',{place:'system',id:'daily-page'},'viewSystem');
  v.click('toggle-system',{id:'daily-system'},'viewSystem');
  v.click('cycle-progress',{id:'tape'},'viewSystem');
  assert.equal(inv.itemById(v.read(),'tape').remaining,'light');
  assert.equal(inv.itemById(v.read(),'tape').groupId,'daily-system');
  assert.match(v.node('ivSystemList').innerHTML,/edited from stock/);
  assert.match(v.node('ivSystemList').innerHTML,/iv-progress-dot s1/);
});
test('editing stock collections includes grouped and in-use records without changing SYSTEM placement',()=>{
  let state=fixture();
  state=inv.saveGroup(state,{name:'System set',primaryId:'notebook-a',memberIds:['tape']},null,'s');
  state=inv.setUsing(state,'notebook-b',true);
  state=inv.saveStockGroup(state,{name:'All held',memberIds:['notebook-a','notebook-b','tape']},null,'all-held');
  assert.deepEqual(inv.stockGroupItems(state,'all-held').map(i=>i.id).sort(),['notebook-a','notebook-b','tape']);
  assert.equal(inv.itemById(state,'notebook-a').groupId,'s');
  assert.equal(inv.itemById(state,'tape').groupId,'s');
  assert.equal(inv.itemById(state,'notebook-b').inUse,true);
  assert.equal(state.items.length,5);
  const v=workView(state,'stock');v.click('edit-group',{place:'stock',id:'all-held'},'viewInventory');
  assert.doesNotMatch(v.node('ivDialogRoot').innerHTML,/ivMemberPicker|ivMemberQuery|ivGroupPrimaryField/);
  v.node('ivGroupName').value='Renamed held';v.submit('ivGroupForm');
  assert.equal(inv.stockGroupById(v.read(),'all-held').name,'Renamed held');
  assert.deepEqual(inv.stockGroupItems(v.read(),'all-held').map(i=>i.id).sort(),['notebook-a','notebook-b','tape']);
  assert.deepEqual(v.read().items,state.items);
});
test('Doll, Fandom and Etc use the same complete physical holdings view, preserving their separate working views',()=>{
  const vm=require('node:vm');
  for(const module of ['techo','doll','fandom','etc']){
    const ctx=vm.createContext({PhysicalArchiveModule:module});
    for(const script of ['collection-catalog-model.js','techo-inventory-model.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',script),'utf8'),ctx);
    const M=ctx.TechoInventoryModel;assert.equal(M.STOCK_IS_HOLDINGS,true);assert.equal(M.STOCK_BUNDLES,module==='techo');
    let state=M.createItem(M.empty(),{name:'Idle',kind:'durable'},'idle');
    state=M.createItem(state,{name:'Active',inUse:true,kind:'durable'},'active');
    state=M.createItem(state,{name:'Grouped',kind:'durable'},'grouped');
    state=M.createItem(state,{name:'Retained',kind:'retained',remaining:'finished'},'retained');
    state=M.createItem(state,{name:'Used up',kind:'consumable',remaining:'finished'},'spent');
    state=M.saveGroup(state,{name:'Set',memberIds:['grouped']},null,'set');
    assert.deepEqual(Array.from(M.stockItems(state),x=>x.id).sort(),module==='techo'?['active','grouped','idle','retained','spent']:['active','grouped','idle','retained']);
    assert.deepEqual(Array.from(M.activeItems(state),x=>x.id),module==='techo'?[]:['active']);
    if(module==='techo')assert.ok(M.itemById(state,'active').groupId);
    assert.deepEqual(Array.from(M.members(state,'set'),x=>x.id),['grouped']);
    assert.equal(M.placement(M.itemById(state,'active')),'system');
    assert.equal(M.placement(M.itemById(state,'grouped')),'system');
    assert.equal(state.items.length,5,'a record stays unique across views');
    assert.equal(M.isPresent(M.itemById(state,'spent')),false);
    const page=readModulePage(module);
    const version=module==='techo'?'20261205-history-columns1':'20261205-choice-cleanup1';
    assert.ok(page.includes('techo-inventory-model.js?v='+version));
    assert.ok(page.includes('techo-inventory.js?v='+(module==='techo'?'20261206-rename-hover1':version)));
    assert.ok(page.includes('techo-inventory.css?v='+(module==='techo'?'20261205-stock-picker1':'20261205-use-progress1')));
  }
  function readModulePage(module){return fs.readFileSync(path.join(__dirname,'..',module==='doll'?'bjd.html':module+'.html'),'utf8');}
});

test('group layout has archive-specific defaults, persists per column, and preserves all held records',()=>{
  const vm=require('node:vm');
  for(const module of ['techo','doll','fandom','etc']){
    const ctx=vm.createContext({PhysicalArchiveModule:module});
    for(const script of ['collection-catalog-model.js','techo-inventory-model.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',script),'utf8'),ctx);
    const M=ctx.TechoInventoryModel,defaultLayout=module==='fandom'?'grid':'list';
    let state=M.createItem(M.empty(),{name:'Physical record',category:'Series'},'held');
    const stockId=M.itemById(state,'held').stockGroupId;
    assert.equal(M.stockGroupById(state,stockId).layout,defaultLayout);
    state=M.saveGroup(state,{name:'Set',memberIds:['held']},null,'collection');
    assert.equal(M.groupById(state,'collection').layout,defaultLayout);
    const before=JSON.stringify(state.items);
    state=M.saveStockGroup(state,{name:'Stock column',memberIds:['held'],layout:'grid'},stockId);
    state=M.saveGroup(state,{name:'Set',memberIds:['held'],layout:'list'},'collection');
    assert.equal(M.stockGroupById(state,stockId).layout,'grid');
    assert.equal(M.groupById(state,'collection').layout,'list');
    assert.equal(JSON.stringify(state.items),before,'layout never duplicates or moves the physical record');
    state=M.saveGroup(state,{name:'Renamed',memberIds:['held']},'collection');
    assert.equal(M.groupById(state,'collection').layout,'list','other edits preserve the chosen layout');
    const old=JSON.parse(JSON.stringify(state));
    for(const group of [...old.groups,...old.stockGroups])delete group.layout;
    const migrated=M.normalize(old);
    assert.equal(M.groupById(migrated,'collection').layout,defaultLayout);
    assert.equal(M.stockGroupById(migrated,stockId).layout,defaultLayout);
    assert.equal(JSON.stringify(M.normalize(migrated)),JSON.stringify(migrated));
  }
});
test('Edit changes each column between LIST and GRID without altering memberships or item details',()=>{
  let seed=fixture();
  seed=inv.saveStockGroup(seed,{name:'Four objects',memberIds:['notebook-a','notebook-b','tape','refill']},null,'stock-four');
  seed=inv.saveGroup(seed,{name:'Set',primaryId:'notebook-a',memberIds:['tape','refill']},null,'system-set');
  const v=workView(seed,'stock'),before=JSON.stringify(v.read().items);
  v.click('edit-group',{place:'stock',id:'stock-four'},'viewInventory');
  assert.deepEqual(Array.from(v.node('ivGroupLayoutTags').choices,choice=>choice.label),['LIST','GRID']);
  assert.equal(v.node('ivGroupLayout').value,'list');
  v.node('ivGroupLayout').value='grid';v.submit('ivGroupForm');
  assert.equal(inv.stockGroupById(v.read(),'stock-four').layout,'grid');
  assert.equal(inv.groupById(v.read(),'system-set').layout,'list');
  assert.equal(JSON.stringify(v.read().items),before);
  const stock=()=>v.node('ivStockList').innerHTML,system=()=>v.node('ivSystemList').innerHTML;
  assert.match(stock(),/class="se-bundle-items iv-photo-grid" data-iv-sort-layout="grid"/);
  assert.match(stock(),/iv-photo-main[^>]*data-id="tape"[^>]*title="mt 纸胶带"/);
  assert.doesNotMatch(stock(),/data-action="cycle-progress"/);
  v.click('edit-item',{id:'tape'},'viewInventory');assert.equal(v.node('ivItemName').value,'mt 纸胶带');
  v.click('close-item');
  v.setMode('system');v.click('edit-group',{place:'system',id:'system-set'},'viewSystem');
  v.node('ivGroupLayout').value='grid';v.submit('ivGroupForm');
  assert.match(system(),/<h3>PRIMARY<\/h3>[\s\S]*?iv-photo-grid/);
  assert.match(system(),/<h3>MEMBERS<\/h3>[\s\S]*?iv-photo-grid/);
  assert.match(system(),/data-action="cycle-progress" data-id="tape"/);
  assert.equal(JSON.stringify(v.read().items),before);
  v.setMode('stock');v.click('edit-group',{place:'stock',id:'stock-four'},'viewInventory');
  v.node('ivGroupLayout').value='list';v.submit('ivGroupForm');
  assert.match(stock(),/class="se-bundle-items se-item-list" data-iv-sort-scope="stock-items"/);
  assert.match(stock(),/mt 纸胶带/);
  assert.equal(inv.groupById(v.read(),'system-set').layout,'grid');
  assert.equal(JSON.stringify(v.read().items),before);
});
test('a photo grid supports horizontal and cross-row long-press sorting without changing the item records',()=>{
  let seed=fixture();
  seed=inv.saveStockGroup(seed,{name:'Grid',memberIds:['notebook-a','notebook-b','tape','refill'],layout:'grid'},null,'grid');
  const v=workView(seed,'stock'),spec={scope:'stock-items',groupId:'grid',pageId:inv.firstPage(seed,'stock')};
  const before=inv.sortKeys(v.read(),spec),count=v.read().items.length;
  let drag=v.drag(spec,before[0],'viewInventory',true);drag.move(110,180);drag.finish();
  assert.deepEqual(inv.sortKeys(v.read(),spec),[...before.slice(1),before[0]]);
  const order=inv.sortKeys(v.read(),spec);
  drag=v.drag(spec,order[1],'viewInventory',true);drag.move(20,0);drag.finish();
  assert.deepEqual(inv.sortKeys(v.read(),spec),[order[1],order[0],...order.slice(2)]);
  assert.equal(v.read().items.length,count);
  assert.equal(inv.itemById(v.read(),'tape').stockGroupId,'grid');
});

test('existing Fandom physical collections default to GRID and may individually switch back to LIST',()=>{
  const vm=require('node:vm'),ctx=vm.createContext({PhysicalArchiveModule:'fandom'});
  for(const script of ['collection-catalog-model.js','techo-inventory-model.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',script),'utf8'),ctx);
  const M=ctx.TechoInventoryModel;
  let state=M.createItem(M.empty(),{name:'Kitty pick',category:'Picks',image:'https://example.test/pick.png',note:'keep my note'},'pick');
  state=M.saveGroup(state,{name:'Picks',memberIds:['pick']},null,'picks');
  const legacy=JSON.parse(JSON.stringify(state));delete legacy.groups[0].layout;
  const v=workView(legacy,'system',null,M,ctx.CollectionCatalogModel);
  v.click('toggle-system',{id:'picks'},'viewSystem');
  assert.match(v.node('ivSystemList').innerHTML,/iv-photo-grid/);
  assert.match(v.node('ivSystemList').innerHTML,/src="https:\/\/example\.test\/pick\.png"/);
  assert.doesNotMatch(v.node('ivSystemList').innerHTML,/keep my note/);
  assert.equal(v.storage.writes,0,'default layout is a read-time projection');
  v.click('edit-item',{id:'pick'},'viewSystem');assert.equal(v.node('ivItemNote').value,'keep my note');v.click('close-item');
  v.click('edit-group',{place:'system',id:'picks'},'viewSystem');assert.equal(v.node('ivGroupLayout').value,'grid');
  v.node('ivGroupLayout').value='list';v.submit('ivGroupForm');
  assert.equal(M.groupById(v.read(),'picks').layout,'list');assert.match(v.node('ivSystemList').innerHTML,/keep my note/);
  assert.equal(M.stockItems(v.read()).length,1);
});

function bundledStock(layout='list'){
  let state=fixture();
  state=inv.saveStockGroup(state,{name:'Pen case',memberIds:['tape','notebook-a','notebook-b'],layout},null,'pens');
  state=inv.updateItem(state,'notebook-a',{stockBundle:'限定色',price:'500',image:'https://example.test/notebook.jpg',note:'keep this note'});
  state=inv.updateItem(state,'notebook-b',{stockBundle:'限定色',price:'300',inUse:true});
  state=inv.updateItem(state,'charm',{stockBundle:'限定色'});
  return state;
}
test('stock subgroups persist without duplicating records, and matching names in other collections are independent',()=>{
  const seed=bundledStock(),snapshot=JSON.stringify(seed),other=inv.itemById(seed,'charm').stockGroupId;
  assert.equal(JSON.stringify(inv.normalize(JSON.parse(snapshot))),snapshot);
  const blocks=inv.stockBlocks(seed,'pens');
  assert.deepEqual(blocks.map(block=>[block.bundle,block.items.map(item=>item.id)]),[['',['tape']],['限定色',['notebook-b','notebook-a']]]);
  assert.deepEqual(inv.stockBundleNames(seed,'pens'),['限定色']);
  assert.deepEqual(inv.collectionSpending(blocks[1].items,new Map()),{amount:800,known:2,unknown:0});
  const renamed=inv.renameStockBundle(seed,'pens','限定色','季节限定');
  assert.equal(inv.itemById(renamed,'notebook-a').stockBundle,'季节限定');
  assert.equal(inv.itemById(renamed,'notebook-b').stockBundle,'季节限定');
  assert.deepEqual(inv.stockBundleNames(renamed,other),['限定色']);
  assert.equal(inv.itemById(renamed,'notebook-a').image,'https://example.test/notebook.jpg');
  assert.equal(inv.itemById(renamed,'notebook-b').inUse,true);
  assert.equal(renamed.items.length,seed.items.length);
  const withAnother=inv.updateItem(renamed,'tape',{stockBundle:'常规'});
  assert.throws(()=>inv.renameStockBundle(withAnother,'pens','季节限定','常规'),/duplicate-stock-bundle/);
  const dissolved=inv.renameStockBundle(renamed,'pens','季节限定','');
  assert.deepEqual(inv.stockBundleNames(dissolved,'pens'),[]);
  assert.deepEqual(dissolved.items.map(item=>item.id),seed.items.map(item=>item.id));
  assert.equal(JSON.stringify(seed),snapshot,'all mutations preserve the original state');
});
test('changing stock collections, system assignments or use status preserves only the appropriate subgroup',()=>{
  let state=bundledStock();
  state=inv.saveStockGroup(state,{name:'Other',memberIds:[]},null,'other');
  state=inv.saveGroup(state,{name:'Daily',memberIds:['notebook-a']},null,'daily');
  state=inv.updateItem(state,'notebook-a',{note:'edited from SYSTEM'});
  assert.equal(inv.itemById(state,'notebook-a').stockBundle,'限定色');
  state=inv.setRemaining(state,'notebook-b','finished');
  assert.equal(inv.itemById(state,'notebook-b').stockBundle,'限定色');
  assert.deepEqual(inv.stockBlocks(state,'pens').find(block=>block.bundle).items.map(item=>item.id),['notebook-a']);
  assert.deepEqual(inv.sortKeys(state,{scope:'stock-bundle',groupId:'pens',bundle:'限定色'}),['notebook-a']);
  state=inv.setRemaining(state,'notebook-b','half');
  assert.equal(inv.stockBlocks(state,'pens').find(block=>block.bundle).items.length,2);
  state=inv.updateItem(state,'notebook-a',{stockGroupId:'other'});
  assert.equal(inv.itemById(state,'notebook-a').stockBundle,undefined,'a move does not carry a collection-local label into another column');
  assert.equal(inv.itemById(state,'notebook-a').groupId,'daily');
  state=inv.updateItem(state,'notebook-b',{stockGroupId:'other',stockBundle:'常规'});
  assert.equal(inv.itemById(state,'notebook-b').stockBundle,'常规');
  state=inv.saveStockGroup(state,{name:'Pen case',memberIds:['notebook-b','tape']},'pens');
  assert.equal(inv.itemById(state,'notebook-b').stockBundle,undefined);
  state=inv.createItem(state,{name:'Automatically assigned',category:'New pens',stockBundle:'Set A'},'new-pen');
  assert.equal(inv.itemById(inv.normalize(state),'new-pen').stockBundle,'Set A');
});
test('STOCK add/edit uses an optional typed group and existing group tags, and expanded groups can be renamed or removed',()=>{
  let seed=fixture();
  seed=inv.saveStockGroup(seed,{name:'Color pens',memberIds:['notebook-a','notebook-b']},null,'pens');
  const v=workView(seed,'stock'),html=()=>v.node('ivStockList').innerHTML;
  v.click('toggle-stock-group',{id:'pens'},'viewInventory');
  assert.doesNotMatch(html(),/toggle-stock-bundle/);
  v.click('edit-item',{id:'notebook-a'},'viewInventory');
  assert.equal(v.node('ivItemStockBundleField').hidden,false);
  assert.equal(v.node('ivItemStockBundle').value,'');
  v.node('ivItemStockBundle').value='Metallic & Limited';v.submit('ivItemForm');
  assert.equal(inv.itemById(v.read(),'notebook-a').stockBundle,'Metallic & Limited');
  assert.match(html(),/data-action="toggle-stock-bundle"[^>]*data-stock-bundle="Metallic &amp; Limited"[^>]*aria-expanded="true"/);
  assert.match(html(),/data-action="edit-item" data-id="notebook-a"/);
  v.click('edit-item',{id:'notebook-b'},'viewInventory');
  assert.deepEqual(Array.from(v.node('ivItemStockBundleTags').choices,x=>x.value),['','Metallic & Limited']);
  v.node('ivItemStockBundle').value='Metallic & Limited';v.submit('ivItemForm');
  v.click('add-item',{stockGroup:'pens',stockBundle:'Metallic & Limited'},'viewInventory');
  assert.equal(v.node('ivItemStockBundle').value,'Metallic & Limited');
  v.node('ivItemName').value='Silver';v.submit('ivItemForm');
  const id=v.read().items.find(item=>item.name==='Silver').id;
  assert.equal(inv.itemById(v.read(),id).stockGroupId,'pens');
  assert.equal(inv.itemById(v.read(),id).stockBundle,'Metallic & Limited');
  assert.match(html(),/Silver/);
  v.click('toggle-stock-bundle',{stockGroup:'pens',stockBundle:'Metallic & Limited'},'viewInventory');
  assert.doesNotMatch(html(),/data-id="notebook-a"/);
  v.click('toggle-stock-bundle',{stockGroup:'pens',stockBundle:'Metallic & Limited'},'viewInventory');
  v.click('edit-stock-bundle',{stockGroup:'pens',stockBundle:'Metallic & Limited'},'viewInventory');
  v.node('ivBundleName').value='Metallic';v.submit('ivBundleForm');
  assert.equal(inv.stockBundleMembers(v.read(),'pens','Metallic').length,3);
  assert.match(html(),/data-stock-bundle="Metallic"[^>]*aria-expanded="true"/);
  const count=v.read().items.length;
  v.click('edit-stock-bundle',{stockGroup:'pens',stockBundle:'Metallic'},'viewInventory');
  v.click('remove-stock-bundle');
  assert.equal(v.read().items.length,count);
  assert.equal(inv.stockBundleMembers(v.read(),'pens','Metallic').length,0);
  assert.match(html(),/Silver/);assert.doesNotMatch(html(),/toggle-stock-bundle/);
});
test('subgroup sorting and GRID rendering are independent of ungrouped stock and the SYSTEM view',()=>{
  const v=workView(bundledStock('grid'),'stock'),html=()=>v.node('ivStockList').innerHTML;
  const top={scope:'stock-blocks',groupId:'pens'},inner={scope:'stock-bundle',groupId:'pens',bundle:'限定色'};
  v.click('toggle-stock-group',{id:'pens'},'viewInventory');
  assert.match(html(),/data-iv-sort-layout="grid" data-iv-sort-scope="stock-blocks"/);
  v.click('toggle-stock-bundle',{stockGroup:'pens',stockBundle:'限定色'},'viewInventory');
  assert.match(html(),/data-iv-sort-layout="grid" data-iv-sort-scope="stock-bundle"[^>]*data-iv-sort-bundle="限定色"/);
  assert.match(html(),/iv-photo-main[^>]*data-id="notebook-a"/);
  assert.match(html(),/iv-photo-use[^>]*data-id="notebook-a"[^>]*><\/button><span class="se-row-price iv-stock-item-price"[^>]*>¥500<\/span>/);
  const itemsBefore=new Map(v.read().items.map(item=>[item.id,item]));
  const order=inv.sortKeys(v.read(),top);let drag=v.drag(top,order[0],'viewInventory');drag.move(500);drag.finish();
  assert.deepEqual(inv.sortKeys(v.read(),top),order.slice().reverse());
  const members=inv.sortKeys(v.read(),inner);drag=v.drag(inner,members[0],'viewInventory',true);drag.move(110,180);drag.finish();
  assert.deepEqual(inv.sortKeys(v.read(),inner),members.slice().reverse());
  for(const item of v.read().items)assert.deepEqual(item,itemsBefore.get(item.id));
  const systemView=workView(v.read(),'system');systemView.click('edit-item',{id:'notebook-b'},'viewSystem');
  assert.equal(systemView.node('ivItemStockBundleField').hidden,true);systemView.node('ivItemNote').value='Updated from SYSTEM';systemView.submit('ivItemForm');
  assert.equal(inv.itemById(systemView.read(),'notebook-b').stockBundle,'限定色');
});

function mirrorPens(existingPage=false){
  let state=inv.empty();
  state=inv.addPage(state,'stock','Pen','pen-stock');
  state=inv.setPageHeading(state,'stock','pen-stock','Color Pens');
  state=inv.createItem(state,{name:'黄色双头笔',kind:'consumable',category:'ペン',price:'400',image:'https://example.test/yellow.jpg'},'yellow');
  state=inv.createItem(state,{name:'银色双头笔',kind:'consumable',category:'ペン',price:'400'},'silver');
  state=inv.createItem(state,{name:'备用笔',kind:'consumable',category:'ペン',price:'300'},'spare');
  state=inv.saveStockGroup(state,{name:'ZIG CLEAN COLOR DOT',pageId:'pen-stock',image:'https://example.test/series.jpg',layout:'grid',memberIds:['yellow','silver','spare']},null,'zig');
  state=inv.updateItem(state,'yellow',{stockBundle:'双头系列'});
  if(existingPage){
    state=inv.addPage(state,'system','PEN','pen-system');
    state=inv.setPageHeading(state,'system','pen-system','In-use pens');
  }
  return state;
}

test('STOCK activation copies a missing matching page and column, with only the activated physical record',()=>{
  const seed=mirrorPens(),original=JSON.stringify(seed);
  let state=inv.setUsing(seed,'yellow',true);
  assert.equal(JSON.stringify(seed),original);
  const page=state.systemPages.find(page=>page.name==='Pen');
  assert.ok(page);assert.equal(page.heading,'Color Pens');assert.notEqual(page.id,'pen-stock');
  const item=inv.itemById(state,'yellow'),group=inv.groupById(state,item.groupId);
  assert.equal(item.systemPageId,page.id);
  assert.equal(item.systemPlacement,'stock');
  assert.equal(item.stockGroupId,'zig');assert.equal(item.stockBundle,'双头系列');
  assert.equal(group.name,'ZIG CLEAN COLOR DOT');assert.equal(group.pageId,page.id);
  assert.equal(group.image,'https://example.test/series.jpg');assert.equal(group.layout,'grid');
  assert.equal(group.primaryId,null);assert.equal(group.sourceStockGroupId,'zig');
  assert.deepEqual(inv.members(state,group.id).map(i=>i.id),['yellow']);
  assert.equal(inv.itemById(state,'silver').inUse,false);assert.equal(inv.itemById(state,'silver').groupId,null);
  assert.equal(inv.itemById(state,'spare').inUse,false);
  assert.deepEqual(inv.stockGroupItems(state,'zig').map(item=>item.id).sort(),['silver','spare','yellow']);
  assert.equal(inv.activeItems(state).length,0,'no fallback IN USE row');
  assert.equal(state.items.length,seed.items.length);
  assert.deepEqual(inv.normalize(JSON.parse(JSON.stringify(state))),state);
  state=inv.setUsing(state,'silver',true);
  assert.equal(state.systemPages.length,2);assert.equal(state.groups.length,1);
  assert.deepEqual(inv.members(state,group.id).map(i=>i.id).sort(),['silver','yellow']);
  assert.equal(inv.itemById(state,'spare').inUse,false);
});

test('existing same-named SYSTEM page and column are reused without rewriting their heading, cover, layout or members',()=>{
  let state=mirrorPens(true);
  state=inv.createItem(state,{name:'手动加入的笔',kind:'durable'},'manual');
  state=inv.saveGroup(state,{name:'zig clean color dot',pageId:'pen-system',image:'https://example.test/system.jpg',layout:'list',primaryId:'manual',memberIds:[]},null,'existing');
  state=inv.saveGroup(state,{name:'ZIG CLEAN COLOR DOT',pageId:inv.firstPage(state,'system'),memberIds:[]},null,'wrong-page');
  const pages=JSON.stringify(state.systemPages);
  state=inv.setUsing(state,'yellow',true);
  const group=inv.groupById(state,'existing');
  assert.equal(inv.itemById(state,'yellow').groupId,group.id);
  assert.equal(group.name,'zig clean color dot');assert.equal(group.image,'https://example.test/system.jpg');assert.equal(group.layout,'list');
  assert.equal(group.primaryId,'manual');assert.equal(JSON.stringify(state.systemPages),pages);
  assert.equal(inv.itemById(state,'yellow').systemPageId,'pen-system');
  assert.deepEqual(inv.members(state,'existing').map(item=>item.id).sort(),['manual','yellow']);
  assert.equal(inv.members(state,'wrong-page').length,0);
  assert.equal(state.groups.length,2);
});

test('later stock activation respects an existing mirror after its manual rename or move, and individual manual assignments win',()=>{
  let state=inv.setUsing(mirrorPens(true),'yellow',true);
  const original=inv.itemById(state,'yellow'),mirror=inv.groupById(state,original.groupId);
  state=inv.addPage(state,'system','Favorites','favorite-system');
  state=inv.saveGroup(state,{name:'日常色笔',pageId:'favorite-system',image:'https://example.test/custom.jpg',layout:'list',memberIds:['yellow']},mirror.id);
  state=inv.setUsing(state,'silver',true);
  assert.equal(state.groups.length,1);assert.equal(inv.groupById(state,mirror.id).name,'日常色笔');
  assert.equal(inv.itemById(state,'silver').groupId,mirror.id);
  assert.equal(inv.itemById(state,'silver').systemPageId,'favorite-system');
  assert.equal(inv.stockGroupById(state,'zig').name,'ZIG CLEAN COLOR DOT');
  state=inv.saveGroup(state,{name:'手账专用',pageId:'favorite-system',memberIds:['yellow']},null,'custom');
  assert.equal(inv.itemById(state,'yellow').systemPlacement,'manual');
  state=inv.saveStockGroup(state,{name:'Another brand',pageId:'pen-stock',memberIds:['yellow']},null,'other-brand');
  state=inv.updateItem(state,'yellow',{note:'在组合里使用'});
  assert.equal(inv.itemById(state,'yellow').groupId,'custom');
  state=inv.removeGroup(state,'custom');
  assert.equal(inv.itemById(state,'yellow').groupId,null);
  assert.equal(inv.itemById(state,'yellow').inUse,false);
  assert.equal(inv.activeItems(state).length,0);
  state=inv.setUsing(state,'yellow',true);
  const placed=inv.itemById(state,'yellow');
  assert.equal(inv.groupById(state,placed.groupId).sourceStockGroupId,'other-brand');
  assert.equal(placed.systemPageId,'pen-system');
  assert.equal(placed.stockGroupId,'other-brand');
  assert.equal(state.groups.length,2);
});

test('old standalone use is projected into a real SYSTEM column without writes, and completion remains available for history',()=>{
  const legacy=mirrorPens(true);
  inv.itemById(legacy,'spare').inUse=true;
  const before=JSON.stringify(legacy);
  let state=inv.normalize(legacy);
  assert.equal(JSON.stringify(legacy),before);
  assert.deepEqual(inv.normalize(JSON.parse(before)),state);
  const group=inv.groupById(state,inv.itemById(state,'spare').groupId);
  assert.ok(group);assert.equal(group.sourceStockGroupId,'zig');
  const v=workView(legacy,'system');
  assert.equal(v.storage.writes,0);
  v.click('page-tab',{place:'system',id:'pen-system'},'viewSystem');
  v.click('toggle-system',{id:group.id},'viewSystem');
  assert.match(v.node('ivSystemList').innerHTML,/备用笔/);
  assert.doesNotMatch(v.node('ivSystemList').innerHTML,/IN USE/);
  assert.equal(v.storage.writes,0);
  state=inv.updateItem(state,'spare',{note:'旧记录'});
  assert.equal(inv.itemById(state,'spare').groupId,group.id);
  state=inv.setUsing(state,'yellow',true);
  const active=inv.itemById(state,'yellow');
  state=inv.setRemaining(state,'yellow','finished',{date:'2026-12-01'});
  assert.equal(inv.itemById(state,'yellow').groupId,null);
  assert.equal(inv.itemById(state,'yellow').inUse,false);
  assert.equal(inv.stockItems(state).some(item=>item.id==='yellow'),true);
  assert.equal(state.history[0].groupId,active.groupId);
  assert.equal(state.history[0].completedId,'yellow');
});

test('STOCK grid and edit dialog can activate into the matching SYSTEM and stop use without losing the item',()=>{
  const seed=inv.addPage(mirrorPens(true),'system','Desk','desk'),v=workView(seed,'system');
  const stock=()=>v.node('ivStockList').innerHTML,system=()=>v.node('ivSystemList').innerHTML;
  v.window.TechoInventoryPage.refresh();
  assert.equal(v.node('ivSystemHeading').textContent,'Desk');
  v.setMode('stock');
  v.click('page-tab',{place:'stock',id:'pen-stock'},'viewInventory');
  v.click('toggle-stock-group',{id:'zig'},'viewInventory');
  v.click('toggle-stock-bundle',{stockGroup:'zig',stockBundle:'双头系列'},'viewInventory');
  v.click('toggle-use',{id:'yellow'},'viewInventory');
  const first=v.read(),groupId=inv.itemById(first,'yellow').groupId;
  assert.ok(groupId);assert.equal(v.node('ivStockHeading').textContent,'Color Pens');
  v.setMode('system');v.window.TechoInventoryPage.refresh();
  assert.equal(v.node('ivSystemHeading').textContent,'Desk','activation from STOCK leaves the last SYSTEM page selected');
  v.click('page-tab',{place:'system',id:'pen-system'},'viewSystem');
  assert.match(system(),/黄色双头笔/);assert.doesNotMatch(system(),/银色双头笔|备用笔/);
  assert.match(stock(),/data-action="toggle-use" data-id="yellow" aria-pressed="true"/);
  v.setMode('stock');
  v.click('toggle-use',{id:'yellow'},'viewInventory');
  assert.equal(inv.itemById(v.read(),'yellow').groupId,null);
  assert.equal(inv.itemById(v.read(),'yellow').inUse,false);
  assert.doesNotMatch(system(),/黄色双头笔/);
  assert.match(stock(),/黄色双头笔/);
  v.click('edit-item',{id:'yellow'},'viewInventory');
  v.node('ivItemUse').value='using';v.change('ivItemUse');
  assert.equal(v.node('ivItemSystemPageField').hidden,true);
  v.submit('ivItemForm');
  assert.equal(inv.itemById(v.read(),'yellow').groupId,groupId);
  assert.equal(v.read().groups.length,1);
  v.click('edit-item',{id:'yellow'},'viewInventory');
  assert.equal(v.node('ivItemUseField').hidden,false);
  v.node('ivItemUse').value='idle';v.change('ivItemUse');v.submit('ivItemForm');
  assert.equal(inv.itemById(v.read(),'yellow').groupId,null);assert.equal(v.read().items.length,seed.items.length);
  v.click('add-item',{stockGroup:'zig'},'viewInventory');
  v.node('ivItemName').value='新到手的笔';v.node('ivItemUse').value='using';v.change('ivItemUse');v.submit('ivItemForm');
  const newItem=v.read().items.find(item=>item.name==='新到手的笔');
  assert.equal(newItem.groupId,groupId);assert.equal(newItem.stockGroupId,'zig');
  assert.equal(newItem.systemPageId,'pen-system');
  const refreshed=workView(v.read(),'system',v.window.sessionStorage);
  assert.equal(refreshed.node('ivSystemHeading').textContent,'In-use pens');
});

test('automatic STOCK-to-SYSTEM mirroring is enabled only in Techo',()=>{
  const vm=require('node:vm');
  for(const module of ['doll','fandom','etc','life']){
    const ctx=vm.createContext({PhysicalArchiveModule:module});
    for(const script of ['collection-catalog-model.js','techo-inventory-model.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',script),'utf8'),ctx);
    const M=ctx.TechoInventoryModel;
    const state=M.createItem(M.empty(),{name:'Record',category:'Pen'},'item');
    const next=M.setUsing(state,'item',true);
    assert.equal(M.MIRROR_STOCK_SYSTEM,false);
    assert.equal(next.groups.length,0);
    assert.equal(next.systemPages.length,1);
    assert.equal(M.itemById(next,'item').inUse,module!=='life');
  }
});

test('a deliberate SYSTEM page assignment is respected without redirecting future stock activation',()=>{
  let state=mirrorPens(true);
  state=inv.addPage(state,'system','Desk','desk');
  state=inv.updateItem(state,'yellow',{inUse:true,systemPageId:'desk'});
  const chosen=inv.itemById(state,'yellow'),chosenGroup=inv.groupById(state,chosen.groupId);
  assert.equal(chosenGroup.pageId,'desk');assert.equal(chosenGroup.name,'ZIG CLEAN COLOR DOT');
  state=inv.setUsing(state,'silver',true);
  const automatic=inv.itemById(state,'silver');
  assert.equal(automatic.systemPageId,'pen-system');assert.notEqual(automatic.groupId,chosen.groupId);
  assert.equal(inv.itemById(state,'yellow').groupId,chosen.groupId);
  assert.equal(inv.activeItems(state).length,0);
});

test('removing an active member through SYSTEM edit or dissolving a column leaves a held idle record, never an IN USE fallback',()=>{
  let seed=mirrorPens(true);seed=inv.setUsing(seed,'yellow',true);seed=inv.setUsing(seed,'silver',true);
  const v=workView(seed,'system'),groupId=inv.itemById(seed,'yellow').groupId;
  v.click('page-tab',{place:'system',id:'pen-system'},'viewSystem');
  v.click('toggle-system',{id:groupId},'viewSystem');
  v.click('edit-item',{id:'yellow'},'viewSystem');
  assert.ok(v.node('ivItemGroupTags').choices.every(choice=>choice.value));
  v.node('ivItemUse').value='idle';v.change('ivItemUse');
  assert.equal(v.node('ivItemUse').value,'idle');
  assert.equal(v.node('ivItemGroupSummary').textContent,'');
  v.submit('ivItemForm');
  let state=v.read();assert.equal(inv.itemById(state,'yellow').groupId,null);assert.equal(inv.itemById(state,'yellow').inUse,false);
  assert.deepEqual(inv.members(state,groupId).map(item=>item.id),['silver']);
  v.setMode('system');
  v.click('edit-group',{id:groupId},'viewSystem');v.click('delete-group');
  state=v.read();assert.equal(state.groups.length,0);
  assert.equal(inv.itemById(state,'silver').inUse,false);assert.equal(inv.itemById(state,'silver').groupId,null);
  assert.equal(state.items.length,seed.items.length);assert.equal(inv.stockItems(state).length,seed.items.length);
  assert.doesNotMatch(v.node('ivSystemList').innerHTML,/IN USE/);
  assert.deepEqual(inv.normalize(state),state);
});

test('the folded STOCK column picker offers real columns and a move preserves the usage ring and legacy metadata',()=>{
  let seed=mirrorPens(true);
  seed=inv.updateItem(seed,'yellow',{remaining:'half',category:'legacy-meta'});
  seed=inv.addPage(seed,'stock','Other','other-stock');
  seed=inv.saveStockGroup(seed,{name:'Desk supplies',pageId:'other-stock'},null,'desk-supplies');
  seed=inv.createItem(seed,{name:'Legacy pen',stockPageId:'other-stock',stockGroupId:null,stockBundle:'Spare pens'},'legacy-pen');
  const legacyGroup=inv.itemById(seed,'legacy-pen').stockGroupId;
  const v=workView(seed,'stock');
  v.click('edit-item',{id:'yellow'},'viewInventory');
  assert.doesNotMatch(v.node('ivDialogRoot').innerHTML,/ivItemRemainingField|ivDraftProgress|id="ivItemCategory/);
  assert.match(v.node('ivDialogRoot').innerHTML,/<details[^>]*id="ivItemStockGroupDetails"[^>]*>.*<div class="techo-tags" id="ivItemStockGroupTags"/s);
  assert.equal(v.node('ivItemStockGroupDetails').open,false);
  assert.equal(v.node('ivItemStockGroupSummary').textContent,'ZIG CLEAN COLOR DOT');
  v.node('ivItemStockPage').value='other-stock';v.change('ivItemStockPage');
  assert.deepEqual(Array.from(v.node('ivItemStockGroupTags').choices,choice=>choice.value),['desk-supplies']);
  v.node('ivItemNote').value='updated';v.submit('ivItemForm');
  assert.equal(v.storage.writes,0);
  assert.equal(v.node('ivItemStockGroupDetails').open,true);
  assert.equal(v.node('ivItemMessage').dataset.message,'chooseStockGroup');
  v.node('ivItemStockGroup').value='desk-supplies';v.change('ivItemStockGroup');
  assert.equal(v.node('ivItemStockGroupSummary').textContent,'Desk supplies');
  v.submit('ivItemForm');
  let item=inv.itemById(v.read(),'yellow'),group=inv.stockGroupById(v.read(),item.stockGroupId);
  assert.equal(item.category,'legacy-meta');assert.equal(item.remaining,'half');
  assert.equal(group.pageId,'other-stock');assert.equal(group.name,'Desk supplies');
  assert.doesNotMatch(v.node('ivStockList').innerHTML,/iv-progress-dot|legacy-meta/);
  v.click('cycle-progress',{id:'yellow'},'viewInventory');
  item=inv.itemById(v.read(),'yellow');assert.equal(item.remaining,'half');
  v.click('toggle-use',{id:'yellow'},'viewInventory');
  v.setMode('system');assert.match(v.node('ivSystemList').innerHTML,/iv-progress-dot s2/);
  v.click('cycle-progress',{id:'yellow'},'viewSystem');
  assert.equal(inv.itemById(v.read(),'yellow').remaining,'low');
  v.setMode('stock');v.click('edit-item',{id:'yellow'},'viewInventory');v.submit('ivItemForm');
  assert.equal(inv.itemById(v.read(),'yellow').remaining,'low');
  v.click('edit-item',{id:'legacy-pen'},'viewInventory');
  assert.equal(v.node('ivItemStockGroupDetails').open,false);
  assert.equal(v.node('ivItemStockGroupSummary').textContent,'');
  assert.deepEqual(Array.from(v.node('ivItemStockGroupTags').choices,choice=>choice.value),['desk-supplies']);
  v.node('ivItemNote').value='Edited legacy record';v.submit('ivItemForm');
  assert.equal(inv.itemById(v.read(),'legacy-pen').stockGroupId,legacyGroup);
  assert.equal(inv.itemById(v.read(),'legacy-pen').stockBundle,'Spare pens');
});


test('legacy completed members return to STOCK deterministically without inventing a historical date or replacing prior logs',()=>{
  let raw=fixture();
  raw=inv.updateItem(raw,'notebook-a',{kind:'retained',remaining:'low'});
  raw=inv.saveGroup(raw,{name:'Old composition',primaryId:'notebook-a',memberIds:['tape']},null,'old-composition');
  inv.itemById(raw,'notebook-a').remaining='finished';inv.itemById(raw,'tape').remaining='finished';
  const snapshot=JSON.stringify(raw);
  let migrated=inv.normalize(raw);
  assert.equal(JSON.stringify(raw),snapshot,'read projection never writes source');
  assert.deepEqual(inv.normalize(JSON.parse(snapshot)),migrated);
  assert.deepEqual(inv.members(migrated,'old-composition'),[]);
  assert.equal(inv.systemsInPage(migrated,inv.firstPage(migrated,'system')).length,0);
  assert.equal(inv.stockItems(migrated).length,raw.items.length);
  assert.equal(migrated.history.length,2);
  assert.ok(migrated.history.every(entry=>entry.date===''&&entry.unknownDate&&entry.items.length===2));
  assert.deepEqual(inv.normalize(migrated),migrated);
  const oldEntry={...migrated.history.find(entry=>entry.completedId==='notebook-a'),date:'2026-11-28',id:'manual-record'};
  delete oldEntry.autoCompletion;delete oldEntry.unknownDate;
  raw.history=[oldEntry];
  migrated=inv.normalize(raw);
  assert.equal(migrated.history.length,2);
  assert.deepEqual(inv.historyById(migrated,'manual-record'),oldEntry);
  migrated=inv.restoreCompletion(migrated,'notebook-a');
  assert.equal(inv.itemById(migrated,'notebook-a').remaining,'new');
  assert.equal(inv.itemById(migrated,'notebook-a').groupId,'old-composition');
  assert.equal(inv.groupById(migrated,'old-composition').primaryId,'notebook-a');
  assert.deepEqual(inv.historyById(migrated,'manual-record'),oldEntry,'undo never removes a manually recorded history');
});

test('a completed grid item leaves the active STOCK column and can be restored from its history',()=>{
  let seed=mirrorPens(true);
  seed=inv.setRemaining(seed,'yellow','low');seed=inv.setUsing(seed,'yellow',true);
  const groupId=inv.itemById(seed,'yellow').groupId;
  const v=workView(seed,'system');
  v.click('page-tab',{place:'system',id:'pen-system'},'viewSystem');
  v.click('toggle-system',{id:groupId},'viewSystem');
  assert.match(v.node('ivSystemList').innerHTML,/data-action="cycle-progress" data-id="yellow"/);
  v.click('cycle-progress',{id:'yellow'},'viewSystem');
  assert.doesNotMatch(v.node('ivSystemList').innerHTML,/data-action="cycle-progress" data-id="yellow"|USED UP/);
  assert.equal(inv.systemsInPage(v.read(),'pen-system').length,0);
  v.setMode('stock');
  v.click('toggle-stock-group',{id:'zig'},'viewInventory');
  assert.doesNotMatch(v.node('ivStockList').innerHTML,/黄色双头笔|toggle-stock-bundle/);
  openStockHistory(v,'yellow');
  assert.match(v.node('ivStockList').innerHTML,/iv-item-row is-consumed/);
  assert.match(v.node('ivStockList').innerHTML,/data-action="restore-completion" data-id="yellow"/);
  assert.doesNotMatch(v.node('ivStockList').innerHTML,/iv-progress-dot|data-action="cycle-progress"/);
  assert.equal(inv.itemById(v.read(),'yellow').stockGroupId,'zig');
  assert.equal(inv.itemById(v.read(),'yellow').stockBundle,'双头系列');
  v.click('restore-completion',{id:'yellow'},'viewInventory');
  assert.equal(inv.itemById(v.read(),'yellow').remaining,'new');
  assert.equal(inv.itemById(v.read(),'yellow').groupId,groupId);
  assert.equal(v.read().items.length,seed.items.length);
  v.setMode('system');assert.match(v.node('ivSystemList').innerHTML,/iv-progress-dot s0/);
});

test('STOCK and SYSTEM remember their selected page across switches, reordering and a new browser tab',()=>{
  let seed=inv.addPage(fixture(),'stock','Right Stock','right-stock');
  seed=inv.addPage(seed,'system','Right System','right-system');
  for(const place of ['stock','system']){
    const v=workView(seed,place),first=inv.firstPage(seed,place),last='right-'+place;
    const surface=place==='stock'?'viewInventory':'viewSystem',heading=()=>v.node(place==='stock'?'ivStockHeading':'ivSystemHeading').textContent;
    const pageHeading=id=>inv.pageById(seed,place,id).heading;
    assert.equal(heading(),pageHeading(last));
    v.click('page-tab',{place,id:first},surface);v.window.TechoInventoryPage.refresh();
    assert.equal(heading(),pageHeading(first));
    v.setMode('events');v.window.TechoInventoryPage.refresh();
    v.setMode(place);v.window.TechoInventoryPage.refresh();
    assert.equal(heading(),pageHeading(first));
    v.click('page-tab',{place,id:last},surface);
    const drag=v.dragPage(place,last);drag.move(-50);drag.finish();
    assert.equal(inv.pages(v.read(),place).at(-1).id,first);
    assert.equal(heading(),pageHeading(last));
    const writes=v.storage.writes;
    v.window.TechoInventoryPage.refresh();
    const reopened=workView(v.read(),place,null,inv,null,v.storage);
    assert.equal(reopened.node(place==='stock'?'ivStockHeading':'ivSystemHeading').textContent,pageHeading(last));
    assert.equal(v.storage.writes,writes);
  }
});

test('STOCK, HISTORY and SYSTEM restore open columns, bundles and entries on reload',()=>{
  let seed=mirrorPens(true);
  seed=inv.updateItem(seed,'silver',{stockBundle:'双头系列'});
  seed=inv.setUsing(seed,'yellow',true);
  seed=inv.setRemaining(seed,'yellow','finished',{date:'2026-12-05'});
  seed=inv.setUsing(seed,'silver',true);
  const systemId=inv.itemById(seed,'silver').groupId,historyId=seed.history[0].id;
  const first=workView(seed,'stock');
  first.click('toggle-stock-group',{id:'zig'},'viewInventory');
  first.click('toggle-stock-bundle',{stockGroup:'zig',stockBundle:'双头系列'},'viewInventory');
  openStockHistory(first,'yellow');
  first.click('toggle-history-entry',{id:historyId},'viewInventory');
  first.setMode('system');first.click('toggle-system',{id:systemId},'viewSystem');
  assert.equal(first.storage.writes,0);

  const reloaded=workView(inv.empty(),'stock',first.window.sessionStorage,inv,null,null,{whenReady:()=>new Promise(()=>{})});
  reloaded.storage.data.set(inv.KEY,JSON.stringify(seed));reloaded.emitGlobal('liminal-cloud-ready');
  const stock=()=>reloaded.node('ivStockList').innerHTML;
  assert.match(stock().split('class="iv-history-section"')[0],/银色双头笔/);
  assert.match(stock().split('class="iv-history-section"')[1],/iv-progress-static/);
  assert.match(reloaded.node('ivSystemList').innerHTML,/银色双头笔/);
  reloaded.click('toggle-stock-bundle',{stockGroup:'zig',stockBundle:'双头系列'},'viewInventory');
  assert.equal(reloaded.window.TechoInventoryPage.back(),true);
  reloaded.setMode('system');reloaded.click('toggle-system',{id:systemId},'viewSystem');

  const newTab=workView(seed,'stock',null,inv,null,reloaded.storage);
  const [upper,history]=newTab.node('ivStockList').innerHTML.split('class="iv-history-section"');
  assert.match(upper,/data-stock-bundle="双头系列" aria-expanded="false"/);
  assert.doesNotMatch(upper,/银色双头笔/);
  assert.match(history,/黄色双头笔/);assert.doesNotMatch(history,/iv-progress-static/);
  assert.doesNotMatch(newTab.node('ivSystemList').innerHTML,/银色双头笔/);
  assert.equal(reloaded.storage.writes,0);
});

test('a fresh blank-space tap closes STOCK and SYSTEM page arrangement without writing or switching pages',()=>{
  let seed=fixture();
  seed=inv.addPage(seed,'stock','Second stock','stock-second');
  seed=inv.addPage(seed,'system','Second system','system-second');
  for(const place of ['stock','system']){
    const v=workView(seed,place),p=place==='stock'?'ivStock':'ivSystem',surface=place==='stock'?'viewInventory':'viewSystem',second=place+'-second';
    v.click('page-tab',{place,id:second},surface);
    const heading=v.node(p+'Heading').textContent;
    assert.equal(heading,inv.pageById(seed,place,second).heading);
    const drag=v.dragPage(place,second);drag.move(-50);drag.finish();
    assert.deepEqual(inv.pages(v.read(),place).map(page=>page.id),[second,inv.firstPage(seed,place)]);
    assert.equal(v.node(p+'Tabs').classList.contains('arranging'),true);
    const snapshot=JSON.stringify(v.read()),writes=v.storage.writes;
    const blank={target:{closest:()=>null},button:0,pointerId:3,preventDefault(){}};
    v.emitGlobal('click',blank);
    assert.equal(v.node(p+'Tabs').classList.contains('arranging'),true,'the drag release click is not a confirmation');
    v.emitGlobal('pointerdown',blank);v.emitGlobal('click',blank);
    assert.equal(v.node(p+'Tabs').classList.contains('arranging'),false);
    assert.equal(JSON.stringify(v.read()),snapshot);
    assert.equal(v.storage.writes,writes);
    assert.equal(v.node(p+'Heading').textContent,heading);
    v.dragPage(place,second).finish();
    const deleteButton={...blank,target:{closest:()=>({dataset:{action:'delete-page',place,id:second}})}};
    v.emitGlobal('pointerdown',deleteButton);
    assert.equal(v.node(p+'Tabs').classList.contains('arranging'),true,'the delete control must remain available');
    v.emitGlobal('pointerdown',blank);
    assert.equal(v.node(p+'Tabs').classList.contains('arranging'),false);
    assert.equal(v.storage.writes,writes);
  }
});

test('SYSTEM summaries average the five progress levels, including completed members returned to STOCK',()=>{
  let seed=inv.empty();
  for(const [id,kind,price] of [['pen','consumable','300'],['book','retained','600'],['clip','durable',''],['free','durable','free'],['other','consumable','700']]){
    seed=inv.createItem(seed,{name:id,kind,category:'Stationery',price},id);
  }
  seed=inv.saveGroup(seed,{name:'Daily tools',primaryId:'clip',memberIds:['pen','book','free']},null,'daily');
  seed=inv.saveGroup(seed,{name:'Other group',memberIds:['other']},null,'other-group');
  seed=inv.setRemaining(seed,'other','finished',{date:'2026-12-01'});
  assert.equal(inv.groupUsagePercent(seed,'daily'),0);
  const v=workView(seed,'system');
  const summary=()=>v.node('ivSystemList').innerHTML.match(/class="se-event-spend iv-system-progress"[^>]*>(\d+)%<\/span>/)?.[1];
  const stock=()=>v.node('ivStockList').innerHTML;
  const upper=()=>stock().split('class="iv-history-section"')[0];
  assert.equal(summary(),'0');
  assert.doesNotMatch(v.node('ivSystemList').innerHTML,/>¥/);
  assert.match(upper(),/>¥900\+<\/span>/);
  v.click('toggle-system',{id:'daily'},'viewSystem');
  for(const percent of [13,25,38,50]){
    v.click('cycle-progress',{id:'pen'},'viewSystem');
    assert.equal(summary(),String(percent));
  }
  let data=v.read();
  assert.equal(inv.itemById(data,'pen').groupId,null);
  assert.equal(inv.itemById(data,'pen').completedGroupId,'daily');
  assert.equal(inv.groupUsagePercent(inv.normalize(JSON.parse(JSON.stringify(data))),'daily'),50);
  assert.doesNotMatch(v.node('ivSystemList').innerHTML,/data-action="cycle-progress" data-id="pen"/);
  assert.match(upper(),/>¥600\+<\/span>/);
  for(const percent of [63,75,88,100]){
    v.click('cycle-progress',{id:'book'},'viewSystem');
    assert.equal(summary(),String(percent));
  }
  data=v.read();
  assert.equal(inv.groupUsagePercent(data,'daily'),100);
  assert.equal(inv.itemById(data,'book').groupId,null);
  assert.equal(inv.groupUsagePercent(data,'other-group'),100);
  assert.doesNotMatch(v.node('ivSystemList').innerHTML,/data-action="cycle-progress" data-id="book"/);
  v.setMode('stock');openStockHistory(v,'pen');
  assert.match(stock().split('class="iv-history-section"')[1],/>¥1,600<\/span>/);
  v.click('restore-completion',{id:'pen'},'viewInventory');
  v.setMode('system');assert.equal(summary(),'50');
  assert.equal(inv.itemById(v.read(),'pen').remaining,'new');
  assert.equal(inv.itemById(v.read(),'pen').groupId,'daily');
  assert.equal(v.read().items.length,seed.items.length);
  assert.match(upper(),/>¥300\+<\/span>/);
});

test('SYSTEM includes priced holdings and reserves 0%/100% for exact endpoints',()=>{
  let seed=inv.empty();
  seed=inv.createItem(seed,{name:'Binder',kind:'durable',price:'5000'},'binder');
  seed=inv.saveGroup(seed,{name:'Binder set',memberIds:['binder']},null,'binder-set');
  assert.equal(inv.groupUsagePercent(seed,'binder-set'),0);
  const v=workView(seed,'system');
  assert.match(v.node('ivSystemList').innerHTML,/Binder set/);
  assert.match(v.node('ivSystemList').innerHTML,/iv-system-progress[^>]*>0%/);
  assert.doesNotMatch(v.node('ivSystemList').innerHTML,/>¥/);
  const many=Array.from({length:100},(_,i)=>({id:'pen-'+i,kind:'consumable',groupId:'pens',remaining:'new'}));
  assert.equal(inv.groupUsagePercent({items:many},'pens'),0);
  many[0].remaining='light';assert.equal(inv.groupUsagePercent({items:many},'pens'),1);
  for(const item of many){item.remaining='finished';item.groupId=null;item.completedGroupId='pens';}
  assert.equal(inv.groupUsagePercent({items:many},'pens'),100);
  many[0].remaining='low';many[0].groupId='pens';assert.equal(inv.groupUsagePercent({items:many},'pens'),99);
});

test('usage value uses the five consumption levels or ¥20 per use and keeps fully used value in SYSTEM',()=>{
  const {usageProgress}=inv;
  assert.deepEqual(usageProgress({kind:'consumable',remaining:'light',price:'50'}),{ratio:.25,percent:25,usedYen:13,leftYen:37,units:null});
  assert.deepEqual(usageProgress({kind:'counted',useCount:3,price:''}),{ratio:null,percent:null,usedYen:60,leftYen:null,units:3});
  assert.deepEqual(usageProgress({kind:'durable',heldDays:3,price:'free'}),{ratio:null,percent:null,usedYen:0,leftYen:0,units:3});
  let seed=inv.createItem(inv.empty(),{name:'Stamp',kind:'counted',price:'790',useCount:39},'stamp');
  seed=inv.saveGroup(seed,{name:'Daily',memberIds:['stamp']},null,'daily');
  assert.equal(inv.groupUsagePercent(seed,'daily',new Map([['stamp','780円']])),100);
  assert.equal(inv.groupUsagePercent(seed,'daily'),99);
  const updated=inv.updateItem(seed,'stamp',{useCount:41});
  const stamp=inv.itemById(inv.normalize(JSON.parse(JSON.stringify(updated))),'stamp');
  assert.deepEqual(usageProgress(stamp),{ratio:1,percent:100,usedYen:790,leftYen:0,units:41});
  assert.equal(stamp.groupId,'daily');assert.equal(inv.isFinished(stamp),false);assert.equal(updated.history.length,0);
});

test('holding days follow Japan 04:00 and carry only elapsed in-use periods across pauses and edits',()=>{
  assert.equal(inv.workingDate(Date.parse('2026-12-04T18:59:59Z')),'2026-12-04');
  assert.equal(inv.workingDate(Date.parse('2026-12-04T19:00:00Z')),'2026-12-05');
  let seed=inv.createItem(inv.empty(),{name:'Cover',kind:'durable',price:'12000',inUse:true},'cover','2026-12-05');
  const item=()=>inv.itemById(seed,'cover');
  assert.equal(inv.holdingDays(item(),'2026-12-05'),0);
  assert.equal(inv.holdingDays(item(),'2026-12-15'),10);
  seed=inv.setUsing(seed,'cover',false,'2026-12-15');
  assert.equal(item().heldSince,undefined);
  assert.equal(inv.holdingDays(item(),'2026-12-25'),10);
  seed=inv.setUsing(seed,'cover',true,'2026-12-25');
  seed=inv.setUsing(seed,'cover',false,'2026-12-25');
  seed=inv.setUsing(seed,'cover',true,'2026-12-25');
  assert.deepEqual(inv.usageProgress(item(),undefined,'2026-12-30'),{ratio:.025,percent:3,usedYen:300,leftYen:11700,units:15});
  seed=inv.updateItem(seed,'cover',{totalHeldDays:600},{date:'2026-12-30'});
  assert.equal(inv.usageProgress(item(),undefined,'2026-12-31').percent,100);
  assert.equal(inv.holdingDays(item(),'2026-12-31'),601);
  assert.ok(item().groupId);assert.equal(inv.isUsing(item()),true);assert.equal(inv.isFinished(item()),false);
  const old=JSON.parse(JSON.stringify(seed));
  delete old.items[0].heldDays;delete old.items[0].heldSince;
  const v=workView(old);
  assert.equal(v.storage.writes,0);
  assert.equal(inv.holdingDays(inv.itemById(v.read(),'cover'),'2026-12-31'),0);
});

test('the item editor folds combinations, previews deductions, and saves counted or paused use',()=>{
  let seed=inv.createItem(inv.empty(),{name:'Stamp',kind:'counted',useCount:1,price:'60'},'stamp');
  seed=inv.createItem(seed,{name:'Cover',kind:'durable',heldDays:1,price:'1000'},'cover');
  seed=inv.saveGroup(seed,{name:'Daily set',memberIds:['stamp','cover']},null,'daily');
  seed=inv.saveGroup(seed,{name:'Another set',memberIds:[]},null,'another');
  const v=workView(seed),node=v.node;
  assert.match(node('ivDialogRoot').innerHTML,/<details[^>]*id="ivItemGroupDetails"[^>]*>.*<div class="techo-tags" id="ivItemGroupTags"/s);
  v.click('edit-item',{id:'stamp'},'viewSystem');
  assert.equal(node('ivItemGroupDetails').open,false);
  assert.equal(node('ivItemGroupSummary').textContent,'Daily set');
  assert.deepEqual(Array.from(node('ivItemGroupTags').choices,choice=>choice.value).sort(),['another','daily']);
  assert.match(node('ivValueAmounts').innerHTML,/33%.*已用 ¥20.*折算后 ¥40/);
  node('ivItemGroupDetails').open=true;node('ivItemGroup').value='another';v.change('ivItemGroup');
  assert.equal(node('ivItemGroupSummary').textContent,'Another set');
  node('ivItemGroup').value='daily';v.change('ivItemGroup');
  v.click('add-draft-use');
  assert.match(node('ivValueAmounts').innerHTML,/67%.*已用 ¥40.*折算后 ¥20/);
  v.submit('ivItemForm');
  v.click('record-use',{id:'stamp'},'viewSystem');
  assert.equal(inv.itemById(v.read(),'stamp').useCount,3);
  assert.match(node('ivSystemList').innerHTML,/Stamp · 记一次使用 · 使用次数 3 · 100%/);
  v.click('edit-item',{id:'cover'},'viewSystem');
  assert.equal(node('ivItemGroupDetails').open,false);
  assert.equal(node('ivItemUseField').hidden,false);
  node('ivItemUse').value='idle';v.change('ivItemUse');v.submit('ivItemForm');
  const cover=inv.itemById(v.read(),'cover');assert.equal(cover.groupId,null);assert.equal(cover.heldSince,undefined);assert.equal(cover.heldDays,1);
});

test('the SYSTEM percentage is scoped to Techo and other collection modules retain monetary totals',()=>{
  const vm=require('node:vm');
  for(const module of ['doll','fandom','etc']){
    const ctx=vm.createContext({PhysicalArchiveModule:module});
    for(const script of ['collection-catalog-model.js','techo-inventory-model.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',script),'utf8'),ctx);
    const model=ctx.TechoInventoryModel;
    let seed=model.createItem(model.empty(),{name:'Object',kind:'durable',price:'900'},'object');
    seed=model.saveGroup(seed,{name:'Collection',memberIds:['object']},null,'group');
    const v=workView(seed,'system',null,model,ctx.CollectionCatalogModel);
    assert.match(v.node('ivSystemList').innerHTML,/<span class="se-event-spend"[^>]*>¥900<\/span>/);
    assert.doesNotMatch(v.node('ivSystemList').innerHTML,/iv-system-progress/);
  }
});

test('Techo category headers show columns and unique physical items on the selected STOCK and SYSTEM pages',()=>{
  let seed=mirrorPens(true);
  seed=inv.createItem(seed,{name:'Notebook',kind:'retained',category:'Book'},'book');
  seed=inv.createItem(seed,{name:'Clip',kind:'durable',category:'Tools'},'clip');
  seed=inv.saveStockGroup(seed,{name:'Book and clip',pageId:'pen-stock',memberIds:['book','clip']},null,'extras');
  seed=inv.createItem(seed,{name:'Other category pen',kind:'consumable',category:'Other'},'other');
  seed=inv.setUsing(seed,'yellow',true);seed=inv.setUsing(seed,'silver',true);seed=inv.setUsing(seed,'book',true);
  const v=workView(seed,'stock'),stock=()=>v.node('ivStockCount').textContent,system=()=>v.node('ivSystemCount').textContent;
  v.click('page-tab',{place:'stock',id:'pen-stock'},'viewInventory');
  v.click('page-tab',{place:'system',id:'pen-system'},'viewSystem');
  assert.equal(stock(),'2 栏 · 5 件');
  assert.equal(system(),'2 栏 · 3 件');
  v.click('toggle-stock-group',{id:'zig'},'viewInventory');
  v.click('toggle-stock-bundle',{stockGroup:'zig',stockBundle:'双头系列'},'viewInventory');
  assert.equal(stock(),'2 栏 · 5 件','subgroups do not double-count or depend on expanded state');
  v.setMode('system');
  const penGroup=inv.itemById(v.read(),'yellow').groupId,bookGroup=inv.itemById(v.read(),'book').groupId;
  v.click('toggle-system',{id:penGroup},'viewSystem');
  for(let i=0;i<4;i++)v.click('cycle-progress',{id:'yellow'},'viewSystem');
  assert.equal(stock(),'2 栏 · 4 件','a consumed item is preserved as a record but no longer held');
  assert.equal(system(),'2 栏 · 2 件');
  v.click('toggle-system',{id:bookGroup},'viewSystem');
  for(let i=0;i<4;i++)v.click('cycle-progress',{id:'book'},'viewSystem');
  assert.equal(stock(),'2 栏 · 3 件','a completed retained notebook is displayed in history');
  assert.equal(system(),'1 栏 · 1 件');
  v.setMode('stock');openStockHistory(v,'yellow');v.click('restore-completion',{id:'yellow'},'viewInventory');
  assert.equal(stock(),'2 栏 · 4 件');assert.equal(system(),'1 栏 · 2 件');
  v.click('page-tab',{place:'stock',id:inv.firstPage(seed,'stock')},'viewInventory');
  assert.equal(stock(),'1 栏 · 1 件','another category has its own count');
  const refreshed=workView(v.read(),'stock',v.window.sessionStorage);
  assert.equal(refreshed.node('ivStockCount').textContent,'1 栏 · 1 件');
});

test('Techo edits column metadata without rendering an inventory picker or reverting newer item assignments',()=>{
  let seed=fixture();
  seed=inv.addPage(seed,'stock','Pens','pens-stock');
  seed=inv.addPage(seed,'system','Reorganized','new-system');
  seed=inv.saveStockGroup(seed,{name:'My stationery',memberIds:['notebook-a','tape','refill']},null,'stock-column');
  seed=inv.updateItem(seed,'tape',{stockBundle:'mt collection'});
  seed=inv.setRemaining(seed,'refill','finished');
  seed=inv.saveGroup(seed,{name:'Original system',primaryId:'notebook-a',memberIds:['tape'],image:'https://example.test/cover.jpg'},null,'daily');
  const v=workView(seed,'stock');
  const markup=v.node('ivDialogRoot').innerHTML;
  assert.doesNotMatch(markup,/id="ivGroupPrimaryField"|id="ivMemberPicker"|id="ivMemberQuery"|id="ivMemberCount"/);
  assert.match(markup,/id="ivGroupName"[\s\S]*id="ivGroupEditPhoto"[\s\S]*id="ivGroupPage"[\s\S]*id="ivGroupLayout"/);
  v.click('edit-group',{place:'stock',id:'stock-column'},'viewInventory');
  // An item assigned from another window while the dialog is open must remain
  // assigned after the user edits the column's metadata.
  let latest=inv.updateItem(v.read(),'charm',{stockGroupId:'stock-column'});
  latest=inv.updateItem(latest,'refill',{stockGroupId:inv.itemById(latest,'notebook-b').stockGroupId});
  v.storage.data.set(inv.KEY,JSON.stringify(latest));v.storageEvent(inv.KEY);
  const originalItems=JSON.stringify(latest.items);
  v.node('ivGroupName').value='Changed stock';v.node('ivGroupPage').value='pens-stock';v.node('ivGroupLayout').value='grid';v.submit('ivGroupForm');
  assert.equal(v.node('ivGroupDialog').open,false);
  assert.equal(inv.stockGroupById(v.read(),'stock-column').name,'Changed stock');
  assert.equal(inv.stockGroupById(v.read(),'stock-column').pageId,'pens-stock');
  assert.equal(inv.stockGroupById(v.read(),'stock-column').layout,'grid');
  assert.equal(JSON.stringify(v.read().items),originalItems,'metadata edits do not change stock membership, bundles or usage');
  v.setMode('system');v.click('edit-group',{place:'system',id:'daily'},'viewSystem');
  latest=inv.updateItem(v.read(),'charm',{groupId:'daily'});
  latest=inv.updateItem(latest,'tape',{groupId:null,inUse:false});
  v.storage.data.set(inv.KEY,JSON.stringify(latest));v.storageEvent(inv.KEY);
  v.node('ivGroupName').value='Changed system';v.node('ivGroupPage').value='new-system';v.node('ivGroupLayout').value='grid';v.submit('ivGroupForm');
  assert.equal(v.node('ivGroupDialog').open,false);
  const data=v.read(),group=inv.groupById(data,'daily');
  assert.equal(group.name,'Changed system');assert.equal(group.pageId,'new-system');assert.equal(group.layout,'grid');
  assert.equal(group.primaryId,'notebook-a');assert.equal(group.image,'https://example.test/cover.jpg');
  assert.deepEqual(inv.members(data,'daily').map(item=>item.id).sort(),['charm','notebook-a']);
  assert.equal(inv.itemById(data,'charm').systemPageId,'new-system');
  assert.equal(inv.itemById(data,'tape').groupId,null);assert.equal(inv.itemById(data,'tape').stockBundle,'mt collection');
  assert.equal(data.items.length,seed.items.length);
});

test('Doll shares compact stock controls and keeps the system member and primary picker',()=>{
  const vm=require('node:vm'),ctx=vm.createContext({PhysicalArchiveModule:'doll'});
  for(const script of ['collection-catalog-model.js','techo-inventory-model.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',script),'utf8'),ctx);
  const model=ctx.TechoInventoryModel,seed=model.createItem(model.empty(),{name:'Doll object',kind:'durable'},'doll-item');
  const v=workView(seed,'stock',null,model,ctx.CollectionCatalogModel),stockId=model.itemById(seed,'doll-item').stockGroupId;
  assert.match(v.node('ivDialogRoot').innerHTML,/id="ivGroupPrimaryField"[\s\S]*id="ivMemberPicker"/);
  assert.match(v.node('ivStockCount').textContent,/1 栏 · 1 件/);
  v.click('toggle-stock-group',{id:stockId},'viewInventory',{timeStamp:1000,detail:1});
  assert.match(v.node('ivStockList').innerHTML,/iv-detail-heading-untitled/);
  assert.doesNotMatch(v.node('ivStockList').innerHTML,/data-action="edit-group"/);
  v.click('toggle-stock-group',{id:stockId},'viewInventory',{timeStamp:1200,detail:1});
  assert.equal(v.node('ivGroupDialog').open,true);
  assert.equal(v.node('ivGroupMembership').hidden,true);
  v.node('ivGroupName').value='Accessories';v.submit('ivGroupForm');
  assert.equal(model.itemById(v.read(),'doll-item').stockGroupId,stockId);
  assert.equal(model.stockGroupById(v.read(),stockId).name,'Accessories');
  v.setMode('system');
  v.click('add-group',{place:'system'},'viewSystem');v.node('ivGroupName').value='Existing picker';v.click('set-primary',{id:'doll-item'});v.submit('ivGroupForm');
  assert.equal(v.read().groups.find(group=>group.name==='Existing picker').primaryId,'doll-item');
});

test('expanded Techo columns without a primary use untitled indented details and retain their add buttons',()=>{
  let seed=mirrorPens(true);
  seed=inv.setUsing(seed,'yellow',true);seed=inv.setUsing(seed,'silver',true);
  const groupId=inv.itemById(seed,'yellow').groupId;
  assert.equal(inv.groupById(seed,groupId).primaryId,null);
  const v=workView(seed,'stock');
  v.click('page-tab',{place:'stock',id:'pen-stock'},'viewInventory');
  v.click('toggle-stock-group',{id:'zig'},'viewInventory');
  const stock=v.node('ivStockList').innerHTML;
  assert.doesNotMatch(stock,/<h3>ITEMS<\/h3>/);
  assert.match(stock,/<section class="iv-detail-group"><div class="iv-detail-heading iv-detail-heading-untitled"><button[^>]*data-action="add-item" data-stock-group="zig"[^>]*>\+<\/button><\/div><div class="se-bundle-items iv-photo-grid"/);
  v.setMode('system');v.click('page-tab',{place:'system',id:'pen-system'},'viewSystem');
  v.click('toggle-system',{id:groupId},'viewSystem');
  const system=()=>v.node('ivSystemList').innerHTML;
  assert.doesNotMatch(system(),/<h3>(?:PRIMARY|MEMBERS)<\/h3>/);
  assert.match(system(),/<section class="iv-detail-group"><div class="iv-detail-heading iv-detail-heading-untitled"><button[^>]*data-action="add-item" data-system-group="[^"]+"[^>]*>\+<\/button><\/div><div class="se-bundle-items iv-photo-grid"/);
  assert.match(system(),/data-action="cycle-progress" data-id="yellow"/);
  v.click('add-item',{systemGroup:groupId},'viewSystem');assert.equal(v.node('ivItemDialog').open,true);
  assert.equal(v.node('ivItemGroup').value,groupId);
  v.click('close-item');
  v.click('edit-group',{place:'system',id:groupId},'viewSystem');
  v.node('ivGroupLayout').value='list';v.submit('ivGroupForm');
  assert.doesNotMatch(system(),/<h3>MEMBERS<\/h3>/);
  assert.match(system(),/iv-detail-heading-untitled[\s\S]*?class="se-bundle-items se-item-list" data-iv-sort-scope="members"/);
});

test('Techo column taps fold immediately, double taps edit from either fold state, and the only expanded top action is add',()=>{
  let seed=fixture();
  seed=inv.saveStockGroup(seed,{name:'Stock column',memberIds:['tape']},null,'stock-col');
  seed=inv.saveGroup(seed,{name:'System column',memberIds:['tape']},null,'system-col');
  for(const place of ['stock','system']){
    const v=workView(seed,place),surface=place==='stock'?'viewInventory':'viewSystem',action=place==='stock'?'toggle-stock-group':'toggle-system',id=place+'-col';
    const markup=()=>v.node(place==='stock'?'ivStockList':'ivSystemList').innerHTML;
    const open=()=>markup().match(new RegExp('data-action="'+action+'" data-id="'+id+'" aria-expanded="([^"]+)"'))?.[1]==='true';
    const tap=(stamp,detail=1)=>{v.emitGlobal('pointerdown',{target:{closest:()=>({dataset:{action,id}})},button:0});v.click(action,{id},surface,{timeStamp:stamp,detail});};
    const native=(type,extra={})=>v.gesture(type,action,{id},surface,extra);
    assert.equal(open(),false);
    const header=markup().match(new RegExp('<button[^>]*data-action="'+action+'" data-id="'+id+'"[^>]*>'))?.[0]||'';
    assert.match(header,/aria-keyshortcuts="F2"/);assert.doesNotMatch(header,/\btitle=/);
    tap(1000);assert.equal(open(),true);assert.equal(v.node('ivGroupDialog').open,false);
    assert.doesNotMatch(markup(),/data-action="edit-group"|class="se-expanded-tools/);
    assert.match(markup(),/class="iv-detail-heading iv-detail-heading-untitled"><button[^>]*data-action="add-item"/);
    tap(1200);assert.equal(open(),false);assert.equal(v.node('ivGroupDialog').open,true);
    assert.equal(v.node('ivGroupName').value,place==='stock'?'Stock column':'System column');
    native('dblclick',{detail:2}); // Native event must not reopen the dialog.
    v.click('close-group');assert.equal(open(),false);
    tap(2000);assert.equal(open(),true);
    tap(2700);assert.equal(open(),false);assert.equal(v.node('ivGroupDialog').open,false);
    tap(2900);assert.equal(open(),true);assert.equal(v.node('ivGroupDialog').open,true,'double-click from an expanded column preserves expansion');
    v.click('close-group');assert.equal(open(),true);
    v.click('add-item',place==='stock'?{stockGroup:id}:{systemGroup:id},surface);
    assert.equal(v.node('ivItemDialog').open,true);assert.equal(v.node('ivGroupDialog').open,false);
    assert.equal(v.node(place==='stock'?'ivItemStockGroup':'ivItemGroup').value,id);v.click('close-item');
    native('keydown',{key:'F2'});assert.equal(v.node('ivGroupDialog').open,true);v.click('close-group');
    tap(4000,0);tap(4200,0);assert.equal(v.node('ivGroupDialog').open,false,'keyboard activation still folds, even twice quickly');
    assert.equal(open(),true);assert.equal(v.storage.writes,0);
  }
});

test('a released column drag is never treated as a double-click edit',()=>{
  let seed=fixture();
  seed=inv.saveStockGroup(seed,{name:'Column A',memberIds:['tape']},null,'column-a');
  seed=inv.saveStockGroup(seed,{name:'Column B',memberIds:['charm']},null,'column-b');
  const v=workView(seed,'stock'),surface='viewInventory',action='toggle-stock-group',id='column-b';
  const spec={scope:'stock-groups',pageId:inv.firstPage(seed,'stock')};
  v.click(action,{id},surface,{timeStamp:1000,detail:1});
  const drag=v.drag(spec,id,surface);drag.move(900);drag.finish();
  assert.equal(inv.sortKeys(v.read(),spec).at(-1),id);
  v.click(action,{id},surface,{timeStamp:1600,detail:2});
  v.gesture('dblclick',action,{id},surface,{detail:2});
  assert.equal(v.node('ivGroupDialog').open,false,'synthetic release click is suppressed');
  v.click(action,{id},surface,{timeStamp:1700,detail:1});
  v.gesture('dblclick',action,{id},surface,{detail:2});
  assert.equal(v.node('ivGroupDialog').open,false,'a native event cannot combine the drag with the next genuine tap');
  v.click(action,{id},surface,{timeStamp:1870,detail:1});
  assert.equal(v.node('ivGroupDialog').open,true,'a fresh pair of genuine taps still edits the reordered column');
});
