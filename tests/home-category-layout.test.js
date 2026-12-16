const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'..');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const catalog = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'app-language-data.js'),'utf8'),catalog);
const labels = catalog.window.AppLanguageCatalog;

function parseCards(source) {
  return [...source.matchAll(/<(a|div) class="entry-card([^"]*)"([^>]+)>\s*<div class="entry-icon"(?: data-icon="([^"]+)")?>([\s\S]*?)<\/div><div class="entry-label"(?: data-ui="([^"]+)")?>([^<]+)<\/div>/g)]
    .map(([,tag,classes,attrs,iconId,icon,translation,label]) => ({
      tag,classes,attrs,iconId,icon,translation,label,
      id:attrs.match(/data-entry-id="([^"]+)"/)?.[1],
      href:attrs.match(/\bhref="([^"]+)"/)?.[1] || '',
      moduleId:attrs.match(/data-world-module="([^"]+)"/)?.[1] || '',
      reserved:classes.includes('reserved')
    }));
}
const expected = {
  daily:['ledger','diet','work-slot','home-slot','admin','study-slot'],
  collect:['book','doll','food-archive','cinema','techo','collect-topic-2'],
  rewards:['favorite-au','favorite-character','favorite-brand','favorite-canon','favorite-relation','favorite-shop']
};
const groups = Object.fromEntries(Object.keys(expected).map(name => {
  const source = html.match(new RegExp('<div class="entry-grid" data-section="'+name+'">([\\s\\S]*?)\\n</div>\\n</div>'))?.[1] || '';
  return [name,parseCards(source)];
}));
const drawer = html.match(/<dialog class="home-tools-dialog" id="homeToolsDialog"[\s\S]*?<\/dialog>/)?.[0] || '';
const old = parseCards(drawer);
const shortcutIconCards = [...groups.daily, ...groups.collect].filter(card => card.iconId);
const shortcutIconNodes = shortcutIconCards.map(card => ({
  outerHTML: card.icon,
  parentElement: { dataset: { icon: card.iconId } },
  closest: () => ({ dataset: {}, getAttribute: () => card.href })
}));

test('three retained categories preserve their intended slots and have no dead links', () => {
  for (const [name, ids] of Object.entries(expected)) {
    assert.deepEqual(groups[name].map(card=>card.id),ids);
    for (const card of groups[name]) {
      if (card.reserved) {
        assert.equal(card.tag,'div');
        assert.equal(card.href,'');
        assert.match(card.attrs,/aria-disabled="true"/);
        assert.ok(labels[card.translation],card.translation+' is translatable');
      } else {
        assert.equal(card.tag,'a');
        assert.ok(fs.existsSync(path.join(root,card.href.split('?')[0])));
      }
    }
  }
  assert.deepEqual(groups.daily.filter(c=>c.href).map(c=>c.href),['ledger.html','diet.html','earn.html','life.html','admin.html','learn.html']);
  assert.deepEqual(groups.daily.map(c=>c.label),['Fund','BODY','Earn','Items','Admin','Learn']);
  assert.ok(html.includes("'ledger':'Fund'"));
  assert.ok(html.includes("section==='daily'?'entry_order_v4_'"));
  assert.deepEqual(groups.collect.map(c=>c.href),['reading.html','bjd.html','fandom.html','cinema.html','techo.html','cinema.html?module=animation']);
  assert.deepEqual(groups.collect.map(c=>c.label),['Book','Doll','Etc','Cinema','Techo','Animate']);
  assert.doesNotMatch(html,/id="pageEvents"|data-section="events"|data-entry-id="(?:stationery-events-slot|screen-events-slot|observe-events-1|doll-events-slot|collab-events-slot|observe-events-2)"/);
  assert.deepEqual([...html.matchAll(/class="db-block db-category" onclick="openCategoryPopup\('([^']+)'\)"/g)].map(match=>match[1]),['daily','collect','rewards']);
  assert.match(html,/\.db-category\{grid-column:1\/-1;/,'the three desktop blocks occupy one row each');
  assert.equal((html.match(/class="page-dot(?: active)?" data-page=/g)||[]).length,6,'Notes, Calendar, Home and three mobile categories');
  assert.equal(groups.rewards.filter(c=>c.href).length,0,'Favorites is a skeleton, not an empty fake feature');
  assert.equal((html.match(/data-ui="Favorites">Favorites<\/div>/g)||[]).length,2,'same third category on desktop and mobile');
  assert.match(html,/rewards:\{title:'Favorites',pageId:'pageRewards'\}/,'stable pager link identity');
  assert.match(html,/entry_order_v3_/,'new paired layout does not overwrite old order keys');
});

test('backup and old working routes remain accessible from a separate Tools drawer', () => {
  assert.deepEqual(old.map(card=>card.href),[
    'backup.html','daily.html?tab=drop','artist.html',
    'story.html','dungeon.html','gacha.html','dynamics.html'
  ]);
  for(const card of old) assert.ok(fs.existsSync(path.join(root,card.href.split('?')[0])));
  assert.match(html,/id="homeToolsTrigger"[^>]+onclick="openHomeTools\(\)"/);
  assert.ok(!groups.rewards.some(card => card.href === 'backup.html'));
  assert.equal(old.find(card=>card.href==='daily.html?tab=drop').moduleId,'daily');
  for (const route of ['wallet.html','meals.html']) {
    assert.ok(fs.existsSync(path.join(root,route)),route+' stays available for future consolidation');
    assert.ok(!old.some(card=>card.href===route),'retired routes are not in Tools');
  }
  assert.doesNotMatch(html,/class="entry-card" href="(?:wallet|meals)\.html"/);
});

test('shortcut picker includes only real entries, including Tools, regardless of category-popup placement', () => {
  const src = html.slice(html.indexOf('function getAllDSEntries(){'),html.indexOf('function openShortcutPicker(){'));
  function node(card) {
    return {
      dataset:{baseHref:card.href,worldModule:card.moduleId},
      getAttribute(name){return name==='href'?card.href:name==='aria-disabled'&&card.reserved?'true':null;},
      querySelector(selector){return {textContent:selector==='.entry-icon'?card.icon:card.label};},
      classList:{contains(name){return card.classes.includes(name);}}
    };
  }
  const context = {
    document:{
      querySelector(selector) {
        // A grid may be moved out of the desktop-paged parent, still discoverable by section.
        const match=selector.match(/data-section="([^"]+)"/);
        return match ? {querySelectorAll:()=>groups[match[1]].map(node)} : null;
      },
      getElementById(id){return id==='homeToolsDialog'?{querySelectorAll:()=>old.map(node)}:null;}
    }
  };
  vm.createContext(context);
  vm.runInContext(src,context);
  const entries=Array.from(context.getAllDSEntries());
  assert.equal(entries.length,19);
  assert.ok(entries.every(entry=>entry.href));
  assert.ok(entries.some(entry=>entry.href==='backup.html'&&entry.category==='system'));
  assert.ok(entries.some(entry=>entry.href==='techo.html'&&entry.category==='collect'));
  assert.ok(!entries.some(entry=>entry.category==='rewards'));
  assert.ok(!entries.some(entry=>entry.href==='stationery-events.html'||entry.category==='events'));
  assert.ok(!entries.some(entry=>['wallet','kitchen'].includes(entry.moduleId)||['wallet.html','meals.html'].includes(entry.href)));
});

