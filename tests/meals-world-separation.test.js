const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');

class MemoryStorage {
  constructor(initial = {}) { this.data = new Map(Object.entries(initial)); }
  getItem(key) { return this.data.has(String(key)) ? this.data.get(String(key)) : null; }
  setItem(key, value) { this.data.set(String(key), String(value)); }
}

function inlineScript(file = 'meals.html') {
  const html = fs.readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1);
  return scripts[0][1];
}

function loadMeals(worldId, localStorage = new MemoryStorage(), file = 'meals.html', clock, hash = '') {
  const elements = new Map();
  const listeners = new Map();
  const views = [];
  const tabs = [];
  const pages = [];
  const groups = [];
  const panels = [];
  const calorieTypes = [];
  const intervals = [];
  const location = { hash };
  const document = {
    addEventListener(name, callback) { listeners.set(name, callback); },
    querySelector(selector) {
      const type = selector.match(/^#calorieTypeGroup button\[data-value="([^"]+)"\]$/);
      return type ? calorieTypes.find(button => button.dataset.value === type[1]) || null : null;
    },
    querySelectorAll(selector) {
      if (selector === '.view') return views;
      if (selector === '[data-diet-tab]') return tabs;
      if (selector === '[data-diet-page]') return pages;
      if (selector === '[data-diet-subnav]') return groups;
      if (selector === '[data-body-panel]') return panels;
      if (selector === '#calorieTypeGroup button') return calorieTypes;
      return [];
    },
    getElementById(id) {
      if (!elements.has(id)) {
        const classes = new Set();
        elements.set(id, {
          id,
          innerHTML: '',
          textContent: '',
          value: '',
          max: '',
          dataset: {},
          style: {},
          addEventListener() {},
          setAttribute(name, value) { this[name] = value; },
          classList: {
            add(...names) { names.forEach(name => classes.add(name)); },
            remove(...names) { names.forEach(name => classes.delete(name)); },
            toggle(name, force) {
              const enabled = force === undefined ? !classes.has(name) : !!force;
              if (enabled) classes.add(name); else classes.delete(name);
              return enabled;
            },
            contains(name) { return classes.has(name); }
          }
        });
      }
      return elements.get(id);
    }
  };
  const html = fs.readFileSync(file, 'utf8');
  for (const match of html.matchAll(/<div id="([^"]+)" class="view( active)?"/g)) {
    const view = document.getElementById(match[1]);
    if (match[2]) view.classList.add('active');
    views.push(view);
  }
  for (const [attribute, datasetKey, list] of [
    ['diet-tab', 'dietTab', tabs],
    ['diet-page', 'dietPage', pages],
    ['diet-subnav', 'dietSubnav', groups],
    ['body-panel', 'bodyPanel', panels]
  ]) {
    const pattern = new RegExp('data-' + attribute + '="([^"]+)"', 'g');
    for (const [, name] of html.matchAll(pattern)) {
      const element = document.getElementById(attribute + '-' + name);
      element.dataset[datasetKey] = name;
      list.push(element);
    }
  }
  for (const match of html.matchAll(/<button[^>]*data-value="(intake|burn|steps)"/g)) {
    const button = document.getElementById('calorie-type-' + match[1]);
    button.dataset.value = match[1];
    if (match[0].includes('class="active"')) button.classList.add('active');
    calorieTypes.push(button);
  }
  const WorldContext = { getActiveWorldId: () => worldId };
  const window = { WorldContext, __LIMINAL_REDIRECTING: false, addEventListener(name, callback) { listeners.set(name, callback); } };
  class ClockDate extends Date {
    constructor(...args) { super(...(args.length ? args : [clock.now])); }
    static now() { return new Date(clock.now).getTime(); }
  }
  const context = vm.createContext({
    window,
    WorldContext,
    document,
    localStorage,
    console,
    Date: clock ? ClockDate : Date,
    Intl,
    location,
    history: { replaceState(_state, _title, hash) { location.hash = hash; } },
    JSON,
    Math,
    Object,
    Array,
    String,
    Number,
    Set,
    setTimeout,
    clearTimeout,
    setInterval(callback) { intervals.push(callback); return intervals.length; }
  });
  if (file === 'diet.html') {
    for (const script of ['body-model.js', 'diet-calorie-model.js', 'diet-calorie.js', 'record-periods.js']) {
      vm.runInContext(fs.readFileSync(script, 'utf8'), context, { filename: script });
    }
  }
  vm.runInContext(inlineScript(file), context, { filename: file + ':inline' });
  return { context, document, elements, localStorage, listeners, views, tabs, pages, groups, panels, calorieTypes, intervals, location };
}

