import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';
import policy from '../policy.cjs';
import main from '../main.cjs';

test('native policy limits artwork and navigation, validates saved settings and retains visible screen bounds', () => {
  assert.equal(policy.trustedPage(policy.pageURL()), true);
  for (const value of ['https://evil.test/jane-companion.html', policy.SITE_BASE + 'index.html', policy.SITE_BASE + 'nested/jane-companion.html', 'javascript:alert(1)']) assert.equal(policy.trustedPage(value), false);
  assert.equal(policy.assetFile({ images: [{ id: 'bad', file: '../../secrets.png' }] }, 'bad'), null);
  assert.equal(policy.assetFile({ images: [{ id: 'ok', file: 'png/00_tea.png' }] }, 'ok'), 'png/00_tea.png');
  assert.deepEqual(policy.preferences({ extent: 999999, position: { x: 'bad', y: 1 } }), { extent: 320, onTop: true, lastAsset: '', showLabels: true });
  assert.equal(policy.preferences({ form: 'fox' }).form, 'fox');
  assert.equal(policy.appearance(policy.preferences({ form: '../private' }).form), 'human');
  assert.deepEqual(policy.clampBounds({ x: -9999, y: -1, width: 300, height: 400 }, { x: -1920, y: 0, width: 1920, height: 1080 }), { x: -2180, y: 0, width: 300, height: 400 });
  assert.deepEqual(policy.artworkSize({ width: 1000, height: 500 }, 320), { width: 344, height: 202 });
  assert.deepEqual(policy.artworkSize({ width: 1000, height: 500 }, 320, true), { width: 344, height: 330 });
});

function nativeFixture(directory) {
  const windows = [], handles = new Map(), listeners = new Map(), opened = [], launched = [], menus = [];
  let cursor = { x: 500, y: 500 };
  class Window extends EventEmitter {
    constructor(options) {
      super(); this.options = options; this.bounds = { x: options.x, y: options.y, width: options.width, height: options.height }; this.visible = false;
      this.webContents = new EventEmitter(); this.webContents.mainFrame = { url: '' }; this.webContents.send = (...args) => { this.lastMessage = args; };
      this.loads = [];
      this.webContents.setWindowOpenHandler = cb => { this.popupHandler = cb; }; this.webContents.getURL = () => this.webContents.mainFrame.url;
      windows.push(this);
    }
    loadURL(url) { this.loads.push(url); this.webContents.mainFrame.url = url; return Promise.resolve(); }
    loadFile(file) { return this.loadURL('file://' + file); }
    isDestroyed() { return false; } isVisible() { return this.visible; } showInactive() { this.visible = true; } hide() { this.visible = false; } focus() {}
    setBounds(value) { this.bounds = value; } getBounds() { return { ...this.bounds }; }
    setTitle(value) { this.title = value; } getTitle() { return this.title; } setAlwaysOnTop(value) { this.top = value; }
    setIgnoreMouseEvents(...args) { this.ignored = args; }
    close() { let prevented = false; this.emit('close', { preventDefault() { prevented = true; } }); if (!prevented) this.emit('closed'); }
  }
  const app = new EventEmitter(); app.whenReady = () => Promise.resolve(); app.getPath = () => directory; app.quit = () => { app.quitRequested = true; };
  const screen = new EventEmitter(), area = { x: 0, y: 0, width: 1920, height: 1080 };
  screen.getPrimaryDisplay = screen.getDisplayMatching = screen.getDisplayNearestPoint = () => ({ workArea: area }); screen.getCursorScreenPoint = () => cursor;
  const nativeSession = new EventEmitter(); nativeSession.setPermissionRequestHandler = cb => { nativeSession.permission = cb; }; nativeSession.setPermissionCheckHandler = cb => { nativeSession.check = cb; };
  class Tray extends EventEmitter { setToolTip(value) { this.tooltip = value; } }
  const electron = { app, BrowserWindow: Window, ipcMain: { handle: (name, cb) => handles.set(name, cb), on: (name, cb) => listeners.set(name, cb) },
    Menu: { buildFromTemplate(template) { menus.push(template); return { popup() {} }; } }, Tray, nativeImage: { createFromPath: () => ({ resize() { return this; } }) },
    screen, shell: { openExternal: url => opened.push(url), openPath: async file => { launched.push(file); return ''; }, readShortcutLink: () => ({ target: path.join(directory, 'installed.exe') }) },
    dialog: { showMessageBox: async () => ({}), showOpenDialog: async () => ({ canceled: true }) },
    session: { fromPartition: () => nativeSession }, powerMonitor: new EventEmitter() };
  return { electron, windows, handles, listeners, opened, launched, menus, nativeSession, cursor(value) { cursor = value; } };
}