test('shortcut picker and saved shortcuts can resolve the same SVGs as their home cards', () => {
  const source = html.slice(html.indexOf('function isPausedHomeShortcut(entry){'),html.indexOf('function renderDSShortcuts(){'));
  const context = {document:{querySelectorAll:()=>shortcutIconNodes}};
  vm.runInNewContext(source,context);
  for (const card of shortcutIconCards) {
    assert.match(card.icon, /^<svg\b/, card.label);
    assert.equal(context.shortcutIconMarkup({href:card.href,icon:card.iconId}),card.icon,card.label);
    assert.equal(context.shortcutIconMarkup({icon:card.iconId}),card.icon,card.label);
    const savedHref = '/c-nc-pj-home/' + card.href.toUpperCase() + (card.href.includes('?')?'&':'?') + 'world=cbi#tab';
    assert.equal(context.shortcutIconMarkup({href:savedHref,icon:'✧'}),card.icon,card.label);
  }
  assert.equal(context.shortcutIconMarkup({href:'techo.html',icon:'✎'}),'✎');
});

test('retired wallet and meal shortcuts are hidden without deleting, reindexing or hiding the global archive', () => {
  const source = html.slice(html.indexOf('function isPausedHomeShortcut(entry){'),html.indexOf('function removeDSShortcut(idx){'));
  const list = [
    {href:'wallet.html',label:'记账（旧版）',icon:'¥',moduleId:'wallet'},
    {href:'meals.html?world=cbi',label:'饮食（旧版）',icon:'🍴'},
    {href:'kitchen.html',label:'旧饮食',icon:'🍴',moduleId:'kitchen'},
    {href:'kitchen.html',label:'ACTIVITY',icon:'🎟',moduleId:''},
    {href:'ledger.html',label:'LEDGER',icon:'▦',moduleId:'ledger'},
    {href:'diet.html',label:'DIET',icon:'🍽',moduleId:'diet'},
    {href:'life.html',label:'Life',icon:'⌂',moduleId:''},
    {href:'life.html?tab=closet',label:'Wardrobe',icon:'⌂',moduleId:''},
    {href:'fandom.html?tab=events',label:'Fandom',icon:'fandom-line',moduleId:''},
    {href:'cinema.html?module=animation',label:'Cartoon',icon:'animation-line',moduleId:''}
  ];
  const before = JSON.stringify(list);
  const desktop = {innerHTML:''}, mobile = {innerHTML:''};
  const context = {window:{},document:{querySelectorAll:()=>shortcutIconNodes,getElementById:id=>id==='desktopShortcuts'?desktop:mobile},loadDSShortcuts:()=>list};
  vm.createContext(context); vm.runInContext(source,context);
  for (const [entryIndex,entry] of list.entries()) {
    assert.equal(context.isPausedHomeShortcut(entry),entryIndex<3);
  }
  context.renderDSShortcuts();
  for (const wrap of [desktop,mobile]) {
    const cards = [...wrap.innerHTML.matchAll(/<a class="ds-item"([^>]*)data-ds-idx="(\d+)"/g)];
    assert.deepEqual(cards.map(card=>[Number(card[2]),/\bhidden\b/.test(card[1])]),list.map((_,i)=>[i,i<3]));
    assert.match(wrap.innerHTML,/<div class="entry-label">Fund<\/div>/);
    assert.match(wrap.innerHTML,/<div class="entry-icon">♡<\/div><div class="entry-label">BODY<\/div>/);
    assert.match(wrap.innerHTML,/<div class="entry-label">Items<\/div>/);
    assert.match(wrap.innerHTML,/<div class="entry-label">Wardrobe<\/div>/);
    assert.match(wrap.innerHTML,/<div class="entry-label">Etc<\/div>/);
    assert.match(wrap.innerHTML,/<div class="entry-label">Animate<\/div>/);
  }
  assert.equal(JSON.stringify(list),before,'saved old shortcuts and their positions are untouched');
});
