const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const S=require('../world-skin.js');
const read=path=>fs.readFileSync(path,'utf8');
function storage(seed={}){
  return {values:new Map(Object.entries(seed)),writes:[],getItem(k){return this.values.get(k)??null;},setItem(k,v){this.writes.push(k);this.values.set(k,String(v));}};
}
const wallet=JSON.stringify({stage:{activeWorldId:'sacramento',worlds:[{id:'fox',title:'Custom Fox'}]},accounts:{one:{balance:1234}}});
const diet=JSON.stringify({version:1,activeWorldId:'fox',other:'kept'});
function seed(){
  return storage({wallet_accounts_v1:wallet,diet_world_state_v1:diet,omniverse_world_context:'{"activeWorldId":"cbi"}',diet_world_tasks_v1:'{"unchanged":true}',ledger_world_tasks_v2:'{"unchanged":true}'});
}
function binding(local){
  return {...S,activeId:()=>S.activeId(local),list:()=>S.list(local),title:(id,fallback)=>S.title(id,fallback,local),select:id=>S.select(id,local),rename:(id,title)=>S.rename(id,title,local),applyDocument(){}};
}
test('the shared skin initially uses the old Fund preference, or Diet when Fund has none, without writing',()=>{
  const local=seed();
  assert.equal(S.activeId(local),'sacramento');
  assert.deepEqual(S.list(local).map(x=>x.id),['meta','sacramento','palace','fox','heist']);
  assert.equal(S.title('fox',undefined,local),'Custom Fox');
  assert.equal(S.list(local).find(x=>x.id==='fox').title,'Custom Fox');
  assert.deepEqual(local.writes,[]);
  assert.equal(S.activeId(storage({diet_world_state_v1:diet})), 'fox');
  assert.equal(S.activeId(storage()),'meta');
});
test('choosing and renaming a global skin only writes the independent settings key',()=>{
  const local=seed(), originals=new Map(local.values);
  S.select('fox',local);S.rename('fox','Fox world',local);S.select('heist',local);
  assert.equal(S.activeId(local),'heist');
  assert.equal(S.title('fox','Legacy title',local),'Fox world');
  assert.equal(S.list(local).find(x=>x.id==='fox').title,'Fox world');
  for(const [key,value] of originals)assert.equal(local.getItem(key),value);
  assert.ok(local.writes.every(key=>key===S.storageKey));
  const n=local.writes.length;S.select('heist',local);assert.equal(local.writes.length,n);
  assert.throws(()=>S.select('missing',local));
  assert.throws(()=>S.rename('fox','  ',local));
  assert.equal(S.activeId(local),'heist');
  assert.equal(S.activeId(storage({[S.storageKey]:'{"version":1,"activeWorldId":"palace"}',wallet_accounts_v1:wallet})),'palace');
});
test('a corrupt new setting is not silently overwritten; legacy selection and custom titles remain readable',()=>{
  const local=seed();local.values.set(S.storageKey,'not json');
  assert.equal(S.activeId(local),'sacramento');
  assert.equal(S.title('fox',undefined,local),'Custom Fox');
  assert.throws(()=>S.select('fox',local));
  assert.throws(()=>S.rename('fox','New title',local));
  assert.equal(local.getItem(S.storageKey),'not json');
  assert.deepEqual(local.writes,[]);
});
function fundState(){
  return {stage:{activeWorldId:'meta',worlds:[
    {id:'meta',title:'META'},
    {id:'fox',title:'Fox',appearance:{accounts:{one:{title:'Fox account',color:'#111111'}},expenseBooks:{book1:{title:'Fox book',color:'#222222'}}}},
    {id:'sacramento',title:'Sacramento',appearance:{accounts:{},expenseBooks:{}}}
  ]},accounts:{one:{title:'Real account',balance:1234}},expenseBooks:[{id:'book1',title:'Real book',records:[{id:'record',amount:1}]}]};
}
test('Fund uses the global choice for cosmetic labels and editors, without changing its legacy wallet object',()=>{
  const local=seed();S.select('fox',local);
  const source=read('wallet-assets.js');
  const part=source.slice(source.indexOf('  function activeStageWorldId('),source.indexOf('  function normalizeExpenseBooks('));
  const accounts=[{id:'one',fallbackColor:'#333333'}], global={WorldSkin:binding(local)};
  const api=new Function('global','document','ACCOUNTS','COLORS','validColor','accountColor',part+'\nreturn {activeStageWorldId,stageWorld,navigationLabels,accountAppearance,expenseBookAppearance,characterDecoration};')(global,{getElementById:()=>({})},accounts,['#444444'],v=>v,()=> '#333333');
  const state=fundState(),before=JSON.stringify(state);
  assert.equal(api.activeStageWorldId(state),'fox');
  assert.equal(api.stageWorld(state).id,'fox');
  assert.equal(api.stageWorld(state,'meta').id,'meta','a previously opened editor keeps its explicit world');
  assert.equal(api.accountAppearance(state,accounts[0]).title,'Fox account');
  assert.equal(api.expenseBookAppearance(state,state.expenseBooks[0]).title,'Fox book');
  assert.deepEqual(api.navigationLabels(state),{accounts:'工资',world:'故事',record:'使用'});
  assert.match(api.characterDecoration(state,0,'accounts'),/ledger-fox-art/);
  assert.equal(JSON.stringify(state),before);
  assert.equal(local.getItem('wallet_accounts_v1'),wallet);
});
test('Fund story still receives the active skin and existing wallet records, but no longer renders its own switch button',()=>{
  const local=seed();S.select('fox',local);S.rename('fox','Shared Fox',local);
  const source=read('wallet-assets.js');
  const part=source.slice(source.indexOf('  function dailyFoxDecoration('),source.indexOf('  function renderStageWorldList('));
  const target={innerHTML:'',querySelector(){throw Error('unexpected legacy selector')}}, calls=[];
  const document={body:{dataset:{}},getElementById:id=>id==='assetStageSummary'?target:id==='ledgerTabWorld'?{}:null};
  const glob={WorldSkin:binding(local),LedgerTaskModel:{dayKey:()=> '2026-12-01'},LedgerTasks:{render:state=>calls.push(state)}};
  const render=new Function('global','document','esc','renderStageWorldList','openStageSelector',part+'\nreturn renderStage;')(glob,document,v=>String(v),()=>{throw Error('unexpected legacy list')},()=>{});
  const state=fundState(),before=JSON.stringify(state);
  render(state);
  assert.match(target.innerHTML,/Shared Fox/);
  assert.match(target.innerHTML,/ledger-fox-world-art/);
  assert.doesNotMatch(target.innerHTML,/data-stage-open/);
  assert.equal(calls[0].worldId,'fox');
  assert.equal(calls[0].wallet,state);
  assert.equal(document.body.dataset.ledgerWorld,'fox');
  assert.equal(JSON.stringify(state),before);
});
test('Diet follows exactly the same global skin, keeps the story panel, and does not create the local chooser',()=>{
  const local=seed();S.select('fox',local);S.rename('fox','Shared Fox',local);
  const handlers={};let active=true;
  const view={innerHTML:'',addEventListener(n,f){handlers['view:'+n]=f;},classList:{contains:()=>active}};
  const document={body:{dataset:{},appendChild(){throw Error('unexpected legacy chooser')}},getElementById:id=>id==='viewDraft'?view:null,createElement(){throw Error('unexpected legacy chooser')}};
  const win={WorldSkin:binding(local),BodyModel:{today:()=> '2026-12-01'},DietFoxTasks:{markup:()=>'<p>Existing story</p>',refresh(){},handle(){}},addEventListener(n,f){handlers[n]=f;}};
  new Function('window','document','localStorage','module',read('diet-world.js'))(win,document,local,undefined);
  assert.equal(document.body.dataset.ledgerWorld,'fox');
  win.DietWorld.render();
  assert.match(view.innerHTML,/Shared Fox/);
  assert.match(view.innerHTML,/Existing story/);
  assert.match(view.innerHTML,/world-files.html\?world=fox/);
  assert.doesNotMatch(view.innerHTML,/data-diet-world-open/);
  S.select('palace',local);handlers.storage({key:S.storageKey});
  assert.equal(document.body.dataset.ledgerWorld,'palace');
  assert.match(view.innerHTML,/古代后宫/);
  assert.doesNotMatch(view.innerHTML,/Existing story/);
  const rendered=view.innerHTML;active=false;S.select('sacramento',local);handlers.storage({key:S.storageKey});
  assert.equal(document.body.dataset.ledgerWorld,'sacramento');
  assert.equal(view.innerHTML,rendered,'no story rerender while the story tab is not active');
  assert.equal(local.getItem('diet_world_state_v1'),diet);
  assert.equal(local.getItem('wallet_accounts_v1'),wallet);
  assert.ok(local.writes.every(key=>key===S.storageKey));
});
test('the home gear selects and edits a shared skin through one small dialog',()=>{
  const local=seed(),handlers={},windowHandlers={},tips=[];
  const options={innerHTML:'',querySelector(){return {focus(){},select(){}};}};
  const notice={textContent:''};
  const dialog={open:false,addEventListener(n,f){handlers[n]=f;},showModal(){this.open=true;},close(){this.open=false;handlers.close?.();}};
  const document={activeElement:null,getElementById:id=>({homeSkinDialog:dialog,homeSkinOptions:options,homeSkinNotice:notice,homeToolsDialog:{open:false}}[id])};
  const win={WorldSkin:binding(local),addEventListener(n,f){windowHandlers[n]=f;},showTip:v=>tips.push(v)};
  new Function('window','document',read('home-world-skin.js'))(win,document);
  win.openHomeSkin();
  assert.equal(dialog.open,true);
  assert.equal((options.innerHTML.match(/data-skin-select=/g)||[]).length,5);
  const choose={dataset:{skinSelect:'fox'}};
  handlers.click({target:{closest:s=>s==='[data-skin-select]'?choose:null}});
  assert.equal(S.activeId(local),'fox');assert.equal(dialog.open,false);
  win.openHomeSkin();
  const edit={dataset:{skinEdit:'fox'}};
  handlers.click({target:{closest:s=>s==='[data-skin-edit]'?edit:null}});
  assert.match(options.innerHTML,/data-skin-edit-form="fox"/);
  const form={dataset:{skinEditForm:'fox'},elements:{namedItem:()=>({value:'<New title>'})}};
  handlers.submit({target:{closest:()=>form},preventDefault(){}});
  assert.equal(S.title('fox',undefined,local),'<New title>');
  assert.match(options.innerHTML,/&lt;New title&gt;/);
  assert.equal(local.getItem('wallet_accounts_v1'),wallet);
});
test('the top-left gear replaces the old Tools position, and the actual home world switch stays separate',()=>{
  const home=read('index.html'),cloud=read('cloud-sync.js'),backup=read('backup.html');
  assert.match(home,/id="homeSkinTrigger"[^>]*onclick="openHomeSkin\(\)"/);
  assert.match(home,/id="homeToolsTrigger"[^>]*onclick="openHomeTools\(\)"/);
  assert.match(home,/\.home-skin-trigger\{position:fixed;top:max/);
  assert.match(home,/\.home-tools-trigger\{position:fixed;top:calc\(max\(/);
  assert.match(home,/id="worldHeader"[^>]*onclick="openWorldSwitcher\(\)"/);
  assert.match(home,/id="homeSkinDialog"[^>]*data-app-back-layer/);
  assert.match(home,/world-skin\.js[^>]*><\/script>[\s\S]*home-world-skin\.js/);
  for(const page of ['ledger.html','diet.html','world-files.html']){
    assert.match(read(page),/world-skin\.js/);
    const row=cloud.split('\n').find(line=>line.trim().startsWith("'"+page+"':"));
    assert.ok(row.includes("'omniverse_world_skin_v1'"));
  }
  assert.match(read('ledger.html'),/id="ledgerTabWorld"[^>]*data-ui="故事">故事/);
  assert.match(read('diet.html'),/data-diet-tab="world"[^>]*data-ui="故事">故事/);
  assert.ok(cloud.split('\n').find(line=>line.trim().startsWith("'index.html':")).includes("'omniverse_world_skin_v1'"));
  assert.ok(backup.includes("key:'omniverse_world_skin_v1'"));
  assert.ok(cloud.includes("'omniverse_world_context', 'omniverse_world_skin_v1'"));
});
