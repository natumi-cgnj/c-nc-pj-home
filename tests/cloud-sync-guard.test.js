const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { TextEncoder } = require('node:util');

const source = fs.readFileSync('cloud-sync.js', 'utf8');

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

class MemoryStorage {
  constructor(initial = {}) {
    this.data = new Map(Object.entries(initial));
  }
  getItem(key) {
    return this.data.has(key) ? this.data.get(key) : null;
  }
  setItem(key, value) {
    this.data.set(String(key), String(value));
  }
  removeItem(key) {
    this.data.delete(key);
  }
}

class FakeElement {
  constructor(owner) {
    this.owner = owner;
    this.children = [];
    this.dataset = {};
    this.style = {};
    this.className = '';
    this.textContent = '';
    this.innerHTML = '';
    this.onclick = null;
    this.buttons = new Map();
  }
  appendChild(child) {
    this.children.push(child);
    if (this === this.owner.body && String(child.className).includes('liminal-cloud-overlay')) {
      setTimeout(() => {
        const primary = child.querySelector('.liminal-cloud-primary');
        if (primary && typeof primary.onclick === 'function') primary.onclick();
      }, 0);
    }
    return child;
  }
  append(...children) {
    children.forEach(child => this.appendChild(child));
  }
  setAttribute(name, value) {
    this[name] = String(value);
  }
  remove() {
    this.removed = true;
  }
  querySelector(selector) {
    if (!this.buttons.has(selector)) this.buttons.set(selector, new FakeElement(this.owner));
    return this.buttons.get(selector);
  }
  querySelectorAll() {
    return [];
  }
  matches() {
    return false;
  }
}

class FakeDocument {
  constructor() {
    this.hidden = false;
    this.body = new FakeElement(this);
    this.head = new FakeElement(this);
    this.documentElement = new FakeElement(this);
  }
  createElement() {
    return new FakeElement(this);
  }
  getElementById() {
    return null;
  }
  addEventListener() {}
  querySelectorAll() {
    return [];
  }
}

class FakeQuery {
  constructor(db) {
    this.db = db;
    this.action = 'select';
    this.payload = null;
    this.filters = [];
    this.inFilter = null;
    this.likeFilter = null;
    this.orderSpec = null;
    this.limitCount = null;
  }
  select() {
    return this;
  }
  eq(field, value) {
    this.filters.push([field, value]);
    return this;
  }
  in(field, values) {
    this.inFilter = [field, values];
    return this;
  }
  like(field, pattern) {
    this.likeFilter = [field, pattern];
    return this;
  }
  order(field, options = {}) {
    this.orderSpec = [field, options];
    return this;
  }
  limit(value) {
    this.limitCount = value;
    return this;
  }
  range(from, to) {
    this.rangeSpec = [from, to];
    return this;
  }
  insert(payload) {
    this.action = 'insert';
    this.payload = payload;
    return this;
  }
  update(payload) {
    this.action = 'update';
    this.payload = payload;
    return this;
  }
  maybeSingle() {
    return Promise.resolve(this.execute(true));
  }
  single() {
    return Promise.resolve(this.execute(true));
  }
  then(resolve, reject) {
    return Promise.resolve(this.execute(false)).then(resolve, reject);
  }
  matches(row) {
    if (!this.filters.every(([field, value]) => row[field] === value)) return false;
    if (this.inFilter) {
      const [field, values] = this.inFilter;
      if (!values.includes(row[field])) return false;
    }
    if (this.likeFilter) {
      const [field, pattern] = this.likeFilter;
      const prefix = pattern.endsWith('%') ? pattern.slice(0, -1) : pattern;
      if (!String(row[field]).startsWith(prefix)) return false;
    }
    return true;
  }
  execute(single) {
    if (this.action === 'select') {
      let rows = this.db.rows.filter(row => this.matches(row)).map(clone);
      if (this.orderSpec) {
        const [field, options] = this.orderSpec;
        const direction = options.ascending === false ? -1 : 1;
        rows.sort((left, right) => String(left[field]).localeCompare(String(right[field])) * direction);
      }
      if (this.limitCount !== null) rows = rows.slice(0, this.limitCount);
      if (this.rangeSpec) rows = rows.slice(this.rangeSpec[0], this.rangeSpec[1] + 1);
      return { data: single ? (rows[0] || null) : rows, error: null };
    }
    if (this.action === 'insert') {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      for (const item of items) {
        if (this.db.rows.some(row => row.user_id === item.user_id && row.state_key === item.state_key)) {
          return { data: null, error: { code: '23505', message: 'duplicate key' } };
        }
      }
      const inserted = items.map(item => ({
        ...clone(item),
        updated_at: this.db.nextTimestamp()
      }));
      this.db.rows.push(...inserted);
      return { data: single ? clone(inserted[0]) : clone(inserted), error: null };
    }
    if (this.action === 'update') {
      if (typeof this.db.beforeUpdate === 'function') {
        const hook = this.db.beforeUpdate;
        this.db.beforeUpdate = null;
        hook(this.db.rows);
      }
      const matches = this.db.rows.filter(row => this.matches(row));
      for (const row of matches) {
        Object.assign(row, clone(this.payload), { updated_at: this.db.nextTimestamp() });
      }
      return { data: single ? clone(matches[0] || null) : clone(matches), error: null };
    }
    throw new Error(`Unknown action: ${this.action}`);
  }
}

