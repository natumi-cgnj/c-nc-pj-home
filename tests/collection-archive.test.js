const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const P=require('../activity-archive-plan.js');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const clone=o=>JSON.parse(JSON.stringify(o));
class Storage{
  constructor(data={}){this.data=new Map(Object.entries(data));this.writes=[];}
  getItem(key){return this.data.get(key)??null;}
  setItem(key,value){this.data.set(key,String(value));this.writes.push(key);}
  removeItem(key){this.data.delete(key);}
}
function models(module){
  const ctx=vm.createContext({PhysicalArchiveModule:module});
  for(const script of ['techo-inventory-model.js','stationery-events-model.js'])vm.runInContext(read(script),ctx);
  return {I:ctx.TechoInventoryModel,E:ctx.StationeryEventsModel};
}
test('Fandom and Etc. are independent configurable collection archives with their own synchronized keys',()=>{
  const fandom=models('fandom'),etc=models('etc'),techo=models('techo'),doll=models('doll');
  const storage=new Storage({kitchen_db:JSON.stringify([{name:'Legacy',items:[{name:'original'}]}])});
  const source=storage.getItem('kitchen_db');
  const oldKeys=[techo.I.KEY,techo.E.KEY,doll.I.KEY,doll.E.KEY];
  for(const a of [fandom,etc]){
    const {I,E}=a,module=I.ARCHIVE;
    assert.equal(I.KEY,module+'_inventory_v1');assert.equal(E.KEY,module+'_event_log_v1');
    assert.equal(I.empty().systemPages[0].name,'COLLECTION');
    assert.equal(I.empty().systemPages[0].heading,'Collection');
    assert.equal(I.DEFAULT_KIND,'durable');
    assert.equal(I.read(storage).items.length,0,'legacy migration remains a separate, deliberate step');
    const state=E.newEvent(E.read(storage),{name:module+' event',date:'2026-11-30'},'e');
    storage.setItem(E.KEY,JSON.stringify(state));
    E.saveNewPurchase(storage,'e',{name:module+' card',price:'無料'},{id:'p',inventoryId:'card'});
    assert.equal(I.itemById(I.read(storage),'card').kind,'durable');
    const group=I.saveGroup(I.read(storage),{name:'Series',memberIds:['card']},null,'series');
    assert.equal(I.placement(I.itemById(group,'card')),'system');
    storage.setItem(I.KEY,JSON.stringify(group));
    const html=read(module+'.html');
    assert.deepEqual(Array.from(html.matchAll(/id="tab-(\w+)"[^>]*>(\w+)<\/button>/g),m=>m[2]),['EVENT','STOCK','COLLECTION']);
    assert.ok(html.indexOf("window.PhysicalArchiveModule='"+module+"'")<html.indexOf('techo-inventory-model.js?v='));
    assert.match(html,/href="kitchen.html">Legacy/);
    assert.match(html,/collection-archive-shell\.js\?v=/);
    for(const key of [I.KEY,E.KEY]){
      assert.ok(read('cloud-sync.js').includes("'"+key+"'"));
      assert.ok(read('backup.html').includes("key:'"+key+"'"));
    }
  }
  assert.equal(fandom.I.itemById(fandom.I.read(storage),'card').name,'fandom card');
  assert.equal(etc.I.itemById(etc.I.read(storage),'card').name,'etc card');
  assert.equal(storage.getItem('kitchen_db'),source);
  assert.ok(oldKeys.every(key=>storage.getItem(key)===null));
});
function shell(url){
  const calls=[];
  function node(id,active=false){const classes=new Set(active?['active']:[]);return {id,attrs:{},classList:{toggle(key,value){if(value)classes.add(key);else classes.delete(key);},contains:key=>classes.has(key)},setAttribute(key,value){this.attrs[key]=value;}};}
  const views=['viewEvents','viewInventory','viewSystem'].map(id=>node(id,id==='viewSystem'));
  const tabs=['events','stock','system'].map(key=>node('tab-'+key,key==='system'));
  const window={location:new URL(url),history:{state:null,replaceState(state,title,next){window.location=new URL(next,window.location);}},scrollY:0,scrollTo(x,y){this.scrollY=y;},
    TechoInventoryPage:{refresh(){calls.push('inventory');},mount(){calls.push('mount');}},StationeryEventsPage:{refresh(){calls.push('event');}}};
  const ctx=vm.createContext({window,document:{querySelectorAll:selector=>selector==='.view'?views:tabs},URL,URLSearchParams});
  vm.runInContext(read('collection-archive-shell.js'),ctx);
  return {window,calls,tabs,selected:()=>views.find(view=>view.classList.contains('active')).id,switchTab:key=>ctx.switchTechoTab(key)};
}
test('both collection pages open at COLLECTION and retain the exact selected tab after refresh',()=>{
  for(const name of ['fandom','etc']){
    const r=shell('https://unit.test/'+name+'.html');
    assert.equal(r.selected(),'viewSystem');
    assert.equal(r.window.location.searchParams.get('tab'),'collection');
    r.window.scrollY=240;r.switchTab('events');
    assert.equal(r.selected(),'viewEvents');
    assert.equal(shell(r.window.location.href).selected(),'viewEvents');
    r.switchTab('stock');
    assert.equal(shell(r.window.location.href).selected(),'viewInventory');
    r.switchTab('collection');
    assert.equal(r.window.scrollY,240);
    assert.deepEqual(r.tabs.map(t=>t.attrs['aria-current']),['false','false','page']);
    const deep=shell('https://unit.test/'+name+'.html?inventoryItem=id');
    assert.equal(deep.selected(),'viewInventory');
    assert.equal(deep.window.location.searchParams.get('inventoryItem'),'id');
    assert.equal(deep.calls.at(-1),'mount');
  }
});