test('shape selection preserves current logical state, open panels and local preferences', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'jane-forms-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const assets = path.join(directory, 'assets'); fs.mkdirSync(path.join(assets, 'png'), { recursive: true });
  const manifest = { version: 1, states: { home: { tea: 'png/00_tea.png' } }, images: [
    { id: '00_tea', file: 'png/00_tea.png', width: 1000, height: 1400 }
  ] };
  fs.writeFileSync(path.join(assets, 'manifest.json'), JSON.stringify(manifest));
  fs.writeFileSync(path.join(assets, 'png/00_tea.png'), 'fixture-png');
  const bytes = Buffer.from('RIFF0000WEBPfixture');
  const fox = { format: 'jane-fox-art-v1', images: [{ id: '00_tea', width: 500, height: 350,
    data: bytes.toString('base64'), sha256: crypto.createHash('sha256').update(bytes).digest('hex') }] };
  assert.ok(policy.foxArtwork(manifest, fox));
  for (const bad of [
    { ...fox, images: [] },
    { ...fox, images: [{ ...fox.images[0], id: '../private' }] },
    { ...fox, images: [{ ...fox.images[0], sha256: 'a'.repeat(64) }] }
  ]) assert.equal(policy.foxArtwork(manifest, bad), null);
  fs.writeFileSync(path.join(directory, 'companion-window.json'), JSON.stringify({ extent: 220, showLabels: false }));
  const f = nativeFixture(directory), companion = main.createCompanion(f.electron, { assetRoot: assets, foxArtwork: fox });
  await companion.ready;
  const pet = companion.getWindow(), valid = { sender: pet.webContents, senderFrame: pet.webContents.mainFrame };
  const invoke = name => f.handles.get(name);
  const select = async form => {
    await f.listeners.get('jane:menu')(valid);
    const menu = f.menus.at(-1).find(x => x.label === '形态');
    const choice = menu.submenu.find(x => x.label === (form === 'fox' ? '狐狐' : '人形'));
    await choice.click();
  };
  assert.equal(invoke('jane:manifest')(valid).form, 'human');
  assert.deepEqual(invoke('jane:manifest')(valid).states, manifest.states);
  f.listeners.get('jane:frame')(valid, { assetId: '00_tea', label: '喝茶', conversation: true, sideLayout: true, formAware: true });
  const before = pet.loads.length;
  await select('fox');
  assert.equal(pet.loads.length, before, 'switching must not reload an open mailbox');
  assert.deepEqual(pet.lastMessage, ['jane:form', 'fox']);
  assert.equal(invoke('jane:artwork')(valid, '00_tea'), 'data:image/webp;base64,' + fox.images[0].data);
  assert.deepEqual(invoke('jane:manifest')(valid).images[0], { id: '00_tea', file: 'png/00_tea.png', width: 500, height: 350 });
  assert.deepEqual(invoke('jane:manifest')(valid).states, manifest.states);
  let saved = JSON.parse(fs.readFileSync(path.join(directory, 'companion-window.json')));
  assert.equal(saved.form, 'fox'); assert.equal(saved.extent, 220); assert.equal(saved.lastAsset, '00_tea');
  assert.equal(saved.showLabels, false); assert.ok(saved.artworkAnchor);
  await select('human');
  assert.match(invoke('jane:artwork')(valid, '00_tea'), /^data:image\/png;base64,/);
  assert.equal(pet.loads.length, before);
  assert.equal(pet.getTitle(), 'Jane · 喝茶');
  // An older cached renderer has no appearance event listener.
  f.listeners.get('jane:frame')(valid, { assetId: '00_tea', label: '喝茶', conversation: false, sideLayout: true });
  await select('fox');
  assert.match(pet.loads.at(-1), /formView=fox/);
  const restarted = nativeFixture(directory), fresh = main.createCompanion(restarted.electron, { assetRoot: assets, foxArtwork: fox });
  await fresh.ready;
  const w = fresh.getWindow();
  assert.equal(restarted.handles.get('jane:manifest')({ sender: w.webContents, senderFrame: w.webContents.mainFrame }).form, 'fox');
});

