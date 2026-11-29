const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
test('Techo flows from EVENT to STOCK to SYSTEM while preserving the hidden original archive',()=>{
  const html=read('techo.html'),inventory=read('techo-inventory.js'),event=read('stationery-events.js'),css=read('techo-inventory.css');
  assert.deepEqual([...html.matchAll(/id="tab-([^"]+)"[^>]*>([^<]+)<\/button>/g)].map(match=>match[2]),['EVENT','STOCK','SYSTEM']);
  assert.match(html,/class="active" id="tab-system"/);
  assert.match(html,/class="view active" id="viewSystem"/);
  assert.match(html,/if\(key==='catalog'\)key='list'/);
  assert.match(html,/tab==='items'\?'viewItems'/,'original Item grid remains available through its explicit legacy route');
  assert.match(html,/const DB_KEY='techo_archive_db'/,'series data keeps the existing key');
  assert.match(inventory,/M\.stockCategories\(state,stockKind\)/);
  assert.match(inventory,/M\.activeItems\(state\)/);
  assert.match(inventory,/state\.groups\.map\(systemRow\)/);
  assert.match(inventory,/se-event-list/);
  assert.match(inventory,/se-event-expanded/);
  assert.doesNotMatch(inventory,/class="iv-grid"|class="iv-stats"|class="iv-filters"|<select\b|<datalist\b/);
  assert.doesNotMatch(css,/\.iv-grid\b/);
  assert.doesNotMatch(event,/<input type="search"|seLogSearch|seCartSearch|<select\b|<datalist\b/);
  assert.doesNotMatch(html,/<select\b|<datalist\b/);
  assert.match(read('app-back.js'),/view\.id === 'viewInventory' \|\| view\.id === 'viewSystem'.*TechoInventoryPage\?\.back/);
});
test('shared tag selections preserve exact custom text and dispatch the original field change',()=>{
  const subscribers=new Map(),events=[];
  const input={value:'',dispatchEvent(event){events.push(event.type);}};
  const group={innerHTML:'',contains:b=>buttons.includes(b),querySelectorAll:()=>buttons};
  const buttons=[{dataset:{techoTagFor:'category',techoTagValue:'本子 & "限定"'},setAttribute(k,v){this[k]=v;},closest(){return this;}},{dataset:{techoTagFor:'category',techoTagValue:'其他'},setAttribute(k,v){this[k]=v;},closest(){return this;}}];
  const window={},document={getElementById:id=>id==='category'?input:id==='categoryTags'?group:null,addEventListener:(type,cb)=>subscribers.set(type,cb)};
  vm.runInNewContext(read('techo-tags.js'),{window,document,Event});
  window.TechoTags.render('category',[{value:buttons[0].dataset.techoTagValue,label:'本子 & "限定"'},{value:'其他',label:'其他'}],'其他');
  assert.equal(input.value,'其他');
  assert.match(group.innerHTML,/本子 &amp; &quot;限定&quot;/);
  subscribers.get('click')({target:buttons[0]});
  assert.equal(input.value,'本子 & "限定"');
  assert.equal(buttons[0]['aria-pressed'],'true');
  assert.equal(buttons[1]['aria-pressed'],'false');
  assert.deepEqual(events,['change']);
});

test('all Techo physical-item editors expose Consume, Keep and Undecided consistently',()=>{
  for(const source of [read('techo-inventory.js'),read('stationery-events.js')]){
    assert.match(source,/consumable:\s*\['消耗',\s*'消耗',\s*'Consume'\]/);
    assert.match(source,/durable:\s*\['持有',\s*'保有',\s*'Keep'\]/);
    assert.match(source,/undecided:\s*\['未定',\s*'未定',\s*'Undecided'\]/);
    assert.match(source,/uploadDetail\(error\)/);
    assert.match(source,/dataset\.detail/);
  }
  assert.match(read('techo.html'),/cloudinary-upload\.js\?v=20261129-upload-diagnostics1/);
});

test('the concurrently released embedded-image renderer remains available',()=>{
  for(const source of [read('techo-inventory.js'),read('stationery-events.js')]){
    assert.match(source,/data:image/);
    assert.match(source,/value\.length<=500000/);
  }
});