test('read-only Activity plan splits mixed campaigns by section and preserves all source slots, images, histories and individual copies',()=>{
  const food={name:'Menu',itemType:'food',collected:true,img:'https://example.test/menu.png',checkinHistory:[{date:'2026-10-01',note:'first',img:'https://example.test/check.png'}]};
  const card={name:'Card',itemType:'merch',collected:true,img:'https://example.test/card.png',records:[
    {id:'pending',status:'keeping',processStatus:'pending',date:'2026-10-01'},
    {id:'put-away',status:'keeping',processStatus:'processed',date:'2026-10-02'},
    {id:'gift',status:'gifted',processStatus:'processed',date:'2026-10-03'}]};
  const recipe={name:'Ordinary sandwich',collected:true,itemType:'food',collectedDate:'2026-10-04'};
  const missing={name:'Missing card',itemType:'merch',collected:false,img:'https://example.test/missing.png'};
  const ambiguous={name:'',itemType:'merch',collected:true,records:[{status:'keeping',processStatus:'pending'}],img:'https://example.test/unknown.png'};
  const projects=[
    {id:'subway',name:"サブウェイ's サンドイッチ",category:'サンリオ',icon:'https://example.test/collab.png',
      sections:[{name:'常规款',tagText:'定番',count:1},{name:'はぴだんぶい',tagText:'联名',count:3}],items:[recipe,food,card,missing]},
    {id:'other',name:'カプリチョーザ',category:'その他',sections:[{name:'通常',count:1}],items:[food]},
    {id:'unnamed',name:'はなまるうどんｘはなまる',category:'サンリオ',sections:[{name:'地',count:1}],items:[ambiguous]},
    {id:'empty',name:'スシローｘプリン',category:'サンリオ',sections:[{name:'2026|07.29~09.06',count:0}],items:[]},
    {id:'unallocated',name:'Catalog',category:'ちいかわ',sections:[{name:'Part',count:0}],items:[missing]}
  ];
  const before=JSON.stringify(projects),plan=P.plan(projects);
  assert.equal(JSON.stringify(projects),before);
  assert.equal(plan.source,'kitchen_db');
  assert.equal(plan.totals.slots,7);
  assert.equal(plan.totals.checkedSlots,5);
  assert.equal(plan.totals.checkins,2,'do not fabricate a check-in for a collected slot');
  assert.equal(plan.totals.records,4);
  assert.equal(plan.totals.stock,2);
  assert.equal(plan.totals.collection,1);
  assert.equal(plan.totals.disposed,1);
  const [regular,collab]=plan.parts;
  assert.equal(regular.module,'etc');assert.equal(collab.module,'fandom');
  assert.equal(collab.category,'サンリオ');
  assert.deepEqual(collab.slots[1].records.map(x=>x.destination),['stock','collection','disposed']);
  assert.equal(collab.project.icon,projects[0].icon);
  assert.equal(collab.items[0].checkinHistory[0].img,food.checkinHistory[0].img);
  assert.equal(collab.items[2].collected,false);
  assert.ok(plan.parts.find(p=>p.sourceId==='unnamed').needsReview);
  assert.ok(plan.parts.find(p=>p.sourceId==='empty').empty);
  assert.ok(plan.parts.find(p=>p.sourceId==='unallocated'&&p.sectionIndex===-1).needsReview);
  assert.equal(plan.byModule.fandom.slots+plan.byModule.etc.slots,plan.totals.slots);
});