test('signed fox release is downloaded once, rejects changed bytes and opens from its verified offline cache', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'jane-art-cache-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const assets = path.join(directory, 'assets'); fs.mkdirSync(path.join(assets, 'png'), { recursive: true });
  const manifest = { version: 1, states: {}, images: [{ id: '00_tea', file: 'png/00_tea.png', width: 100, height: 150 }] };
  fs.writeFileSync(path.join(assets, 'manifest.json'), JSON.stringify(manifest));
  fs.writeFileSync(path.join(assets, 'png/00_tea.png'), 'fixture-png');
  const data = Buffer.from('RIFF0000WEBPfixture');
  const bytes = Buffer.from(JSON.stringify({ format: 'jane-fox-art-v1', images: [{ id: '00_tea', width: 180, height: 140,
    data: data.toString('base64'), sha256: crypto.createHash('sha256').update(data).digest('hex') }] }));
  const release = { format: 'jane-fox-release-v1', bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
  let requests = 0, altered = true, finish;
  const f = nativeFixture(directory), companion = main.createCompanion(f.electron, { assetRoot: assets, foxRelease: release,
    foxFetcher: async (url, init) => {
      requests++;
      assert.equal(url, policy.SITE_BASE + 'desktop-companion/fox-artwork-v1.json'); assert.equal(init.redirect, 'error');
      if (altered) return new Response(Buffer.alloc(bytes.length, 65));
      if (finish) await finish.promise;
      return new Response(bytes);
    } });
  await companion.ready;
  const pet = companion.getWindow(), valid = { sender: pet.webContents, senderFrame: pet.webContents.mainFrame };
  const api = f.handles.get('jane:manifest');
  await f.listeners.get('jane:menu')(valid);
  const items = f.menus.at(-1).find(x => x.label === '形态').submenu, human = items[0], fox = items[1];
  await fox.click();
  assert.equal(api(valid).form, 'human', 'invalid bytes do not change appearance');
  altered = false;
  let releaseDownload; finish = { promise: new Promise(resolve => { releaseDownload = resolve; }) };
  const first = fox.click(), second = fox.click(); await human.click(); releaseDownload();
  await Promise.all([first, second]);
  assert.equal(api(valid).form, 'human', 'later user choice wins over the completed download');
  assert.equal(requests, 2, 'simultaneous choices share one download');
  await fox.click();
  assert.equal(api(valid).form, 'fox'); assert.equal(requests, 2);
  assert.equal(f.handles.get('jane:artwork')(valid, '00_tea'), 'data:image/webp;base64,' + data.toString('base64'));
  const r = nativeFixture(directory), reboot = main.createCompanion(r.electron, { assetRoot: assets, foxRelease: release,
    foxFetcher: async () => { throw Error('No network needed'); } });
  await reboot.ready;
  const window = reboot.getWindow();
  assert.equal(r.handles.get('jane:manifest')({ sender: window.webContents, senderFrame: window.webContents.mainFrame }).form, 'fox');
});

