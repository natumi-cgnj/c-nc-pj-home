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
  assert.deepEqual(inv.KINDS,['consumable','durable','undecided']);
  assert.deepEqual(inv.LEVELS,['new','light','half','low','finished']);
  assert.deepEqual(inv.filterItems(state,{category:'本子'}).map(item => item.id),['notebook-b','notebook-a']);
  assert.deepEqual(inv.filterItems(state,{category:'本子',kind:'durable'}).map(item => item.id),['notebook-a']);
  assert.deepEqual(inv.filterItems(state,{category:'本子',kind:'consumable'}).map(item => item.id),['notebook-b']);
  assert.equal(inv.levelBars(inv.itemById(state,'notebook-a')),null);
  for (const [index,level] of inv.LEVELS.entries()) {
    state = inv.setRemaining(state,'tape',level);
    assert.equal(inv.levelBars(inv.itemById(state,'tape')),4-index);
    assert.equal(inv.light(inv.itemById(state,'tape')),level === 'finished' ? 'finished' : 'unlit');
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
  assert.equal(inv.light(inv.itemById(state,'tape')),'finished');
  assert.equal(inv.itemById(state,'tape').inUse,false);
  assert.throws(()=>inv.setUsing(state,'tape',true),/invalid-status/);
  assert.deepEqual(inv.stats(state),{total:5,consumables:3,durables:2,undecided:0,unfinished:2,low:0,finished:1,using:2,groups:0});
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
  assert.match(read('techo.html'),/class="active" id="tab-events"/);
  assert.match(read('cloud-sync.js'),/'techo_archive_db', 'techo_inventory_v1'/);
  assert.match(read('cloud-sync.js'),/'techo.html': \['techo_archive_db', 'techo_inventory_v1'/);
  assert.match(read('backup.html'),/key:'techo_inventory_v1'/);
});

test('undecided items remain distinct, can move between kinds, and do not affect consumption counts',()=>{
  let state=fixture();
  state=inv.createItem(state,{name:'待决定的小卡',category:'纸片',kind:'undecided',remaining:'half',note:'留待决定'},'pending');
  state=inv.setUsing(state,'pending',true);
  state=inv.normalize(JSON.parse(JSON.stringify(state)));
  const before=inv.itemById(state,'pending');
  assert.equal(before.kind,'undecided');
  assert.equal(inv.levelBars(before),null);
  assert.equal(inv.isFinished(before),false);
  assert.equal(inv.isUsing(before),true);
  assert.deepEqual(inv.filterItems(state,{kind:'undecided'}).map(item=>item.id),['pending']);
  assert.deepEqual(inv.stats(state),{total:6,consumables:3,durables:2,undecided:1,unfinished:3,low:0,finished:0,using:1,groups:0});
  assert.throws(()=>inv.setRemaining(state,'pending','low'),/invalid-status/);
  state=inv.updateItem(state,'pending',{kind:'consumable'});
  assert.equal(inv.itemById(state,'pending').remaining,'half');
  assert.equal(inv.stats(state).undecided,0);
  assert.equal(inv.stats(state).consumables,4);
  state=inv.updateItem(state,'pending',{kind:'durable'});
  assert.equal(inv.itemById(state,'pending').note,'留待决定');
  assert.equal(inv.itemById(state,'pending').kind,'durable');
});

test('Inventory renders the undecided shelf and offers the same three tags without a remaining level',async()=>{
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
  assert.match(node('ivContent').innerHTML,/<span>消耗<\/span>/);
  assert.match(node('ivContent').innerHTML,/<span>持有<\/span>/);
  assert.match(node('ivContent').innerHTML,/<span>未定<\/span>/);
  const click=(action,extra={})=>handlers.get('viewInventory:click')({target:{closest:()=>({dataset:{action,...extra}})}});
  const change=id=>handlers.get('viewInventory:change')({target:{id}});
  click('add-item',{kind:'undecided'});
  assert.equal(node('ivItemKind').value,'undecided');
  assert.deepEqual(Array.from(node('ivItemKindTags').choices,tag=>tag.label),['消耗','持有','未定']);
  assert.equal(node('ivItemRemainingField').hidden,true);
  node('ivItemPhoto').files=[{type:'image/gif',size:100}];change('ivItemPhoto');
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  assert.match(node('ivItemMessage').textContent,/HTTP 401: Upload preset not found/);
  assert.equal(node('ivSaveItem').disabled,false);
  node('ivItemName').value='待决定物品';node('ivItemCategory').value='杂物';
  handlers.get('ivItemForm:submit')({preventDefault(){}});
  const stored=inv.read(store).items.find(item=>item.name==='待决定物品');
  assert.equal(stored.kind,'undecided');
  assert.match(node('ivContent').innerHTML,/待决定物品/);
  assert.doesNotMatch(node('ivContent').innerHTML,/data-action="open-status"/);
  click('edit-item',{id:stored.id});node('ivItemKind').value='consumable';change('ivItemKind');
  assert.equal(node('ivItemRemainingField').hidden,false);
  handlers.get('ivItemForm:submit')({preventDefault(){}});
  assert.equal(inv.itemById(inv.read(store),stored.id).kind,'consumable');
});
