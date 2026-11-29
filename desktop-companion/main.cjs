'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const policy = require('./policy.cjs');
const { createProgramLauncher } = require('./program-launcher.cjs');
// The signed core pins the size and digest of the versioned image pack.
const FOX_ARTWORK_RELEASE = /* fox-artwork-release */ null;
const FOX_ARTWORK_NAME = 'fox-artwork-v1.json';
const FOX_ARTWORK_URL = new URL('desktop-companion/' + FOX_ARTWORK_NAME, policy.SITE_BASE).href;

// Query Windows each time the menu opens, including changes made in Task Manager.
// The executable stays in the portable app; signed core updates live elsewhere.
function startupMenuItems(app, dialog, platform = process.platform) {
  if (platform !== 'win32' || !app.isPackaged || typeof app.getLoginItemSettings !== 'function' || typeof app.setLoginItemSettings !== 'function') return [];
  const target = { path: app.getPath('exe'), args: [] }, name = 'Jane Companion';
  function enabled() {
    const settings = app.getLoginItemSettings(target);
    // openAtLogin only checks Electron's default AppUserModelID entry. Our
    // custom Run value must be read directly, including its startup approval.
    if (!Array.isArray(settings.launchItems)) throw Error('Startup entries unavailable');
    const entry = settings.launchItems.find(item => item.name === name && item.scope === 'user');
    return entry?.enabled === true;
  }
  let checked;
  try { checked = enabled(); }
  catch { return [{ label: '开机自动启动（暂时不可用）', enabled: false }]; }
  return [{ label: '开机自动启动', type: 'checkbox', checked,
    click: async item => {
      const requested = item.checked === true;
      try {
        app.setLoginItemSettings({ ...target, name, openAtLogin: requested, enabled: requested });
        item.checked = enabled();
        if (item.checked !== requested) throw Error('Startup setting was not saved');
      } catch {
        try { item.checked = enabled(); } catch { item.checked = checked; }
        await dialog.showMessageBox({ type: 'error', title: 'Jane Companion', message: '未能更改开机启动设置',
          detail: '无法确认这次更改是否生效，请稍后重试。', buttons: ['知道了'] });
      }
    }
  }];
}