class FakeSupabase {
  constructor(rows) {
    this.rows = rows.map(clone);
    this.clock = 1;
    this.auth = {
      getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }),
      getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }),
      signOut: async () => ({ error: null })
    };
    this.storage = {
      from: () => ({
        upload: async () => ({ error: null }),
        remove: async () => ({ error: null }),
        createSignedUrl: async path => this.signer ? this.signer(path) : ({ data: { signedUrl: 'https://example.invalid/image' }, error: null })
      })
    };
  }
  nextTimestamp() {
    return new Date(Date.UTC(2026, 6, 30, 0, 0, this.clock++)).toISOString();
  }
  from(table) {
    assert.equal(table, 'user_state');
    return new FakeQuery(this);
  }
}

function makeEnvironment({ remoteValue, localValue, pathname = '/daily.html', search = '', localStates = {}, remoteStates = {}, alreadyReloaded = false }) {
  const authKey = 'sb-lbxjshaiffklmalcxiif-auth-token';
  const meta = {};
  const localStorage = new MemoryStorage({
    [authKey]: '{}',
    liminal_cloud_device_v1: '1',
    liminal_cloud_meta_v1: JSON.stringify(meta),
    daily_db: JSON.stringify(localValue),
    ...Object.fromEntries(Object.entries(localStates).map(([key, value]) => [key, JSON.stringify(value)]))
  });
  const sessionStorage = new MemoryStorage();
  if (alreadyReloaded) sessionStorage.setItem('liminal_cloud_reloaded', '1');
  const db = new FakeSupabase([{
    user_id: 'u1',
    state_key: 'daily_db',
    state_data: clone(remoteValue),
    updated_at: '2026-07-30T00:00:00.000Z'
  }, ...Object.entries(remoteStates).map(([key, value]) => ({
    user_id: 'u1', state_key: key, state_data: clone(value), updated_at: '2026-07-30T00:00:00.000Z'
  }))]);
  const document = new FakeDocument();
  const intervals = [];
  const storageListeners = [];
  const events = [];
  const observers = [];
  let clock = Date.now();
  class ClockDate extends Date {
    constructor(...args) { super(...(args.length ? args : [clock])); }
    static now() { return clock; }
  }
  const location = {
    pathname,
    search,
    hash: '',
    reloads: 0,
    reload() { this.reloads += 1; },
    replace() {}
  };
  const window = {
    crypto: webcrypto,
    location,
    __LIMINAL_CREATE_SUPABASE_CLIENT__: () => db,
    addEventListener(type, handler) {
      if (type === 'storage') storageListeners.push(handler);
    },
    dispatchEvent(event) {
      events.push(event);
      if (event.type === 'storage') storageListeners.forEach(handler => handler(event));
    }
  };
  const context = {
    window,
    document,
    location,
    localStorage,
    sessionStorage,
    console,
    crypto: webcrypto,
    TextEncoder,
    URLSearchParams,
    Blob,
    fetch,
    Promise,
    Map,
    Set,
    Date: ClockDate,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    CustomEvent: class CustomEvent {
      constructor(type) { this.type = type; }
    },
    StorageEvent: class StorageEvent {
      constructor(type, options) { this.type = type; Object.assign(this, options); }
    },
    MutationObserver: class MutationObserver {
      constructor(callback) { observers.push(callback); }
      observe() {}
    },
    setTimeout,
    clearTimeout,
    setInterval(handler) {
      intervals.push(handler);
      return intervals.length;
    },
    clearInterval() {}
  };
  vm.runInNewContext(source, context, { filename: 'cloud-sync.js' });
  return { context, window, document, localStorage, db, intervals, storageListeners, events, observers,
    advance(amount) { clock += amount; } };
}

