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
  assert.match(inventory,/M\.stockGroupsInPage\(state,page\.id\)/);
  assert.match(inventory,/M\.activeItems\(state,page\.id\)/);
  assert.match(inventory,/M\.systemsInPage\(state,page\.id\)/);
  assert.match(inventory,/se-event-list/);
  assert.match(inventory,/se-event-expanded/);
  assert.doesNotMatch(inventory,/class="iv-grid"|class="iv-stats"|class="iv-filters"|<select\b|<datalist\b/);
  assert.doesNotMatch(css,/\.iv-grid\b/);
  assert.doesNotMatch(event,/<input type="search"|seLogSearch|seCartSearch|<select\b|<datalist\b/);
  assert.doesNotMatch(html,/<select\b|<datalist\b/);
  assert.match(read('app-back.js'),/view\.id === 'viewInventory' \|\| view\.id === 'viewSystem'.*TechoInventoryPage\?\.back/);
});
test('STOCK and SYSTEM share EVENT headings, tabs, and the nutrition-style circular progress',()=>{
  const js=read('techo-inventory.js'),css=read('techo-inventory.css'),diet=read('diet.html');
  for(const cls of ['se-subnav','se-custom-tab','se-list-toolbar','se-heading','se-event-card','se-event-expanded'])assert.ok(js.includes(cls));
  assert.match(js,/function pageMarkup\(place\)/);
  assert.match(js,/data-action="heading-tap"/);
  assert.match(js,/data-action="delete-page"/);
  assert.match(js,/M\.reorderPages/);
  assert.doesNotMatch(js,/data-action="stock-kind"|ivStatusDialog|data-action="open-status"/);
  assert.match(css,/\.iv-progress-dot\{[^}]*width:18px;height:18px;[^}]*border-radius:50%;border:1px solid #d8d4ca;background:transparent/);
  assert.match(diet,/\.nutrition-state\.s1\{background:linear-gradient\(90deg,#D9B86F 50%,transparent 50%\);border-color:#D9B86F\}/);
  assert.match(css,/\.iv-progress-dot\.s2\{background:linear-gradient\(90deg,#D9B86F 50%,transparent 50%\);border-color:#D9B86F\}/);
  assert.match(css,/\.iv-progress-dot\.s4\{background:#C69A42;border-color:#C69A42\}/);
  assert.match(css,/\.iv-progress-dot\.s4\.iv-consumed\{background:#c5c3bf;border-color:#c5c3bf\}/);
  assert.match(css,/\.iv-progress-dot\.s1\{background:conic-gradient\(from 180deg,#D9B86F 0 25%,transparent 25% 100%\)/);
  assert.match(css,/\.iv-progress-dot\.s3\{background:conic-gradient\(from 180deg,#D9B86F 0 75%,transparent 75% 100%\)/);
});
test('STOCK and SYSTEM use compact square collection covers without changing EVENT posters',()=>{
  const css=read('techo-inventory.css'),event=read('stationery-events.css'),html=read('techo.html');
  assert.match(css,/\.iv-system-cover\{[^}]*width:76px;flex:0 0 76px;aspect-ratio:1\/1/);
  assert.match(css,/\.iv-stock-entry>\.se-event-card,\.iv-system-entry>\.se-event-card\{gap:14px;padding:12px 0\}/);
  assert.match(css,/@media\(min-width:900px\)\{\.iv-system-cover\{width:84px;flex-basis:84px\}/);
  assert.match(css,/@media\(max-width:599px\)\{\s*\.iv-system-cover\{width:66px;flex-basis:66px\}/);
  assert.match(event,/\.se-poster\{[^}]*aspect-ratio:3\/4/);
  assert.match(html,/techo-inventory\.css\?v=20261205-stock-picker1/);
});
test('expanded collection details use the light shopping bundle treatment rather than full-width sections',()=>{
  const css=read('techo-inventory.css'),event=read('stationery-events.css'),js=read('techo-inventory.js'),html=read('techo.html');
  assert.match(js,/function detailGroup\(label,action,rows,attrs='',layout='list'\)/);
  assert.match(js,/class="se-bundle-items se-item-list"/);
  assert.match(css,/\.iv-detail-heading\{[^}]*min-height:34px;[^}]*padding-left:13px;border-left:1px solid var\(--se-section-rule\)/);
  assert.match(css,/\.iv-detail-heading\.iv-detail-heading-untitled\{justify-content:flex-end\}/);
  assert.match(css,/\.iv-detail-group \.se-bundle-items>\.se-item-row\{padding-block:8px\}/);
  assert.match(event,/\.se-bundle-items\{padding-left:13px;border-left:1px solid var\(--se-section-rule\)\}/);
  assert.match(html,/techo-inventory\.js\?v=20261205-remember-folds1/);
  assert.match(html,/stationery-events\.js\?v=20261205-remember-folds1/);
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

test('Techo item editors use the model choices with localized labels',()=>{
  for(const source of [read('techo-inventory.js'),read('stationery-events.js')]){
    assert.match(source,/KINDS\.map/);
    assert.match(source,/consumable:\s*\['消耗',\s*'消耗',\s*'Consume'\]/);
    assert.match(source,/counted:\s*\['使用',\s*'使用',\s*'Use'\]/);
    assert.match(source,/retained:\s*\['留存',\s*'保存',\s*'Retain'\]/);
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

test('physical photo cards wrap without stretching, and the group editor uses tags rather than a dropdown',()=>{
  const js=read('techo-inventory.js'),css=read('techo-inventory.css');
  assert.match(js,/fieldTags\('ivGroupLayout'\)/);
  assert.match(js,/data-iv-sort-layout="grid"/);
  assert.match(css,/\.iv-photo-grid\{[^}]*flex-flow:row wrap;[^}]*justify-content:flex-start/);
  assert.match(css,/\.iv-photo-card\{[^}]*flex:0 0 var\(--iv-photo-tile\);width:var\(--iv-photo-tile\);height:var\(--iv-photo-tile\)/);
});


test('physical archive desktop grids and catalog lanes use ten compact squares and wrap on mobile',()=>{
  const css=read('techo-inventory.css');
  for(const page of ['techo','bjd','fandom','etc','life'])assert.match(read(page+'.html'),/<body class="techo-grid-10">/);
  assert.match(css,/@media\(min-width:900px\)\{\s*\.techo-grid-10 \.iv-detail-group \.iv-photo-grid,\.techo-grid-10 \.ca-lane:not\(\[hidden\]\)\{display:grid;grid-template-columns:repeat\(10,minmax\(0,96px\)\)/);
  assert.match(css,/\.techo-grid-10 \.iv-detail-group \.iv-photo-grid>\.iv-photo-card,\.techo-grid-10 \.ca-lane>\.ca-tile\{width:100%;height:auto;aspect-ratio:1;/);
  assert.match(css,/\.techo-grid-10 \.iv-detail-group \.iv-photo-grid>\.iv-stock-bundle\{grid-column:1\/-1\}/);
  assert.match(css,/@media\(max-width:599px\)\{\.iv-detail-group \.iv-photo-grid\{--iv-photo-tile:78px;/);
});