function createCompanion(electron, options = {}) {
  const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen, shell, session, powerMonitor, dialog } = electron;
  const assetRoot = options.assetRoot || path.join(__dirname, 'assets');
  const manifest = JSON.parse(fs.readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8'));
  const foxRelease = options.foxRelease || FOX_ARTWORK_RELEASE;
  let foxPack = policy.foxArtwork(manifest, options.foxArtwork), foxPending, formSequence = 0;
  const foxAvailable = !!foxPack || policy.validFoxRelease(foxRelease);
  const base = options.baseURL || policy.SITE_BASE;
  const targetURL = new URL(policy.pageURL(base));
  targetURL.searchParams.set('desktop', options.coreVersion || '0.1.12');
  const target = targetURL.href;
  const fallbackPath = path.join(__dirname, 'offline.html'), fallback = pathToFileURL(fallbackPath).href;
  const partition = 'persist:jane-companion-v1';
  let pet, loginWindow, tray, prefs = {}, quitting = false, drag = null, ignored = null, current, bubble = 0;
  let adaptive = false, anchor, layout, spokenHeight = 208, formAware = false;
  const imageCache = new Map();
  const prefsPath = () => path.join(app.getPath('userData'), 'companion-window.json');
  const foxCachePath = () => path.join(app.getPath('userData'), 'companion-artwork', 'fox-' + foxRelease.sha256 + '.json');
  function localFoxPack() {
    if (foxPack || !policy.validFoxRelease(foxRelease)) return foxPack;
    for (const filename of [path.join(assetRoot, FOX_ARTWORK_NAME), foxCachePath()]) {
      try {
        if (fs.statSync(filename).size !== foxRelease.bytes) continue;
        const pack = policy.verifiedFoxArtwork(manifest, fs.readFileSync(filename), foxRelease);
        if (pack) { foxPack = pack; return pack; }
      } catch {}
    }
    return null;
  }
  async function fetchFoxPack() {
    if (localFoxPack()) return foxPack;
    if (foxPending) return foxPending;
    if (!policy.validFoxRelease(foxRelease)) throw Error('Fox artwork unavailable');
    foxPending = (async () => {
      const fetcher = options.foxFetcher || ((url, init) => electron.net.fetch(url, init));
      const response = await fetcher(FOX_ARTWORK_URL, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(25000) });
      if (!response.ok || Number(response.headers?.get('content-length')) > foxRelease.bytes || !response.body) throw Error('Fox artwork unavailable');
      const reader = response.body.getReader(), chunks = []; let length = 0;
      try {
        while (true) {
          const part = await reader.read(); if (part.done) break;
          length += part.value.length; if (length > foxRelease.bytes) throw Error('Fox artwork too large');
          chunks.push(Buffer.from(part.value));
        }
      } finally { await reader.cancel().catch(() => {}); }
      const bytes = Buffer.concat(chunks), pack = policy.verifiedFoxArtwork(manifest, bytes, foxRelease);
      if (!pack) throw Error('Fox artwork checksum mismatch');
      try {
        const file = foxCachePath(), temporary = file + '.new';
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(temporary, bytes); fs.renameSync(temporary, file);
      } catch { /* verified in-memory art remains usable until restart */ }
      foxPack = pack;
      return pack;
    })().finally(() => { foxPending = null; });
    return foxPending;
  }
  function form() { return foxPack ? policy.appearance(prefs.form) : 'human'; }
  function imageFor(id) {
    const image = manifest.images.find(entry => entry.id === id);
    if (!image) return null;
    const fox = form() === 'fox' && foxPack.get(id);
    return fox ? { ...image, width: fox.width, height: fox.height, form: 'fox' } : { ...image, form: 'human' };
  }
  function save() { try { fs.mkdirSync(path.dirname(prefsPath()), { recursive: true }); fs.writeFileSync(prefsPath(), JSON.stringify(prefs)); } catch {} }
  const launcher = createProgramLauncher({ app, shell, dialog, Menu, preferences: () => prefs, save, getWindow: () => pet });
  function authorize(event) {
    return !!pet && !pet.isDestroyed() && event.sender === pet.webContents && event.senderFrame === pet.webContents.mainFrame &&
      policy.trustedPage(event.senderFrame?.url || '', base, fallback);
  }
  function hit(opaque) {
    if (!pet || pet.isDestroyed()) return;
    const next = !opaque && process.platform !== 'linux';
    if (next !== ignored) { ignored = next; pet.setIgnoreMouseEvents(next, { forward: true }); }
  }
  function show() { if (pet && !pet.isDestroyed()) { pet.showInactive(); pet.webContents.send('jane:refresh'); } }
  function rememberPosition() {
    const placed = pet.getBounds(), resting = policy.artworkSize(current, prefs.extent || 320);
    if (adaptive) {
      prefs.artworkAnchor = { ...anchor };
      prefs.position = { x: Math.round(anchor.x - resting.width / 2), y: Math.round(anchor.y - resting.height + 30) };
    } else {
      prefs.position = { x: placed.x + Math.floor(placed.width / 2) - Math.floor(resting.width / 2), y: placed.y + bubble };
      anchor = { x: placed.x + placed.width / 2, y: placed.y + placed.height - 30 };
      prefs.artworkAnchor = { ...anchor };
    }
  }
  function arrange() {
    const size = policy.artworkSize(current, prefs.extent || 320);
    const area = screen.getDisplayMatching({ x: Math.round(anchor.x - size.width / 2), y: Math.round(anchor.y - size.height), ...size }).workArea;
    layout = policy.companionLayout(current, prefs.extent || 320, anchor, area, { bubble: bubble === 128, conversation: bubble === 360, speechHeight: spokenHeight, showLabels: prefs.showLabels !== false });
    pet.setBounds(layout.bounds); pet.webContents.send('jane:layout', layout.view);
  }
  function resize(image) {
    if (adaptive) { arrange(); rememberPosition(); return; }
    const previous = pet.getBounds(), size = policy.artworkSize(image, prefs.extent || 320, bubble);
    const desired = { x: previous.x + Math.floor(previous.width / 2) - Math.floor(size.width / 2), y: previous.y + previous.height - size.height, ...size };
    pet.setBounds(policy.clampBounds(desired, screen.getDisplayMatching(desired).workArea));
    rememberPosition();
  }
  async function switchForm(next, reportFailure = true) {
    if (!foxAvailable || !['human', 'fox'].includes(next)) return;
    const sequence = ++formSequence;
    if (next === 'fox' && !foxPack) {
      try { await fetchFoxPack(); }
      catch {
        if (reportFailure && sequence === formSequence && !quitting) await dialog.showMessageBox({ type: 'info', title: 'Jane Companion',
          message: '狐狐素材暂时无法下载', detail: '保持当前形态，稍后可以再次切换。', buttons: ['知道了'] });
        return;
      }
    }
    if (sequence !== formSequence || quitting || (prefs.form === next && current?.form === next)) return;
    prefs.form = next;
    drag = null;
    if (current) { current = imageFor(current.id); resize(current); }
    save();
    // New hosted and offline UIs repaint their current logical frame without
    // reinitializing the mailbox. Older cached pages can reload once.
    if (formAware) pet.webContents.send('jane:form', next);
    else {
      if (pet.webContents.getURL() === fallback) pet.loadFile(fallbackPath);
      else { const url = new URL(target); url.searchParams.set('formView', next); pet.loadURL(url.href); }
    }
  }
  function openProgram() { return launcher.open(); }
  function login() {
    if (loginWindow && !loginWindow.isDestroyed()) { loginWindow.focus(); return; }
    loginWindow = new BrowserWindow({ width: 470, height: 630, title: '登录现有账号 · Jane Companion', autoHideMenuBar: true,
      icon: path.join(__dirname, 'icon.png'), webPreferences: { partition, sandbox: true, contextIsolation: true, nodeIntegration: false } });
    loginWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    loginWindow.webContents.on('will-navigate', (event, url) => {
      if (policy.trustedPage(url, base)) {
        event.preventDefault(); loginWindow.close(); show(); return;
      }
      const expected = new URL('login.html', base), actual = new URL(url);
      if (actual.origin !== expected.origin || actual.pathname !== expected.pathname) event.preventDefault();
    });
    loginWindow.on('closed', () => { loginWindow = null; });
    loginWindow.loadURL(new URL('login.html?next=jane-companion.html', base).href);
  }
  async function menu() {
    const template = [
      { label: '打开程序', click: openProgram },
      { label: '双击打开', submenu: await launcher.menuItems() },
      { label: '登录同步账号', click: login },
      { label: '立即刷新状态', click: () => { show(); pet.loadURL(target); } },
      ...(options.updates ? [{ label: '检查在线更新', click: () => options.updates.check(true) }] : []),
      ...startupMenuItems(app, dialog),
      { type: 'separator' },
      ...(foxAvailable ? [{ label: '形态', submenu: [['人形', 'human'], ['狐狐', 'fox']].map(([label, value]) => ({
        label, type: 'radio', checked: form() === value, click: () => switchForm(value) })) }] : []),
      { label: '大小', submenu: [['小', 220], ['中', 320], ['大', 440]].map(([label, extent]) => ({ label, type: 'radio', checked: (prefs.extent || 320) === extent,
        click: () => { prefs.extent = extent; if (current) resize(current); save(); } })) },
      { label: '显示状态／留言', type: 'checkbox', checked: prefs.showLabels !== false,
        click: item => { prefs.showLabels = item.checked === true; if (adaptive) arrange(); save(); } },
      { label: '保持置顶', type: 'checkbox', checked: prefs.onTop !== false, click: item => { prefs.onTop = item.checked; pet.setAlwaysOnTop(item.checked); save(); } },
      { label: pet.isVisible() ? '暂时隐藏' : '显示 Jane', click: () => pet.isVisible() ? pet.hide() : show() },
      { type: 'separator' }, { label: '退出', click: () => { quitting = true; app.quit(); } }
    ];
    return Menu.buildFromTemplate(template);
  }
  async function showMenu(withWindow = true) { (await menu()).popup(withWindow ? { window: pet } : {}); }
  ipcMain.handle('jane:manifest', event => {
    if (!authorize(event)) throw new Error('Untrusted companion frame');
    return { version: manifest.version, nativeVersion: options.coreVersion || '0.1.12', dialogueInset: 128, messageInset: 360, sideLayout: 2, manualVisibility: true, layout: adaptive ? layout.view : null, onlineUpdates: !!options.updates, states: manifest.states, default_image: manifest.default_image,
      form: form(), forms: foxAvailable ? ['human', 'fox'] : ['human'],
      images: manifest.images.map(entry => { const { id, file, width, height } = imageFor(entry.id); return { id, file, width, height }; }) };
  });
  ipcMain.handle('jane:artwork', (event, id) => {
    if (!authorize(event)) throw new Error('Untrusted companion frame');
    const relative = policy.assetFile(manifest, id);
    if (!relative) throw new Error('Unknown artwork');
    if (form() === 'fox') return 'data:image/webp;base64,' + foxPack.get(id).data;
    if (!imageCache.has(id)) {
      const bytes = fs.readFileSync(path.join(assetRoot, relative));
      if (bytes.length > 12 * 1024 * 1024) throw new Error('Oversized artwork');
      imageCache.set(id, 'data:image/png;base64,' + bytes.toString('base64'));
      while (imageCache.size > 3) imageCache.delete(imageCache.keys().next().value);
    }
    return imageCache.get(id);
  });
  ipcMain.on('jane:open', event => { if (authorize(event)) return openProgram(); });
  ipcMain.on('jane:login', event => { if (authorize(event)) login(); });
  ipcMain.on('jane:reconnect', event => { if (authorize(event)) pet.loadURL(target); });
  ipcMain.on('jane:menu', event => { if (authorize(event)) return showMenu(); });
  ipcMain.on('jane:hit', (event, opaque) => { if (authorize(event) && !drag) hit(opaque === true); });
  ipcMain.on('jane:frame', (event, value) => {
    if (!authorize(event) || !value || !policy.assetFile(manifest, value.assetId)) return;
    const image = imageFor(value.assetId);
    formAware = value.formAware === true;
    const nextBubble = value.conversation === true ? 360 : value.bubble === true ? 128 : 0;
    const nextAdaptive = value.sideLayout === true;
    const nextHeight = Number.isFinite(value.speechHeight) ? Math.max(208, Math.min(512, Math.ceil(value.speechHeight))) : 208;
    if (current?.id !== image.id || current?.form !== image.form || nextBubble !== bubble || nextAdaptive !== adaptive || nextHeight !== spokenHeight) {
      if (adaptive && !nextAdaptive) {
        // Offline/older hosted UI retains the original inset layout.
        const size = policy.artworkSize(current, prefs.extent || 320);
        pet.setBounds({ x: Math.round(anchor.x - size.width / 2), y: Math.round(anchor.y - size.height + 30), ...size });
        bubble = 0;
      }
      adaptive = nextAdaptive; bubble = nextBubble; spokenHeight = nextHeight; current = image;
      resize(image); prefs.lastAsset = image.id; save();
    }
    pet.setTitle('Jane · ' + String(value.label || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 100));
    tray?.setToolTip(pet.getTitle());
  });
  ipcMain.on('jane:drag', (event, phase) => {
    if (!authorize(event)) return;
    if (phase === 'start') { drag = { cursor: screen.getCursorScreenPoint(), bounds: pet.getBounds(), anchor: adaptive ? { ...layout.anchor } : null }; hit(true); }
    else if (phase === 'move' && drag) {
      const cursor = screen.getCursorScreenPoint();
      if (adaptive) {
        anchor = { x: drag.anchor.x + cursor.x - drag.cursor.x, y: drag.anchor.y + cursor.y - drag.cursor.y };
        arrange(); return;
      }
      const desired = { ...drag.bounds,
        x: drag.bounds.x + cursor.x - drag.cursor.x, y: drag.bounds.y + cursor.y - drag.cursor.y };
      pet.setBounds(policy.clampBounds(desired, screen.getDisplayNearestPoint(cursor).workArea));
    } else if (phase === 'end') { if (adaptive && drag) anchor = { ...layout.anchor }; drag = null; rememberPosition(); save(); }
  });
  const ready = app.whenReady().then(() => {
    try { prefs = policy.preferences(JSON.parse(fs.readFileSync(prefsPath(), 'utf8'))); } catch {}
    localFoxPack();
    const nativeSession = session.fromPartition(partition);
    nativeSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    nativeSession.setPermissionCheckHandler(() => false);
    nativeSession.on('will-download', event => event.preventDefault());
    const area = screen.getPrimaryDisplay().workArea;
    current = imageFor(prefs.lastAsset) || imageFor(manifest.images[0].id);
    const size = policy.artworkSize(current, prefs.extent || 320);
    const desired = { ...size, x: prefs.position?.x ?? area.x + area.width - size.width - 32,
      y: prefs.position?.y ?? area.y + area.height - size.height - 24 };
    const bounds = policy.clampBounds(desired, screen.getDisplayMatching(desired).workArea);
    anchor = prefs.artworkAnchor || { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height - 30 };
    pet = new BrowserWindow({ ...bounds, title: 'Jane Companion', transparent: true, frame: false, backgroundColor: '#00000000',
      resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true,
      alwaysOnTop: prefs.onTop !== false, hasShadow: false, show: false, icon: path.join(__dirname, 'icon.png'),
      webPreferences: { partition, preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true,
        nodeIntegration: false, webviewTag: false, backgroundThrottling: false } });
    pet.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    pet.webContents.on('did-start-navigation', (_event, _url, _inPlace, mainFrame) => { if (mainFrame) formAware = false; });
    pet.webContents.on('will-navigate', (event, url) => { if (!policy.trustedPage(url, base, fallback)) event.preventDefault(); });
    pet.webContents.on('did-fail-load', (_event, code, _description, _url, mainFrame) => {
      if (mainFrame && code !== -3 && pet.webContents.getURL() !== fallback) pet.loadFile(fallbackPath);
    });
    pet.once('ready-to-show', () => pet.showInactive());
    pet.on('blur', () => { if (drag) { if (adaptive) anchor = { ...layout.anchor }; drag = null; rememberPosition(); save(); } });
    pet.on('close', event => { if (!quitting) { event.preventDefault(); pet.hide(); } });
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 24, height: 24 }));
    tray.setToolTip('Jane Companion'); tray.on('click', show); tray.on('right-click', () => showMenu(false));
    powerMonitor.on('resume', () => pet.webContents.send('jane:refresh'));
    const displayChanged = () => { resize(current); if (adaptive) { anchor = { ...layout.anchor }; rememberPosition(); } save(); };
    screen.on('display-removed', displayChanged); screen.on('display-metrics-changed', displayChanged);
    return pet.loadURL(target).catch(() => {}).then(() => {
      if (prefs.form === 'fox' && foxAvailable && !foxPack) switchForm('fox', false);
    });
  });
  app.on('before-quit', () => { quitting = true; });
  app.on('second-instance', show);
  app.on('window-all-closed', () => {});
  return { ready, getWindow: () => pet, authorize };
}
module.exports = { createCompanion, startupMenuItems };