async function testRemotePullNotifiesOpenModulesAfterTheWholeBatch() {
  const before = { accounts: { mercari: { balance: 123 } } };
  const tasks = { version: 2, worlds: { fox: { offer: null } } };
  const env = makeEnvironment({ pathname: '/ledger.html', remoteValue: {}, localValue: {},
    localStates: { wallet_accounts_v1: before, ledger_world_tasks_v2: tasks },
    remoteStates: { wallet_accounts_v1: before, ledger_world_tasks_v2: tasks } });
  await env.window.CloudSync.whenReady();
  const after = { accounts: { mercari: { balance: 456 } } };
  const newTasks = { version: 2, worlds: { fox: { offer: { taskId: 'test' } } } };
  const observed = [];
  env.window.addEventListener('storage', event => {
    observed.push({ key: event.key, oldValue: event.oldValue, newValue: event.newValue,
      wallet: JSON.parse(env.localStorage.getItem('wallet_accounts_v1')),
      tasks: JSON.parse(env.localStorage.getItem('ledger_world_tasks_v2')) });
  });
  for (const [key, value] of Object.entries({ wallet_accounts_v1: after, ledger_world_tasks_v2: newTasks })) {
    Object.assign(currentRow(env, key), { state_data: value, updated_at: '2026-10-29T12:00:00Z' });
  }
  await env.intervals[1]();
  assert.deepEqual(observed.map(event => event.key).sort(), ['ledger_world_tasks_v2', 'wallet_accounts_v1']);
  for (const event of observed) {
    assert.deepEqual(event.wallet, after, 'listeners see a complete remote batch');
    assert.deepEqual(event.tasks, newTasks);
  }
  const walletEvent = observed.find(event => event.key === 'wallet_accounts_v1');
  assert.deepEqual(JSON.parse(walletEvent.oldValue), before);
  assert.deepEqual(JSON.parse(walletEvent.newValue), after);
  assert.equal(archiveRows(env, '__history__:').length, 0, 'reading another device must not write history or echo data back');
}

function cloudImage(path) {
  return { dataset: {}, src: 'cloud://u1/' + path, alt: '',
    getAttribute(name) { return name === 'src' ? this.src : null; },
    matches() { return this.src.startsWith('cloud://'); }, querySelectorAll() { return []; } };
}
const settleImages = () => new Promise(resolve => setImmediate(resolve));

async function testCloudImageLateRequestCannotReplaceTheCurrentPhoto() {
  const env = makeEnvironment({ remoteValue: {}, localValue: {} });
  await env.window.CloudSync.whenReady();
  let finishOld;
  env.db.signer = path => path.endsWith('old.jpg') ? new Promise(resolve => { finishOld = resolve; }) :
    Promise.resolve({ data: { signedUrl: 'https://example.invalid/new.jpg' }, error: null });
  const image = cloudImage('old.jpg');
  env.observers[0]([{ type: 'attributes', target: image }]);
  image.src = 'cloud://u1/new.jpg';
  env.observers[0]([{ type: 'attributes', target: image }]);
  await settleImages();
  finishOld({ data: { signedUrl: 'https://example.invalid/old.jpg' }, error: null });
  await settleImages();
  assert.match(image.src, /\/new\.jpg\?/, 'a slow previous photo must not replace the newly selected one');
}

async function testExpiredCloudImageUrlsAreSignedAgain() {
  const env = makeEnvironment({ remoteValue: {}, localValue: {} });
  await env.window.CloudSync.whenReady();
  let requests = 0;
  env.db.signer = async () => ({ data: { signedUrl: 'https://example.invalid/photo-' + (++requests) }, error: null });
  const first = cloudImage('photo.jpg');
  env.observers[0]([{ type: 'attributes', target: first }]);
  await settleImages();
  const cached = cloudImage('photo.jpg');
  env.observers[0]([{ type: 'attributes', target: cached }]);
  await settleImages();
  assert.equal(requests, 1, 'a fresh signed URL is reused');
  env.advance(3601000);
  const later = cloudImage('photo.jpg');
  env.observers[0]([{ type: 'attributes', target: later }]);
  await settleImages();
  assert.equal(requests, 2, 'an expired signed URL is refreshed during a long-running session');
  assert.match(later.src, /photo-2\?/);
}

function currentRow(env, key = 'daily_db') {
  return env.db.rows.find(row => row.state_key === key);
}

function archiveRows(env, prefix) {
  return env.db.rows.filter(row => row.state_key.startsWith(prefix));
}

async function waitForPush() {
  await new Promise(resolve => setTimeout(resolve, 900));
}

async function testNormalWriteCreatesHistory() {
  const original = { todos: [{ id: 1, name: 'A' }], completed: [] };
  const env = makeEnvironment({ remoteValue: original, localValue: original });
  await env.window.CloudSync.whenReady();

  const changed = { todos: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }], completed: [] };
  env.localStorage.setItem('daily_db', JSON.stringify(changed));
  env.intervals[0]();
  await waitForPush();

  assert.deepEqual(currentRow(env).state_data, changed, 'normal edit should reach current cloud state');
  assert.equal(archiveRows(env, '__snapshot__:').length, 1, 'first write of the day needs a full snapshot');
  assert.equal(archiveRows(env, '__history__:daily_db:').length, 1, 'old module value needs a history row');
  assert.deepEqual(archiveRows(env, '__history__:daily_db:')[0].state_data.value, original);
}