function startupFixture() {
  const executable = 'C:\\Users\\Milo\\Desktop\\Jane Companion\\Jane Companion.exe';
  const writes = [], dialogs = [], state = { registered: false, approved: false, defaultRegistered: false, extraItems: [] };
  const app = { isPackaged: true,
    getPath(key) { assert.equal(key, 'exe'); return executable; },
    getLoginItemSettings(target) {
      assert.deepEqual(target, { path: executable, args: [] });
      // Electron's openAtLogin queries the default AppUserModelID, even when
      // setLoginItemSettings wrote a custom name. launchItems lists both.
      const launchItems = [...(state.registered ? [{ name: 'Jane Companion', scope: 'user', path: executable, args: [], enabled: state.approved }] : []), ...state.extraItems];
      return { openAtLogin: state.defaultRegistered, executableWillLaunchAtLogin: launchItems.some(item => item.enabled), launchItems };
    },
    setLoginItemSettings(value) {
      writes.push(value); state.registered = value.openAtLogin; state.approved = value.enabled;
    }
  };
  const dialog = { async showMessageBox(value) { dialogs.push(value); } };
  return { app, dialog, writes, dialogs, state, executable, menu: () => main.startupMenuItems(app, dialog, 'win32')[0] };
}

test('startup is opt-in and uses the stable packaged executable for enable and disable', async () => {
  const f = startupFixture(), item = f.menu();
  assert.equal(item.label, '开机自动启动'); assert.equal(item.checked, false); assert.deepEqual(f.writes, []);
  item.checked = true; await item.click(item);
  assert.deepEqual(f.writes[0], { path: f.executable, args: [], name: 'Jane Companion', openAtLogin: true, enabled: true });
  assert.equal(item.checked, true); assert.equal(f.menu().checked, true, 'a fresh menu reads persisted OS state');
  const disable = f.menu(); disable.checked = false; await disable.click(disable);
  assert.equal(f.writes[1].openAtLogin, false); assert.equal(f.writes[1].path, f.executable); assert.equal(f.menu().checked, false);
  assert.deepEqual(f.dialogs, []);
});

test('startup reflects Task Manager changes and can explicitly enable a disabled entry again', async () => {
  const f = startupFixture(); f.state.registered = true; f.state.approved = false;
  const item = f.menu(); assert.equal(item.checked, false); assert.deepEqual(f.writes, []);
  item.checked = true; await item.click(item); assert.equal(f.state.approved, true); assert.equal(f.menu().checked, true);
  f.state.approved = false; assert.equal(f.menu().checked, false, 'external disabling is not overwritten at startup or menu open');
});

test('startup recognizes an already-saved custom entry while the default openAtLogin flag is false', () => {
  const f = startupFixture(); f.state.registered = true; f.state.approved = true;
  assert.equal(f.app.getLoginItemSettings({ path: f.executable, args: [] }).openAtLogin, false);
  assert.equal(f.menu().checked, true, 'a 0.1.6 registration survives the corrected read without another write');
  assert.deepEqual(f.writes, []);
});

test('startup does not mistake another user or machine entry for the companion entry', async () => {
  const f = startupFixture(); f.state.defaultRegistered = true;
  f.state.extraItems = [{ name: 'electron.app.Other', scope: 'user', enabled: true }, { name: 'Jane Companion', scope: 'machine', enabled: true }];
  assert.equal(f.menu().checked, false);
  f.state.registered = true; f.state.approved = true;
  const item = f.menu(); item.checked = false; await item.click(item);
  assert.equal(f.menu().checked, false, 'disabling our entry succeeds even while another entry keeps the broad executable flag true');
  assert.equal(f.state.extraItems.length, 2); assert.deepEqual(f.dialogs, []);
});