test('DIET folds historical periods, preserves every food and step record and refreshes remote cutoffs', () => {
  const log={version:1,recordPeriodStarts:['2026-11-07'],records:[
    {id:'food',date:'2026-10-20',type:'intake',kcal:1400,detail:'午餐'},
    {id:'walk',date:'2026-10-20',type:'burn',source:'wechat_steps',steps:5000,kcal:150,detail:'微信步数 5,000 步'}
  ]};
  const storage=new MemoryStorage({calorie_log_db:JSON.stringify(log)});
  const app=loadMeals('cbi',storage,'diet.html',{now:'2026-11-07T15:00:00+09:00'},'#calories');
  const before=storage.getItem('calorie_log_db');
  let history=app.elements.get('calorieHistory').innerHTML;
  assert.match(history,/2026-11-07 起/);
  assert.match(history,/<details class="record-period" data-record-period="diet:first">/);
  assert.match(history,/data-record-archive\b[^>]*>归档<\/button>/);
  assert.doesNotMatch(history.match(/<section class="record-period-current">[\s\S]*?<\/section>/)[0],/record-period-count|record-period-totals/);
  assert.match(history,/record-period-count">记录 1 天 · 2 笔/);
  assert.match(history,/record-period-totals"><span>摄入 1,400 kcal<\/span><span>消耗 150 kcal/);
  assert.doesNotMatch(history,/开始新一段/);
  assert.match(history,/calorie-amount intake">\+1400 kcal/);
  assert.match(history,/calorie-amount steps">−150 kcal/);
  const archives=[];
  app.context.window.RecordPeriods.open=scope=>archives.push(scope);
  app.elements.get('calorieHistory').onclick({target:{closest:selector=>selector==='[data-record-archive]'?{}:null}});
  assert.deepEqual(archives,['diet']);
  assert.equal(storage.getItem('calorie_log_db'),before);
  storage.setItem('calorie_log_db',JSON.stringify({...log,recordPeriodStarts:[]}));
  app.listeners.get('storage')({key:'calorie_log_db'});
  history=app.elements.get('calorieHistory').innerHTML;
  assert.doesNotMatch(history,/<details class="record-period"/);
  assert.match(history,/午餐/);
  assert.match(history,/微信步数 5,000 步/);
});

test('DIET follows Japan 04:00 on an open page and preserves a deliberately selected history day', () => {
  const clock = { now: '2026-10-29T03:59:59+09:00' };
  const app = loadMeals('cbi', new MemoryStorage(), 'diet.html', clock);
  assert.equal(app.elements.get('foodDate').textContent, '今天 · 2026-10-28');
  clock.now = '2026-10-29T04:00:01+09:00';
  app.listeners.get('pageshow')();
  assert.equal(app.elements.get('foodDate').textContent, '今天 · 2026-10-29');
  app.context.cycleNutrition('protein');
  assert.equal(JSON.parse(app.localStorage.getItem('nutrition_check_db')).days['2026-10-29'].protein, 1);
  app.context.shiftFoodDay(-2);
  clock.now = '2026-10-30T04:00:01+09:00';
  app.listeners.get('visibilitychange')();
  assert.equal(app.elements.get('foodDate').textContent, '2026-10-27');
  app.context.cycleNutrition('calcium');
  assert.equal(JSON.parse(app.localStorage.getItem('nutrition_check_db')).days['2026-10-27'].calcium, 1);
});

test('DIET rolls the current day before a first click after suspension and keeps a calorie draft intact', () => {
  const clock = { now: '2026-10-29T03:59:59+09:00' };
  const app = loadMeals('cbi', new MemoryStorage(), 'diet.html', clock);
  clock.now = '2026-10-29T04:00:01+09:00';
  app.context.cycleNutrition('protein');
  assert.equal(JSON.parse(app.localStorage.getItem('nutrition_check_db')).days['2026-10-29'].protein, 1);
  app.context.showDietPage('calories');
  app.context.openCalorieModal();
  app.elements.get('calorieDetail').value = '未保存的餐食';
  app.elements.get('calorieAmount').value = '321';
  clock.now = '2026-10-30T04:00:01+09:00';
  for (const refresh of app.intervals) refresh();
  assert.equal(app.elements.get('calorieDetail').value, '未保存的餐食');
  assert.equal(app.elements.get('calorieAmount').value, '321');
  assert.equal(app.elements.get('foodDate').textContent, '今天 · 2026-10-30');
  assert.equal(app.elements.get('calorieDate').value, '2026-10-29', 'an explicit draft date is not silently reassigned');
  assert.equal(app.elements.get('calorieModal').classList.contains('show'), true);
});

test('actual meals survive a world switch while companion layers remain separate', () => {
  const storage = new MemoryStorage();
  const cbi = loadMeals('cbi', storage);
  cbi.context.saveMyFood('2026-08-22', 'day', '乌冬');

  let mealLog = JSON.parse(storage.getItem('meal_log_db'));
  assert.equal(mealLog.days['2026-08-22'].day[0].text, '乌冬');
  assert.match(cbi.elements.get('worldEmptyArea').innerHTML, /CBI 饮食陪伴尚未建立/);
  assert.match(cbi.elements.get('recipeShelf').innerHTML, /CBI 菜谱项目/);

  const companion = JSON.parse(storage.getItem('meal_companion_db'));
  companion.worlds.cbi.days['2026-08-22'] = {
    day: { jane: ['Tea'] }
  };
  storage.setItem('meal_companion_db', JSON.stringify(companion));

  const liminal = loadMeals('liminal', storage);
  mealLog = JSON.parse(storage.getItem('meal_log_db'));
  assert.equal(mealLog.days['2026-08-22'].day[0].text, '乌冬');
  assert.equal(vm.runInContext("(()=>{const holder=getWorldCompanion();return holder.data===holder.store.worlds.liminal})()", liminal.context), true);
  assert.equal(vm.runInContext("(()=>{const holder=getWorldCompanion();return holder.data===holder.store.worlds.cbi})()", liminal.context), false);
  assert.match(liminal.elements.get('recipeShelf').innerHTML, /沙拉盲盒/);
});

test('CBI starts without a copied character roster or generated companion meals', () => {
  const { context, localStorage } = loadMeals('cbi');
  assert.deepEqual(Array.from(vm.runInContext('Object.keys(CFG.characters)', context)), []);
  const store = JSON.parse(localStorage.getItem('meal_companion_db'));
  const generatedSlots = Object.values(store.worlds.cbi.days).flatMap(day => Object.values(day));
  assert.equal(generatedSlots.every(slot => Object.keys(slot).length === 0), true);
});

test('BODY keeps nutrition and calories as separate pages within Meals beside Body and Story', () => {
  const html = fs.readFileSync('diet.html', 'utf8');
  const legacy = fs.readFileSync('meals.html', 'utf8');
  const cloudSync = fs.readFileSync('cloud-sync.js', 'utf8');
  const backup = fs.readFileSync('backup.html', 'utf8');
  assert.match(html, /<h1>BODY<\/h1>/);
  assert.match(html, /id="viewNutrition" class="view active"/);
  assert.match(html, /<div id="viewDraft" class="view"/);
  assert.match(html, /src="diet-world\.js\?v=/);
  assert.match(html, /id="viewBody" class="view"/);
  assert.match(html, /id="viewCalories" class="view"/);
  assert.deepEqual([...html.matchAll(/data-diet-tab="([^"]+)"/g)].map(match=>match[1]), ['body', 'world', 'diet']);
  assert.deepEqual([...html.matchAll(/data-diet-subnav="([^"]+)"[^>]*>([\s\S]*?)<\/nav>/g)].map(([, tab, nav])=>[
    tab, [...nav.matchAll(/data-diet-page="([^"]+)"/g)].map(match=>match[1])
  ]), [['body', ['period', 'repair']], ['diet', ['nutrition', 'calories', 'body']]]);
  const nutrition = html.slice(html.indexOf('id="viewNutrition"'), html.indexOf('id="viewCalories"'));
  assert.match(nutrition, /id="nutritionRows"/);
  assert.doesNotMatch(nutrition, /kcal|calorieHistory/);
  assert.doesNotMatch(html, /viewMeals|meal_log_db|meal_companion_db|recipeShelf|CFG/);
  assert.match(legacy, /<h1[^>]*>饮食（旧版）<\/h1>/);
  assert.match(legacy, /id="viewMeals" class="view active"/);
  assert.doesNotMatch(legacy, /viewNutrition|viewCalories|nutrition_check_db|calorie_log_db/);
  assert.doesNotMatch(html, /减脂目标|增重目标|每日限额/);
  const dietKeys = cloudSync.match(/'diet\.html': \[([^\]]+)\]/)[1];
  for (const key of ['calorie_log_db', 'nutrition_check_db', 'body_log_db', 'diet_world_state_v1', 'wallet_accounts_v1', 'omniverse_world_context']) {
    assert.ok(dietKeys.includes("'" + key + "'"), key + ' participates in DIET sync');
  }
  assert.match(cloudSync, /'meals\.html': \['meal_log_db', 'meal_companion_db'/);
  assert.match(backup, /key:'calorie_log_db'/);
  assert.match(cloudSync, /const STATE_KEYS = \[[\s\S]*?'nutrition_check_db'/);

  const storage = new MemoryStorage();
  const cbi = loadMeals('cbi', storage, 'diet.html', {now:'2026-09-12T14:00:00+09:00'});
  cbi.context.shiftFoodDay(-1);
  cbi.context.showDietPage('calories');
  assert.equal(cbi.elements.get('foodDate').textContent, '2026-09-11');
  cbi.context.openCalorieModal();
  assert.equal(cbi.elements.get('calorieDate').value, '2026-09-11');
  assert.equal(cbi.tabs.find(button=>button['aria-current']==='page').dataset.dietTab, 'diet');
  assert.equal(cbi.pages.find(button=>button['aria-current']==='page').dataset.dietPage, 'calories');
  const add = (type, detail, kcal) => {
    cbi.document.getElementById('calorieDate').value = '2026-09-11';
    cbi.document.getElementById('calorieType').value = type;
    cbi.document.getElementById('calorieDetail').value = detail;
    cbi.document.getElementById('calorieAmount').value = String(kcal);
    cbi.context.saveCalorieRecord();
  };
  add('intake', '汉堡', 400);
  add('burn', '散步', 150);

  const saved = JSON.parse(storage.getItem('calorie_log_db'));
  assert.equal(saved.records.length, 2);
  assert.deepEqual(saved.records.map(record => [record.type, record.detail, record.kcal]), [
    ['intake', '汉堡', 400],
    ['burn', '散步', 150]
  ]);
  assert.equal(cbi.elements.get('calorieIntake').textContent, '400');
  assert.equal(cbi.elements.get('calorieBurn').textContent, '150');
  assert.match(cbi.elements.get('calorieHistory').innerHTML, /汉堡/);
  assert.match(cbi.elements.get('calorieHistory').innerHTML, /散步/);

  const renderedBodyPanels=[];
  cbi.context.window.DietBody={render(){renderedBodyPanels.push(cbi.panels.find(panel=>!panel.hidden).dataset.bodyPanel);}};
  cbi.context.showDietPage('body');
  assert.equal(cbi.tabs.find(button=>button['aria-current']==='page').dataset.dietTab, 'diet');
  assert.equal(cbi.elements.get('foodDateNav').hidden, true);
  assert.deepEqual(renderedBodyPanels, ['body']);
  cbi.context.switchDietTab('body');
  assert.equal(cbi.location.hash, '#period');
  assert.equal(cbi.panels.find(panel=>!panel.hidden).dataset.bodyPanel, 'period');
  cbi.context.switchDietTab('world');
  assert.equal(cbi.elements.get('bodyPageBar').hidden, true);
  cbi.context.switchDietTab('body');
  assert.equal(cbi.location.hash, '#period');
  cbi.context.switchDietTab('diet');
  assert.equal(cbi.location.hash, '#body');
  cbi.context.showDietPage('calories');
  assert.equal(cbi.location.hash, '#calories');
  assert.equal(cbi.elements.get('foodDateNav').hidden, false);
  assert.equal(cbi.elements.get('foodDate').textContent, '2026-09-11');
  const liminal = loadMeals('liminal', storage, 'diet.html');
  assert.equal(liminal.location.hash, '#calories');
  assert.equal(liminal.context.getCalorieLog().records.length, 2);
  liminal.location.hash = '#nutrition';
  liminal.listeners.get('hashchange')();
  assert.deepEqual(liminal.views.filter(view=>view.classList.contains('active')).map(view=>view.id), ['viewNutrition']);
});

test('BODY opens existing records without writing or initializing legacy dining, and refreshes cloud updates', () => {
  const date = '2026-11-19';
  const storage = new MemoryStorage({
    meal_log_db: JSON.stringify({ version: 1, days: { [date]: { day: [{ id: 'meal', text: '乌冬' }] } }, legacyMigrated: true }),
    meal_companion_db: JSON.stringify({ worlds: { cbi: { appointments: [{ id: 'keep' }] } } }),
    calorie_log_db: JSON.stringify({ version: 1, records: [{ id: 'meal-kcal', date, type: 'intake', detail: '乌冬', kcal: 757, nutrients: { protein: 21.4 } }] }),
    nutrition_check_db: JSON.stringify({ version: 1, days: { [date]: { protein: 2, carbs: 1 } } })
  });
  const recordEntries = () => [...storage.data].filter(([key])=>key!=='body_last_pages_v1');
  const before = recordEntries();
  const diet = loadMeals('cbi', storage, 'diet.html', {now:date+'T15:00:00+09:00'});
  assert.deepEqual(recordEntries(), before);
  assert.match(diet.elements.get('nutritionRows').innerHTML, /蛋白质：够了/);
  assert.equal(diet.elements.has('miniCalArea'), false);
  assert.equal(diet.elements.has('diningInviteArea'), false);
  diet.context.switchDietTab('world');
  assert.deepEqual(diet.views.filter(view => view.classList.contains('active')).map(view => view.id), ['viewDraft']);
  assert.equal(diet.elements.get('viewDraft').innerHTML, '');
  diet.context.showDietPage('meals');
  assert.deepEqual(diet.views.filter(view => view.classList.contains('active')).map(view => view.id), ['viewDraft']);
  assert.deepEqual(recordEntries(), before);

  diet.context.switchDietTab('diet');
  diet.context.cycleNutrition('protein');
  assert.equal(JSON.parse(storage.getItem('nutrition_check_db')).days[date].protein, 0);
  assert.equal(storage.getItem('meal_log_db'), before.find(entry => entry[0] === 'meal_log_db')[1]);
  assert.equal(storage.getItem('meal_companion_db'), before.find(entry => entry[0] === 'meal_companion_db')[1]);
  assert.deepEqual(JSON.parse(storage.getItem('calorie_log_db')).records[0].nutrients, { protein: 21.4 });

  diet.context.showDietPage('calories');
  assert.equal(diet.elements.get('calorieIntake').textContent, '757');
  const log = JSON.parse(storage.getItem('calorie_log_db'));
  log.records.push({ id: 'burn', date, type: 'burn', detail: '散步', kcal: 100 });
  storage.setItem('calorie_log_db', JSON.stringify(log));
  diet.listeners.get('liminal-cloud-ready')();
  assert.equal(diet.elements.get('calorieBurn').textContent, '100');
  assert.match(diet.elements.get('calorieHistory').innerHTML, /散步/);
  diet.context.showDietPage('nutrition');
  assert.deepEqual(diet.views.filter(view => view.classList.contains('active')).map(view => view.id), ['viewNutrition']);
  assert.equal(diet.elements.get('worldLabel').textContent, 'REALITY');
});

function chooseSteps(diet, date) {
  diet.context.showDietPage('calories');
  diet.context.openCalorieModal();
  if (date) diet.document.getElementById('calorieDate').value = date;
  diet.context.pickCalorieType(diet.calorieTypes.find(button => button.dataset.value === 'steps'));
}

test('BODY converts WeChat steps into burn kcal and updates the calorie summary', () => {
  const diet = loadMeals('cbi', new MemoryStorage(), 'diet.html');
  const today = diet.context.workdayKey();
  const log = { version: 1, records: [
    { id: 'meal', date: today, type: 'intake', detail: '乌冬', kcal: 757 },
    { id: 'exercise', date: today, type: 'burn', detail: '运动', kcal: 100 }
  ] };
  diet.localStorage.setItem('calorie_log_db', JSON.stringify(log));
  chooseSteps(diet);
  assert.deepEqual(diet.calorieTypes.map(button => button.dataset.value), ['intake', 'burn', 'steps']);
  assert.equal(diet.elements.get('calorieManualFields').hidden, true);
  assert.equal(diet.elements.get('calorieStepFields').hidden, false);
  diet.elements.get('calorieSteps').value = '12345';
  diet.context.renderStepEstimate();
  assert.equal(diet.elements.get('calorieStepEstimate').textContent, '1000 步＝30 kcal · 预计消耗 370 kcal');
  diet.context.saveCalorieRecord();

  const saved = JSON.parse(diet.localStorage.getItem('calorie_log_db'));
  assert.deepEqual(saved.records.slice(0, 2), log.records);
  assert.deepEqual([saved.records[2].type, saved.records[2].source, saved.records[2].steps, saved.records[2].kcal], ['burn', 'wechat_steps', 12345, 370]);
  assert.equal(diet.elements.get('calorieModal').classList.contains('show'), false);
  assert.equal(diet.elements.get('calorieIntake').textContent, '757');
  assert.equal(diet.elements.get('calorieBurn').textContent, '470');
  assert.match(diet.elements.get('calorieHistory').innerHTML, /calorie-kind steps">步<\/span>.*微信步数 12,345 步.*calorie-amount steps">−370 kcal/);
});

test('DIET daily step totals replace the same date without duplicating or changing manual exercise', () => {
  const diet = loadMeals('cbi', new MemoryStorage(), 'diet.html');
  chooseSteps(diet, '2026-09-11');
  diet.elements.get('calorieSteps').value = '10000';
  diet.context.saveCalorieRecord();
  const initial = JSON.parse(diet.localStorage.getItem('calorie_log_db')).records[0];

  chooseSteps(diet, '2026-09-11');
  assert.equal(diet.elements.get('calorieSteps').value, '10000');
  diet.elements.get('calorieSteps').value = '8000';
  diet.context.saveCalorieRecord();
  diet.context.saveCalorieRecord();
  let saved = JSON.parse(diet.localStorage.getItem('calorie_log_db'));
  assert.equal(saved.records.length, 1);
  assert.equal(saved.records[0].id, initial.id);
  assert.equal(saved.records[0].createdAt, initial.createdAt);
  assert.equal(saved.records[0].steps, 8000);
  assert.equal(saved.records[0].kcal, 240);

  chooseSteps(diet, '2026-09-12');
  assert.equal(diet.elements.get('calorieSteps').value, '');
  diet.elements.get('calorieSteps').value = '5000';
  diet.context.saveCalorieRecord();
  saved = JSON.parse(diet.localStorage.getItem('calorie_log_db'));
  assert.equal(saved.records.length, 2);
  const burnForDay = date => diet.context.window.DietCalories.summary(diet.context.getCalorieLog(), date).burn;
  assert.equal(burnForDay('2026-09-11'), 240);
  assert.equal(burnForDay('2026-09-12'), 150);
  diet.context.deleteCalorieRecord(initial.id);
  assert.equal(burnForDay('2026-09-11'), 0);
  assert.equal(burnForDay('2026-09-12'), 150);
});

test('DIET step drafts survive type switches and load the selected date without stale fields', () => {
  const diet = loadMeals('cbi', new MemoryStorage(), 'diet.html');
  chooseSteps(diet, '2026-09-11');
  diet.elements.get('calorieSteps').value = '6000';
  diet.context.saveCalorieRecord();
  chooseSteps(diet, '2026-09-12');
  diet.elements.get('calorieSteps').value = '7000';
  diet.context.pickCalorieType(diet.calorieTypes[1]);
  assert.equal(diet.elements.get('calorieManualFields').hidden, false);
  assert.equal(diet.elements.get('calorieStepFields').hidden, true);
  assert.equal(diet.elements.get('calorieDetailLabel').textContent, '做了什么运动');
  diet.context.pickCalorieType(diet.calorieTypes[2]);
  assert.equal(diet.elements.get('calorieSteps').value, '7000');
  diet.elements.get('calorieDate').value = '2026-09-11';
  diet.context.syncCalorieSteps();
  assert.equal(diet.elements.get('calorieSteps').value, '6000');
  assert.match(diet.elements.get('calorieStepEstimate').textContent, /预计消耗 180 kcal/);

  diet.context.closeMealModal('calorieModal');
  diet.context.openCalorieModal();
  assert.equal(diet.elements.get('calorieType').value, 'intake');
  assert.equal(diet.elements.get('calorieManualFields').hidden, false);
  assert.equal(diet.elements.get('calorieStepFields').hidden, true);
  assert.equal(diet.elements.get('calorieSteps').value, '');
  assert.equal(diet.elements.get('calorieDetailLabel').textContent, '吃了什么');
});

test('DIET validates step counts and dates, allowing zero and small counts rounded to zero kcal', () => {
  const diet = loadMeals('cbi', new MemoryStorage(), 'diet.html');
  chooseSteps(diet, '2026-09-11');
  for (const invalid of ['', '-1', '1.5', 'Infinity', '9007199254740992', 'abc']) {
    diet.elements.get('calorieSteps').value = invalid;
    diet.context.saveCalorieRecord();
    assert.equal(diet.localStorage.getItem('calorie_log_db'), null, invalid);
    assert.equal(diet.elements.get('calorieModal').classList.contains('show'), true);
  }
  diet.elements.get('calorieSteps').value = '1000';
  for (const invalid of ['', '2026-02-30', '9999-01-01']) {
    diet.elements.get('calorieDate').value = invalid;
    diet.context.saveCalorieRecord();
    assert.equal(diet.localStorage.getItem('calorie_log_db'), null, invalid);
  }
  diet.elements.get('calorieDate').value = '2026-09-11';
  for (const count of ['0', '1']) {
    diet.elements.get('calorieSteps').value = count;
    diet.context.saveCalorieRecord();
    const saved = JSON.parse(diet.localStorage.getItem('calorie_log_db'));
    assert.equal(saved.records.length, 1);
    assert.equal(saved.records[0].steps, Number(count));
    assert.equal(saved.records[0].kcal, 0);
  }
});

test('DIET step records survive reload and cloud refresh across worlds without rewriting other stores', () => {
  const storage = new MemoryStorage({
    meal_log_db: JSON.stringify({ keep: 'legacy meals' }),
    nutrition_check_db: JSON.stringify({ version: 1, days: { '2026-09-11': { protein: 2 } } }),
    omniverse_world_context: JSON.stringify({ activeWorldId: 'cbi' })
  });
  const before = [...storage.data];
  const diet = loadMeals('cbi', storage, 'diet.html');
  chooseSteps(diet);
  diet.elements.get('calorieSteps').value = '10000';
  diet.context.saveCalorieRecord();
  for (const [key, value] of before) assert.equal(storage.getItem(key), value);
  const after = [...storage.data];
  const reloaded = loadMeals('liminal', storage, 'diet.html');
  assert.deepEqual([...storage.data], after);
  assert.equal(reloaded.elements.get('calorieBurn').textContent, '300');
  chooseSteps(reloaded);
  assert.equal(reloaded.elements.get('calorieSteps').value, '10000');
  assert.deepEqual([...storage.data], after);
  const log = JSON.parse(storage.getItem('calorie_log_db'));
  log.records[0].steps = 20000;
  log.records[0].kcal = 600;
  log.records[0].detail = '微信步数 20,000 步';
  storage.setItem('calorie_log_db', JSON.stringify(log));
  reloaded.listeners.get('liminal-cloud-ready')();
  assert.equal(reloaded.elements.get('calorieBurn').textContent, '600');
});