async function testStatusBadgeOnlyAppearsOnHomepage() {
  const original = { todos: [{ id: 1, name: 'A' }], completed: [] };
  const moduleEnv = makeEnvironment({ remoteValue: original, localValue: original, pathname: '/wallet.html' });
  await moduleEnv.window.CloudSync.whenReady();
  assert.equal(moduleEnv.document.body.children.some(child => String(child.className).includes('liminal-cloud-floating-host')), false,
    'module pages should sync without mounting the floating status badge');

  const homeEnv = makeEnvironment({ remoteValue: original, localValue: original, pathname: '/index.html' });
  await homeEnv.window.CloudSync.whenReady();
  assert.equal(homeEnv.document.body.children.some(child => String(child.className).includes('liminal-cloud-floating-host')), true,
    'homepage should keep the floating cloud status badge');
}

async function testStartupShrinkIsBlocked() {
  const large = {
    todos: Array.from({ length: 80 }, (_, id) => ({ id, name: `todo-${id}`, done: id % 2 === 0 })),
    completed: Array.from({ length: 40 }, (_, id) => ({ id, at: `2026-07-${String(id + 1).padStart(2, '0')}` }))
  };
  const env = makeEnvironment({ remoteValue: large, localValue: large });

  // Simulate page initialization writing an empty/default value while auth is
  // still resolving. The guard must compare this against the boot baseline.
  env.localStorage.setItem('daily_db', JSON.stringify({ todos: [], completed: [] }));
  await env.window.CloudSync.whenReady();
  await waitForPush();

  assert.deepEqual(currentRow(env).state_data, large, 'startup default must not overwrite cloud data');
  assert.deepEqual(JSON.parse(env.localStorage.getItem('daily_db')), large, 'cloud choice restores local state');
  assert.equal(archiveRows(env, '__history__:daily_db:').length, 0, 'blocked overwrite should not create fake history');
}

async function testUnrelatedPageDataIsNotPushed() {
  const original = { todos: [{ id: 1 }], completed: [] };
  const env = makeEnvironment({ remoteValue: original, localValue: original });
  await env.window.CloudSync.whenReady();

  env.db.rows.push({
    user_id: 'u1',
    state_key: 'kitchen_db',
    state_data: [{ id: 'cloud-kitchen', items: [{ id: 1 }] }],
    updated_at: '2026-07-30T00:00:10.000Z'
  });
  env.localStorage.setItem('kitchen_db', JSON.stringify([{ id: 'stale-local-kitchen', items: [] }]));
  env.intervals[0]();
  await waitForPush();

  assert.equal(currentRow(env, 'kitchen_db').state_data[0].id, 'cloud-kitchen',
    'daily page must not push an unrelated kitchen key');
}

async function testLedgerTasksStaySeparateFromFinancialData() {
  const key = 'ledger_world_tasks_v2';
  const legacyKey = 'ledger_world_tasks_v1';
  const legacyState = { version: 1, batchId: '20261021-01', active: null, receipts: {} };
  const taskState = { version: 2, batchId: '20261021-01', worlds: {
    sacramento: { offer: null, active: null, receipts: {} },
    fox: { offer: { taskId: 'dollsSix', attemptId: 'fox-test', read: 2, revision: '20261021-events2' }, active: null, receipts: {} }
  } };
  const finances = { version: 1, accounts: { mercari: { balance: 1234 } }, expenseBooks: [] };
  const env = makeEnvironment({ pathname: '/ledger.html', remoteValue: {}, localValue: {},
    remoteStates: { [key]: taskState, [legacyKey]: legacyState, wallet_accounts_v1: finances },
    localStates: { [key]: taskState, [legacyKey]: legacyState, wallet_accounts_v1: finances } });
  await env.window.CloudSync.whenReady();
  assert.deepEqual(JSON.parse(env.localStorage.getItem(key)), taskState);
  const changed = clone(taskState);
  changed.worlds.sacramento.offer = { taskId: 'budget2000', attemptId: 'test', read: 1, revision: '20261021-events2' };
  env.localStorage.setItem(key, JSON.stringify(changed));
  await env.window.CloudSync.syncNow();
  assert.deepEqual(currentRow(env, key).state_data, changed, 'task progress is written through the existing sync route');
  assert.deepEqual(currentRow(env, key).state_data.worlds.fox, taskState.worlds.fox, 'saving one world preserves the other world reading progress');
  assert.deepEqual(currentRow(env, 'wallet_accounts_v1').state_data, finances, 'task writes preserve financial data');
  assert.deepEqual(currentRow(env, legacyKey).state_data, legacyState, 'the original task save remains intact during upgrade');
  const reload = makeEnvironment({ pathname: '/ledger.html', remoteValue: {}, localValue: {},
    remoteStates: { [key]: changed, wallet_accounts_v1: finances }, alreadyReloaded: true });
  await reload.window.CloudSync.whenReady();
  assert.deepEqual(JSON.parse(reload.localStorage.getItem(key)), changed, 'another device restores the task progress');
}