test('startup registration failures restore the OS setting and report the error', async () => {
  for (const write of [() => { throw Error('registry unavailable'); }, () => {}]) {
    const f = startupFixture(); f.app.setLoginItemSettings = write;
    const item = f.menu(); item.checked = true; await item.click(item);
    assert.equal(item.checked, false); assert.equal(f.dialogs.length, 1); assert.equal(f.dialogs[0].message, '未能更改开机启动设置');
  }
  const f = startupFixture(); f.app.getLoginItemSettings = () => { throw Error('registry unavailable'); };
  assert.equal(f.menu().enabled, false); assert.deepEqual(f.writes, []);
  f.app.getLoginItemSettings = () => ({ openAtLogin: true, executableWillLaunchAtLogin: true });
  assert.equal(f.menu().enabled, false, 'the legacy flags cannot verify our named entry without launchItems');
  const failedRemoval = startupFixture(); failedRemoval.state.registered = true; failedRemoval.state.approved = true;
  failedRemoval.app.setLoginItemSettings = () => {};
  const item = failedRemoval.menu(); item.checked = false; await item.click(item);
  assert.equal(item.checked, true); assert.equal(failedRemoval.dialogs.length, 1);
});

test('startup control is absent in development and on unsupported platforms', () => {
  const f = startupFixture();
  assert.deepEqual(main.startupMenuItems(f.app, f.dialog, 'linux'), []);
  assert.deepEqual(main.startupMenuItems(f.app, f.dialog, 'darwin'), []);
  f.app.isPackaged = false; assert.deepEqual(main.startupMenuItems(f.app, f.dialog, 'win32'), []);
  assert.deepEqual(f.writes, []);
});