async function testConcurrentWriteUsesCompareAndSwap() {
  const original = { todos: [{ id: 1, name: 'A' }], completed: [] };
  const env = makeEnvironment({ remoteValue: original, localValue: original });
  await env.window.CloudSync.whenReady();

  const localEdit = { todos: [{ id: 1, name: 'A-local' }], completed: [] };
  const otherDeviceEdit = { todos: [{ id: 1, name: 'A-other-device' }], completed: [] };
  env.db.beforeUpdate = rows => {
    const row = rows.find(item => item.state_key === 'daily_db');
    row.state_data = clone(otherDeviceEdit);
    row.updated_at = '2026-07-30T00:05:00.000Z';
  };
  env.localStorage.setItem('daily_db', JSON.stringify(localEdit));
  env.intervals[0]();
  await waitForPush();

  assert.deepEqual(currentRow(env).state_data, otherDeviceEdit,
    'a newer concurrent cloud write must survive the stale device update');
  assert.deepEqual(JSON.parse(env.localStorage.getItem('daily_db')), otherDeviceEdit,
    'the losing device should pull the winning cloud value instead of overwriting it');
}

async function testDietBodyAndWorldSyncIndependently() {
  const body = { version: 1, settings: { targetWeight: null, cycleLength: null }, weights: [], periods: [], repairs: [] };
  const world = { version: 1, activeWorldId: 'fox' };
  const wallet = { version: 1, stage: { activeWorldId: 'sacramento', worlds: [{ id: 'fox', title: 'Patrick狐狐' }] }, accounts: {} };
  const nutrition = { version: 1, days: { '2026-10-22': { protein: 2 } } };
  const tasks = { version: 1, batchId: '20261126-01', worlds: {
    fox: { offer: { taskId: 'lunch-photo', attemptId: 'diet-test', revision: '20261126-events1', read: 2 }, active: null, receipts: {} }
  } };
  const ledgerTasks = { version: 2, batchId: '20261021-01', worlds: { fox: { offer: null, active: null, receipts: {} } } };
  const remoteStates = { body_log_db: body, diet_world_state_v1: world, wallet_accounts_v1: wallet, nutrition_check_db: nutrition,
    diet_world_tasks_v1: tasks, ledger_world_tasks_v2: ledgerTasks };
  const env = makeEnvironment({ pathname: '/diet.html', remoteValue: {}, localValue: {}, remoteStates, alreadyReloaded: true });
  await env.window.CloudSync.whenReady();
  for (const [key, value] of Object.entries(remoteStates)) assert.deepEqual(JSON.parse(env.localStorage.getItem(key)), value, key + ' restores on diet');
  const changed = { ...body, repairs: [{ id: 'test', location: '测试事项', status: 'pending', startedOn: '2026-10-22' }] };
  env.localStorage.setItem('body_log_db', JSON.stringify(changed));
  env.localStorage.setItem('diet_world_state_v1', JSON.stringify({ version: 1, activeWorldId: 'palace' }));
  const taskProgress = clone(tasks);
  taskProgress.worlds.fox.offer.read = 5;
  env.localStorage.setItem('diet_world_tasks_v1', JSON.stringify(taskProgress));
  await env.window.CloudSync.syncNow();
  assert.deepEqual(currentRow(env, 'body_log_db').state_data, changed);
  assert.equal(currentRow(env, 'diet_world_state_v1').state_data.activeWorldId, 'palace');
  assert.deepEqual(currentRow(env, 'diet_world_tasks_v1').state_data, taskProgress, 'DIET task progress syncs independently');
  assert.deepEqual(currentRow(env, 'ledger_world_tasks_v2').state_data, ledgerTasks, 'DIET cannot overwrite the ledger task pool');
  assert.deepEqual(currentRow(env, 'wallet_accounts_v1').state_data, wallet, 'diet does not change ledger accounts or world');
  assert.deepEqual(currentRow(env, 'nutrition_check_db').state_data, nutrition, 'body saves preserve nutrition');
  const reload = makeEnvironment({ pathname: '/diet.html', remoteValue: {}, localValue: {}, remoteStates: { ...remoteStates, body_log_db: changed, diet_world_tasks_v1: taskProgress }, alreadyReloaded: true });
  await reload.window.CloudSync.whenReady();
  assert.deepEqual(JSON.parse(reload.localStorage.getItem('body_log_db')), changed, 'another device restores body records');
  assert.deepEqual(JSON.parse(reload.localStorage.getItem('diet_world_tasks_v1')), taskProgress, 'another device restores DIET task progress');
}