test('native shell validates IPC, preserves login and dragging, opens only the locally selected application', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'jane-companion-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const assets = path.join(directory, 'assets'); fs.mkdirSync(path.join(assets, 'png'), { recursive: true });
  fs.writeFileSync(path.join(assets, 'manifest.json'), JSON.stringify({ version: 1, states: {}, images: [{ id: '00_tea', file: 'png/00_tea.png', width: 1000, height: 1400 }] }));
  fs.writeFileSync(path.join(assets, 'png/00_tea.png'), 'fixture-png');
  const installed = path.join(directory, '夹缝空间.lnk'); fs.writeFileSync(installed, 'fixture-shortcut');
  fs.writeFileSync(path.join(directory, 'companion-window.json'), JSON.stringify({ programPath: installed }));
  const f = nativeFixture(directory), companion = main.createCompanion(f.electron, { assetRoot: assets }); await companion.ready;
  const pet = companion.getWindow(), valid = { sender: pet.webContents, senderFrame: pet.webContents.mainFrame };
  assert.equal(pet.options.transparent, true); assert.equal(pet.options.frame, false); assert.equal(pet.options.skipTaskbar, true);
  assert.equal(pet.options.webPreferences.sandbox, true); assert.equal(pet.options.webPreferences.contextIsolation, true); assert.equal(pet.options.webPreferences.nodeIntegration, false);
  assert.equal(pet.options.webPreferences.backgroundThrottling, false); assert.deepEqual(pet.popupHandler(), { action: 'deny' });
  assert.equal(f.nativeSession.check(), false);
  assert.throws(() => f.handles.get('jane:manifest')({ sender: {}, senderFrame: valid.senderFrame }), /Untrusted/);
  assert.throws(() => f.handles.get('jane:manifest')({ sender: valid.sender, senderFrame: { url: policy.pageURL() } }), /Untrusted/, 'even an iframe at the same URL is denied');
  assert.equal(f.handles.get('jane:manifest')(valid).images.length, 1);
  assert.match(f.handles.get('jane:artwork')(valid, '00_tea'), /^data:image\/png;base64,/);
  assert.throws(() => f.handles.get('jane:artwork')(valid, '../../private'), /Unknown/);
  await f.listeners.get('jane:open')(valid, 'https://evil.test'); assert.deepEqual(f.launched, [installed]); assert.deepEqual(f.opened, []);
  await f.listeners.get('jane:open')({ sender: {}, senderFrame: valid.senderFrame }, installed); assert.deepEqual(f.launched, [installed]);
  const initial = pet.getBounds(); f.listeners.get('jane:drag')(valid, 'start'); f.cursor({ x: 550, y: 550 }); f.listeners.get('jane:drag')(valid, 'move'); f.listeners.get('jane:drag')(valid, 'end');
  assert.equal(pet.getBounds().x, initial.x + 50); assert.equal(pet.getBounds().y, initial.y + 50);
  assert.ok(JSON.parse(fs.readFileSync(path.join(directory, 'companion-window.json'))).position);
  const resting = pet.getBounds();
  f.listeners.get('jane:frame')(valid, { assetId: '00_tea', label: '在家', bubble: true });
  assert.deepEqual(pet.getBounds(), { ...resting, y: resting.y - 128, height: resting.height + 128 }, 'speech leaves the artwork anchored');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(directory, 'companion-window.json'))).position, { x: resting.x, y: resting.y });
  f.listeners.get('jane:drag')(valid, 'start'); f.cursor({ x: 565, y: 560 }); f.listeners.get('jane:drag')(valid, 'move'); f.listeners.get('jane:drag')(valid, 'end');
  const movedResting = { ...resting, x: resting.x + 15, y: resting.y + 10 };
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(directory, 'companion-window.json'))).position, { x: movedResting.x, y: movedResting.y }, 'quit with speech open retains the resting position');
  f.listeners.get('jane:frame')(valid, { assetId: '00_tea', label: '在家', bubble: false });
  assert.deepEqual(pet.getBounds(), movedResting, 'closing speech restores the window size');
  assert.equal(f.handles.get('jane:manifest')(valid).messageInset, 360);
  f.listeners.get('jane:frame')(valid, { assetId: '00_tea', label: '在家', conversation: true });
  assert.equal(pet.getBounds().height, movedResting.height + 360);
  assert.equal(pet.getBounds().width, Math.max(movedResting.width, 300));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(directory, 'companion-window.json'))).position, { x: movedResting.x, y: movedResting.y });
  f.listeners.get('jane:frame')(valid, { assetId: '00_tea', label: '在家', conversation: false });
  assert.deepEqual(pet.getBounds(), movedResting, 'message panel keeps the resting position, including narrow artwork');
  f.listeners.get('jane:login')(valid); const login = f.windows[1]; assert.equal(login.options.webPreferences.partition, pet.options.webPreferences.partition);
  assert.equal(login.options.webPreferences.preload, undefined);
  assert.equal(login.webContents.getURL(), policy.SITE_BASE + 'login.html?next=jane-companion.html');
  let prevented = false; login.webContents.emit('will-navigate', { preventDefault() { prevented = true; } }, policy.pageURL());
  assert.equal(prevented, true); assert.equal(pet.isVisible(), true); assert.deepEqual(pet.lastMessage, ['jane:refresh']);
  let blocked = false; pet.webContents.emit('will-navigate', { preventDefault() { blocked = true; } }, 'https://evil.test'); assert.equal(blocked, true);
  await f.listeners.get('jane:menu')(valid); f.menus.at(-1).find(item => item.label === '退出').click(); assert.equal(f.electron.app.quitRequested, true);
});