async function testFullSnapshotCanBeRestoredSafely() {
  const original = { todos: [{ id: 1, name: 'A' }], completed: [] };
  const changed = { todos: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }], completed: [{ id: 9 }] };
  const env = makeEnvironment({ remoteValue: original, localValue: original });
  await env.window.CloudSync.whenReady();

  const snapshotKey = await env.window.CloudSync.createSnapshot('manual');
  assert.match(snapshotKey, /^__snapshot__:/);

  env.localStorage.setItem('daily_db', JSON.stringify(changed));
  env.intervals[0]();
  await waitForPush();
  assert.deepEqual(currentRow(env).state_data, changed);

  const listed = await env.window.CloudSync.listSnapshots(20);
  assert.ok(listed.some(row => row.state_key === snapshotKey), 'manual snapshot should appear in the restore list');

  await env.window.CloudSync.restoreSnapshot(snapshotKey);
  assert.deepEqual(currentRow(env).state_data, original, 'snapshot restore should update the current cloud state');
  assert.deepEqual(JSON.parse(env.localStorage.getItem('daily_db')), original,
    'snapshot restore should update the current local state');

  const beforeRestore = archiveRows(env, '__snapshot__:')
    .find(row => row.state_data.reason === 'before-import');
  assert.ok(beforeRestore, 'restoring a snapshot should first save the current full state');
  assert.deepEqual(beforeRestore.state_data.states.daily_db, changed);
}

async function testActivityMergeAfterCloudPull() {
  const migration = require('../activity-migration.js');
  const daily = { todos: [], completed: [] };
  const food = [{ id: 'food', name: 'スシロー x プリン', items: [] }];
  const legacy = [{ id: 'island', name: 'ちいかわ｜人魚の島のひみつ', items: [
    { id: 'gift', itemType: 'merch', collected: true, records: [{ id: 'r', processStatus: 'processed', img: 'gift.png' }] }
  ] }];
  const env = makeEnvironment({ remoteValue: daily, localValue: daily, pathname: '/kitchen.html',
    localStates: { kitchen_db: food }, remoteStates: { kitchen_db: food, activity_db: legacy }, alreadyReloaded: true });
  await env.window.CloudSync.whenReady();
  assert.deepEqual(JSON.parse(env.localStorage.getItem('activity_db')), legacy, 'cloud source must arrive before conversion');
  assert.equal(migration.migrate(env.localStorage).importedCount, 1);
  env.intervals[0]();
  await waitForPush();
  assert.equal(currentRow(env, 'kitchen_db').state_data.length, 2);
  assert.deepEqual(currentRow(env, 'kitchen_activity_merge_v1').state_data.projectIds, ['island']);
  assert.deepEqual(currentRow(env, 'activity_db').state_data, legacy);
  assert.ok(archiveRows(env, '__snapshot__:').some(row => row.state_data.states.activity_db), 'existing sync snapshots retain the legacy source');
  const remoteStates = Object.fromEntries(['kitchen_db', 'activity_db', 'kitchen_project_categories_v1', 'kitchen_activity_merge_v1']
    .map(key => [key, currentRow(env, key).state_data]));
  const second = makeEnvironment({ remoteValue: daily, localValue: daily, pathname: '/kitchen.html', remoteStates, alreadyReloaded: true });
  await second.window.CloudSync.whenReady();
  assert.equal(migration.migrate(second.localStorage).importedCount, 0);
  assert.equal(JSON.parse(second.localStorage.getItem('kitchen_db')).length, 2);
}

async function testWorldFilesExplicitSyncIsScopedAndRecoverable() {
  const key='jane_world_files_v1',original={version:1,activeWorldId:'fox',worlds:{fox:{canon:{setting:'before'},entries:[]}}};
  const finance={version:1,accounts:{cash:{balance:1234}}};
  const env=makeEnvironment({pathname:'/world-files.html',remoteValue:{},localValue:{},remoteStates:{[key]:original,wallet_accounts_v1:finance},localStates:{[key]:original,wallet_accounts_v1:finance}});
  await env.window.CloudSync.whenReady();
  const changed=clone(original);changed.worlds.fox.canon.setting='after';
  env.localStorage.setItem(key,JSON.stringify(changed));
  await env.window.CloudSync.syncKey(key);
  assert.deepEqual(currentRow(env,key).state_data,changed);
  assert.deepEqual(currentRow(env,'wallet_accounts_v1').state_data,finance);
  await assert.rejects(env.window.CloudSync.syncKey('calorie_log_db'),/invalid_sync_key/);
  const second=makeEnvironment({pathname:'/world-files.html',remoteValue:{},localValue:{},remoteStates:{[key]:changed},alreadyReloaded:true});
  await second.window.CloudSync.whenReady();
  assert.deepEqual(JSON.parse(second.localStorage.getItem(key)),changed);
}