test('adaptive native layout follows the artwork across monitor halves, scales speech and restores its saved foot anchor', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'jane-layout-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const assets = path.join(directory, 'assets'); fs.mkdirSync(assets);
  fs.writeFileSync(path.join(assets, 'manifest.json'), JSON.stringify({ version: 1, images: [{ id: '00_tea', file: 'png/00_tea.png', width: 1000, height: 1400 }] }));
  fs.writeFileSync(path.join(directory, 'companion-window.json'), JSON.stringify({ extent: 320, artworkAnchor: { x: 650, y: 1040 }, position: { x: 524, y: 708 } }));
  const f = nativeFixture(directory), companion = main.createCompanion(f.electron, { assetRoot: assets }); await companion.ready;
  const pet = companion.getWindow(), valid = { sender: pet.webContents, senderFrame: pet.webContents.mainFrame };
  const frame = extra => f.listeners.get('jane:frame')(valid, { assetId: '00_tea', label: '在家看书', sideLayout: true, ...extra });
  const scene = () => { assert.equal(pet.lastMessage[0], 'jane:layout'); return pet.lastMessage[1]; };
  const foot = () => { const v = scene(), b = pet.getBounds(); return { x: b.x + v.art.x + v.art.width / 2, y: b.y + v.art.y + v.art.height }; };
  frame(); assert.equal(scene().side, 'right'); assert.deepEqual(foot(), { x: 650, y: 1040 });
  f.listeners.get('jane:drag')(valid, 'start'); f.cursor({ x: 1000, y: 500 }); f.listeners.get('jane:drag')(valid, 'move');
  assert.equal(scene().side, 'left'); assert.deepEqual(foot(), { x: 1150, y: 1040 }, 'window flips while art follows native pointer delta');
  f.listeners.get('jane:drag')(valid, 'end');
  const resting = foot(); frame({ bubble: true, speechHeight: 235 });
  assert.deepEqual(foot(), resting); assert.ok(scene().speech.y >= 0);
  assert.equal(scene().speech.height, 235); assert.equal(scene().speech.y + scene().speech.height, scene().art.y - 10);
  await f.listeners.get('jane:menu')(valid);
  f.menus.at(-1).find(item => item.label === '大小').submenu.find(item => item.label === '小').click();
  assert.equal(scene().scale, 220 / 320); assert.equal(scene().speech.height, 235 * 220 / 320); assert.deepEqual(foot(), resting);
  frame({ conversation: true }); assert.deepEqual(foot(), resting);
  assert.equal(scene().conversation.y + scene().conversation.height + 8 * scene().scale, scene().dock.y);
  const prefs = JSON.parse(fs.readFileSync(path.join(directory, 'companion-window.json')));
  assert.deepEqual(prefs.artworkAnchor, resting, 'quitting with an open panel saves the art anchor, not the expanded window');
  assert.equal(f.handles.get('jane:manifest')(valid).sideLayout, 2);
  assert.equal(f.handles.get('jane:manifest')(valid).manualVisibility, true);
  const visibility = f.menus.at(-1).find(item => item.label === '显示状态／留言');
  assert.equal(visibility.checked, true); visibility.click({ checked: false });
  assert.equal(scene().dockVisible, false); assert.deepEqual(foot(), resting);
  assert.equal(JSON.parse(fs.readFileSync(path.join(directory, 'companion-window.json'))).showLabels, false);
  assert.deepEqual(f.handles.get('jane:manifest')(valid).layout, scene(), 'hosted UI reload receives current geometry without waiting for a changed state');
  const next = nativeFixture(directory), resumed = main.createCompanion(next.electron, { assetRoot: assets }); await resumed.ready;
  const nextPet = resumed.getWindow(); next.listeners.get('jane:frame')({ sender: nextPet.webContents, senderFrame: nextPet.webContents.mainFrame }, { assetId: '00_tea', sideLayout: true });
  const view = nextPet.lastMessage[1], bounds = nextPet.getBounds();
  assert.equal(view.scale, 220 / 320); assert.equal(bounds.x + view.art.x + view.art.width / 2, resting.x); assert.equal(bounds.y + view.art.y + view.art.height, resting.y);
  assert.equal(view.dockVisible, false, 'visibility choice survives a full restart');
  await next.listeners.get('jane:menu')({ sender: nextPet.webContents, senderFrame: nextPet.webContents.mainFrame });
  const show = next.menus.at(-1).find(item => item.label === '显示状态／留言'); assert.equal(show.checked, false); show.click({ checked: true });
  assert.equal(nextPet.lastMessage[1].dockVisible, true, 'native menu can show the tags again');
  frame({ sideLayout: false }); assert.equal(pet.getBounds().height, policy.artworkSize({ width: 1000, height: 1400 }, 220).height, 'offline/old UI keeps legacy layout');
});