async function testMediaSyncUsesOnlyItsOwnModuleKeys() {
  const cinema=[{id:'film',items:[{name:'Cinema title'}]}];
  const animation=[{id:'anime',items:[{name:'Animation title'}]}];
  const archive={version:1,shelves:['Animation'],events:[]};
  const env=makeEnvironment({pathname:'/cinema.html',search:'?module=animation&tab=list',remoteValue:{},localValue:{},
    remoteStates:{cinema_db:cinema,animation_db:[],animation_archive_v1:{}},alreadyReloaded:true});
  await env.window.CloudSync.whenReady();
  env.localStorage.setItem('animation_db',JSON.stringify(animation));
  env.localStorage.setItem('animation_archive_v1',JSON.stringify(archive));
  await env.window.CloudSync.syncKey('animation_db');
  await env.window.CloudSync.syncKey('animation_archive_v1');
  await assert.rejects(env.window.CloudSync.syncKey('cinema_db'),/invalid_sync_key/);
  assert.deepEqual(currentRow(env,'cinema_db').state_data,cinema);
  assert.deepEqual(currentRow(env,'animation_db').state_data,animation);
  assert.deepEqual(currentRow(env,'animation_archive_v1').state_data,archive);
  const reading=[{id:'book',items:[{name:'Book title'}]}];
  const bookArchive={version:1,shelves:['Books'],events:[]};
  const book=makeEnvironment({pathname:'/cinema.html',search:'?module=reading&tab=list',remoteValue:{},localValue:{},
    remoteStates:{cinema_db:cinema,animation_db:animation,reading_db:[],reading_archive_v1:{}},alreadyReloaded:true});
  await book.window.CloudSync.whenReady();
  book.localStorage.setItem('reading_db',JSON.stringify(reading));
  book.localStorage.setItem('reading_archive_v1',JSON.stringify(bookArchive));
  await book.window.CloudSync.syncKey('reading_db');
  await book.window.CloudSync.syncKey('reading_archive_v1');
  await assert.rejects(book.window.CloudSync.syncKey('cinema_db'),/invalid_sync_key/);
  await assert.rejects(book.window.CloudSync.syncKey('animation_db'),/invalid_sync_key/);
  assert.deepEqual(currentRow(book,'reading_db').state_data,reading);
  assert.deepEqual(currentRow(book,'reading_archive_v1').state_data,bookArchive);
  assert.deepEqual(currentRow(book,'cinema_db').state_data,cinema);
  assert.deepEqual(currentRow(book,'animation_db').state_data,animation);
  const second=makeEnvironment({pathname:'/cinema.html',remoteValue:{},localValue:{},
    remoteStates:{cinema_db:cinema,animation_db:animation,animation_archive_v1:archive},alreadyReloaded:true});
  await second.window.CloudSync.whenReady();
  await assert.rejects(second.window.CloudSync.syncKey('animation_db'),/invalid_sync_key/);
  assert.deepEqual(JSON.parse(second.localStorage.getItem('cinema_db')),cinema);
}

async function testTechoInventorySyncAndBackupKeepReferenceArchiveSeparate() {
  const M = require('../techo-inventory-model.js');
  const key = M.KEY;
  const archive = {version:4, items:[{id:'reference',name:'Original reference card'}], lists:[]};
  let original = M.createItem(M.empty(),{name:'mt',kind:'consumable'},'tape');
  original = M.createItem(original,{name:'Rollbahn',kind:'retained',remaining:'low'},'notebook');
  original = M.saveGroup(original,{name:'My set',primaryId:'notebook',memberIds:['tape']},null,'set');
  original = M.setRemaining(original,'notebook','finished',{date:'2026-11-30'});
  assert.equal(M.placement(M.itemById(original,'notebook')),'stock');
  assert.equal(M.itemById(original,'notebook').groupId,null);
  assert.equal(M.stockItems(original).length,2);
  assert.equal(original.history[0].item.id,'notebook');
  assert.equal(original.history[0].date,'2026-11-30');
  const env = makeEnvironment({pathname:'/techo.html',remoteValue:{},localValue:{},
    localStates:{techo_archive_db:archive},remoteStates:{techo_archive_db:archive,[key]:original},alreadyReloaded:true});
  await env.window.CloudSync.whenReady();
  assert.deepEqual(JSON.parse(env.localStorage.getItem(key)),original,'inventory arrives separately on another device');
  const changed = M.setRemaining(original,'tape','half');
  env.localStorage.setItem(key,JSON.stringify(changed));
  await env.window.CloudSync.syncKey(key);
  assert.deepEqual(currentRow(env,key).state_data,changed,'inventory is included in current-page syncing');
  assert.deepEqual(currentRow(env,'techo_archive_db').state_data,archive,'old Item/List remains unchanged');
  const snapshotKey = await env.window.CloudSync.createSnapshot('manual');
  const backup = currentRow(env,snapshotKey).state_data.states;
  assert.deepEqual(backup[key],changed,'a full snapshot contains inventory and its memberships');
  assert.deepEqual(backup[key].history,original.history,'using another item preserves the finished item record');
  assert.equal(backup[key].history[0].items,undefined);
  assert.deepEqual(backup.techo_archive_db,archive);
}

async function testStationeryEventLogAndTechoPurchaseSync() {
  const M=require('../stationery-events-model.js'),T=require('../techo-inventory-model.js');
  const prior=T.createItem(T.empty(),{name:'Existing item',kind:'durable',inUse:true},'old');
  const archive={version:4,items:[],lists:[]};
  const env=makeEnvironment({pathname:'/techo.html',remoteValue:{},localValue:{},
    localStates:{techo_archive_db:archive},remoteStates:{[T.KEY]:prior,techo_archive_db:archive},alreadyReloaded:true});
  await env.window.CloudSync.whenReady();
  assert.deepEqual(T.read(env.localStorage),prior);
  let log=M.newEvent(M.empty(),{name:'Fair',date:'2026-11-28',location:'Osaka'},'fair');
  log=M.addWish(log,'fair',{name:'Sold out tape',reason:'sold-out'},'wish');
  env.localStorage.setItem(M.KEY,JSON.stringify(log));
  const result=M.saveNewPurchase(env.localStorage,'fair',{name:'Notebook',kind:'durable'}, {id:'purchase',inventoryId:'new'});
  await env.window.CloudSync.syncKey(T.KEY);
  await env.window.CloudSync.syncKey(M.KEY);
  assert.deepEqual(currentRow(env,T.KEY).state_data,result.inventory);
  assert.deepEqual(currentRow(env,M.KEY).state_data,result.state);
  log=M.setCartActive(M.read(env.localStorage),'fair','wish',false);
  env.localStorage.setItem(M.KEY,JSON.stringify(log));
  await env.window.CloudSync.syncKey(M.KEY);
  assert.deepEqual(currentRow(env,T.KEY).state_data,result.inventory,'cart edit never alters physical inventory');
  assert.equal(currentRow(env,M.KEY).state_data.events[0].missed.length,1);
  assert.deepEqual(currentRow(env,'techo_archive_db').state_data,archive);
  const second=makeEnvironment({pathname:'/techo.html',remoteValue:{},localValue:{},remoteStates:{[M.KEY]:log,[T.KEY]:result.inventory},alreadyReloaded:true});
  await second.window.CloudSync.whenReady();
  assert.deepEqual(M.read(second.localStorage),log);
  assert.deepEqual(T.read(second.localStorage),result.inventory);
  const snapshot=await env.window.CloudSync.createSnapshot('manual');
  const states=currentRow(env,snapshot).state_data.states;
  assert.deepEqual(states[M.KEY],log);
  assert.deepEqual(states[T.KEY],result.inventory);
}

async function main() {
  await testRemotePullNotifiesOpenModulesAfterTheWholeBatch();
  await testCloudImageLateRequestCannotReplaceTheCurrentPhoto();
  await testExpiredCloudImageUrlsAreSignedAgain();
  await testStatusBadgeOnlyAppearsOnHomepage();
  await testNormalWriteCreatesHistory();
  await testStartupShrinkIsBlocked();
  await testUnrelatedPageDataIsNotPushed();
  await testLedgerTasksStaySeparateFromFinancialData();
  await testDietBodyAndWorldSyncIndependently();
  await testConcurrentWriteUsesCompareAndSwap();
  await testFullSnapshotCanBeRestoredSafely();
  await testActivityMergeAfterCloudPull();
  await testWorldFilesExplicitSyncIsScopedAndRecoverable();
  await testMediaSyncUsesOnlyItsOwnModuleKeys();
  await testTechoInventorySyncAndBackupKeepReferenceArchiveSeparate();
  await testStationeryEventLogAndTechoPurchaseSync();
  console.log('cloud-sync guard behavior: ok');
}

const watchdog = setTimeout(() => {
  console.error('cloud-sync guard tests did not finish');
  process.exitCode = 1;
}, 15000);
main().then(() => clearTimeout(watchdog)).catch(error => {
  clearTimeout(watchdog);
  console.error(error);
  process.exitCode = 1;
});

