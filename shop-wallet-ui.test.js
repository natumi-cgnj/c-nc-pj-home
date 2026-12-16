const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

const cbiData = require('./tests/helpers/localized-source.cjs').readFileSync('cbi-data.js', 'utf8');
const cbiShop = require('./tests/helpers/localized-source.cjs').readFileSync('cbi-shop.js', 'utf8');
const cbiWallet = require('./tests/helpers/localized-source.cjs').readFileSync('cbi-wallet.js', 'utf8');
const cloudSync = require('./tests/helpers/localized-source.cjs').readFileSync('cloud-sync.js', 'utf8');
const dynamics = require('./tests/helpers/localized-source.cjs').readFileSync('dynamics.html', 'utf8');
const index = require('./tests/helpers/localized-source.cjs').readFileSync('index.html', 'utf8');
const shop = require('./tests/helpers/localized-source.cjs').readFileSync('shop.html', 'utf8');
const wallet = require('./tests/helpers/localized-source.cjs').readFileSync('wallet.html', 'utf8');

test('shop keeps the item-grid model inside a three-tier Reward House', () => {
  const projectEditor = cbiShop.slice(cbiShop.indexOf('function projectModalMarkup'), cbiShop.indexOf('function itemModalMarkup'));
  const itemEditor = cbiShop.slice(cbiShop.indexOf('function itemModalMarkup'), cbiShop.indexOf('function detailModalMarkup'));
  assert.match(cbiData, /projects:\s*\[\]/);
  assert.match(cbiData, /function normalizeShopProject\(/);
  assert.match(cbiData, /function normalizeShopProjectItem\(/);
  assert.doesNotMatch(cbiData, /function normalizeShopSection\(/);
  assert.match(cbiShop, /REWARD HOUSE/);
  assert.match(cbiShop, /累计花销/);
  assert.match(cbiShop, /当前剩余资金 · REALITY BALANCE/);
  assert.match(cbiShop, /日常购入/);
  assert.match(cbiShop, /特别安排/);
  assert.match(cbiShop, /长期计划/);
  assert.match(cbiShop, /class="shop-tier"/);
  assert.match(cbiShop, /id="inputProjectTier"/);
  assert.match(cbiShop, /class="tier-picker"/);
  assert.match(cbiShop, /\? category : 'daily'/);
  assert.doesNotMatch(cbiShop, /project-category-header/);
  assert.match(cbiShop, /shop-inline-detail/);
  assert.match(cbiShop, /\.item-grid\{[^}]*grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
  assert.doesNotMatch(cbiShop, /section-grid|section-divider|sectionDrafts|inputItemSection/);
  assert.match(cbiShop, /class="item-slot"/);
  assert.match(cbiShop, /<div class="item-price">¥/);
  assert.doesNotMatch(cbiShop, /<span class="item-price">/);
  assert.doesNotMatch(cbiShop, /\.item-price\{position:absolute/);
  assert.match(cbiShop, /projectIconInput/);
  assert.doesNotMatch(projectEditor, /栏目|section/i);
  assert.doesNotMatch(projectEditor, /适合谁/);
  assert.doesNotMatch(itemEditor, /所属栏目|inputItemSection/);
  assert.match(itemEditor, /适合谁/);
  assert.match(cbiShop, /PERSON_PRESETS/);
  assert.match(cbiShop, /targetIds: itemTargetDraft \? \[itemTargetDraft\] : \[\]/);
  assert.match(cbiShop, /--item-owner-color/);
  assert.match(cbiShop, /item-cell\.collected[^}]*border-color:var\(--item-owner-color/);
  assert.doesNotMatch(cbiShop, /item-check|✓/);
  assert.match(cbiShop, /data-action="toggle-project"/);
  assert.match(cbiShop, /projectCollapseKey/);
  assert.match(cbiShop, /saveCollapsed\(\)/);
  assert.match(cbiShop, /class="project-row-count">' \+ stats\.collected \+ '\/' \+ stats\.total/);
  assert.doesNotMatch(cbiShop, /project-row-progress|project-row-fill|project-row-pct|project-complete-star/);
  assert.match(cbiShop, /add-item/);
  assert.match(cbiShop, /function openItem\(projectId, itemId\)/);
  assert.match(cbiShop, /if \(!itemHasContent\(item\)\) \{ openItemForm\(projectId, itemId\); return; \}/);
  assert.match(cbiShop, /function isPlaceholderItemName\(name\)/);
  assert.match(cbiShop, /project\.items\.push\(normalized\)/);
  assert.match(cbiShop, /name: document\.getElementById\('inputItemName'\)\.value\.trim\(\), note:/);
  assert.match(cbiShop, /\(name \? '<span class="item-label">'/);
  assert.doesNotMatch(cbiShop, /item\.name \|\| \('品目'/);
  assert.doesNotMatch(cbiShop, /inputItemName'\)\.value\.trim\(\) \|\| \('品目'/);
  assert.doesNotMatch(cbiShop, /品目已更新|品目已添加|项目已更新|项目已添加|品目已点亮/);
  assert.doesNotMatch(cbiShop, /当前商城资金|点亮后从娱乐差额中结算|颜色、尺寸或想买它的理由/);
  assert.match(cbiShop, /source:\s*'entertainment_balance'/);
  assert.doesNotMatch(cbiShop, /currentProjectId/);
  assert.doesNotMatch(cbiShop, /work\.salary\s*[-+]=/);
  assert.match(shop, /cbi-shop\.js\?v=20261125-language1/);
});

test('reality wallet merges allowance and wishes into reimbursement', () => {
  assert.match(cbiWallet, />记账<\/button>/);
  assert.match(cbiWallet, />报销<\/button>/);
  assert.doesNotMatch(cbiWallet, />额度<\/button>/);
  assert.doesNotMatch(cbiWallet, />申请<\/button>/);
  assert.match(cbiWallet, /location\.href=\\'shop\.html\\'/);
  assert.match(cbiWallet, /hash === '#allowance'/);
  assert.match(cbiWallet, /appendChild\(wishBanner\)/);
  assert.match(cbiWallet, /amount < 0/);
  assert.match(cbiWallet, /refreshWishRequests/);
  assert.match(cbiWallet, /function refreshDailyWishes/);
  assert.doesNotMatch(cbiWallet, /看看有没有新愿望|今天已经查看过|generateWish/);
  assert.match(cbiWallet, /createElement\('details'\)/);
  assert.match(cbiWallet, /touchstart/);
  assert.match(cbiWallet, /\.view\.active\{touch-action:pan-y\}/);
  assert.match(cbiWallet, /closest\('input,textarea,select,\[contenteditable="true"\],\.modal-bg\.show'\)/);
  assert.doesNotMatch(cbiWallet, /closest\('input,textarea,select,button,a,summary/);
  assert.match(cbiWallet, /event\.preventDefault\(\)/);
  assert.match(cbiWallet, /\}, \{ passive: false \}\);/);
  assert.match(wallet, /cbi-wallet\.js\?v=20261125-language1/);
  assert.match(cbiShop, /wallet\.html#reimbursement/);
  assert.match(cbiShop, /bindTabSwipe/);
  assert.doesNotMatch(cbiWallet, /案件进度已移至/);
  assert.doesNotMatch(cbiWallet, /暂时不处理时申请会一直留在这里/);
  assert.match(cbiWallet, /当前剩余资金 · REALITY BALANCE/);
  assert.match(cbiWallet, /剩余报销额度 ¥/);
  assert.match(cbiWallet, /已划自由额度 ¥/);
  assert.match(cbiWallet, /ALLOCATION_FOLD_KEY/);
  assert.match(cbiWallet, /allocationHistoryFold/);
  assert.match(cbiWallet, /额度划拨记录/);
  assert.match(cbiWallet, /entry\.type === 'allocation'/);
  assert.doesNotMatch(cbiWallet, /allocationContent\.appendChild\(charFunds\)/);
  assert.doesNotMatch(cbiWallet, /allocationContent\.appendChild\(transferButton\)/);
  assert.match(cbiWallet, /transfer\.textContent = '划拨自由额度'/);
  assert.match(wallet, /id="transferReason"/);
  assert.match(cbiWallet, /allocateAllowance\(load\(\), characterId, amount, walletDb\(\), new Date\(\), reason\)/);
  assert.doesNotMatch(cbiWallet, /cbi-reimbursement-divider/);
  assert.doesNotMatch(cbiWallet, /公共额度需要由你同意报销/);
  assert.match(cbiWallet, /#periodBanner \.period-name\{color:#B08A5A\}/);
  assert.match(cbiWallet, /愿望、批复与花销/);
  assert.doesNotMatch(cbiWallet, /愿望、批复与角色自由花销/);
  assert.match(cbiWallet, /class="cbi-wish-amount" style="color:' \+ COLORS\[request\.characterId\] \+ '"/);
  assert.match(cbiWallet, /createdFooter[\s\S]*cbi-reaction[\s\S]*resolvedDate\(request\)/);
  assert.match(cbiWallet, /request\.status === 'approved' \? '同意报销'/);
  assert.match(cbiWallet, /BOSS_COLOR = '#B08A5A'/);
  assert.match(cbiWallet, /request\.status === 'auto' \? \(COLORS\[request\.characterId\]/);
});

test('Rewards dynamics preserves its shared entry and hands CBI to check-in rewards', () => {
  assert.match(index, /href="techo\.html"[^>]*>[\s\S]*?<div class="entry-label">Techo<\/div>/);
  assert.match(index, /href="dynamics\.html"[^>]*>[\s\S]*?<div class="entry-label">动态<\/div>/);
  assert.match(dynamics, /WorldContext\.getActiveWorldId\(\)==='cbi'[\s\S]*?daily\.html\?tab=habits&view=reward/);
  assert.match(require('./tests/helpers/localized-source.cjs').readFileSync('cbi-checkin-rewards.js', 'utf8'), /data-checkin-view="reward">REWARD/);
});

test('every page that writes CBI data loads the current schema cache version', () => {
  for (const page of ['cbi.html', 'daily.html', 'schedule.html', 'wallet.html', 'shop.html', 'dynamics.html']) {
    const html = require('./tests/helpers/localized-source.cjs').readFileSync(page, 'utf8');
    assert.match(html, /cbi-data\.js\?v=20261108-suitcase-periods1/, page);
  }
});

test('every page that loads the wallet runtime uses the current character cache version', () => {
  for (const page of ['index.html', 'cbi.html', 'schedule.html', 'wallet.html']) {
    const html = require('./tests/helpers/localized-source.cjs').readFileSync(page, 'utf8');
    assert.match(html, /character-runtime\.js\?v=20261105-late-sleep1/, page);
  }
});

test('cloud sync keeps running everywhere while its status badge stays on Home', () => {
  const pages = [
    'artist.html', 'backup.html', 'bjd.html', 'bjd-legacy.html', 'fandom.html', 'etc.html', 'cbi.html', 'cinema.html', 'daily.html', 'dungeon.html',
    'dynamics.html', 'event.html', 'gacha.html', 'habit.html', 'index.html', 'kitchen.html',
    'meals.html', 'music.html', 'organize.html', 'reading.html', 'recipe.html', 'schedule.html',
    'shop.html', 'story.html', 'study.html', 'stationery-events.html', 'techo.html', 'wallet.html', 'world-empty.html'
  ];
  pages.forEach(page => {
    const html = require('./tests/helpers/localized-source.cjs').readFileSync(page, 'utf8');
    if (page === 'event.html') {
      assert.match(html, /location\.replace\('kitchen\.html'\+location\.search\+location\.hash\)/);
      return; // The retired entry redirects to the synced ACTIVITY page.
    }
    if (page === 'stationery-events.html') {
      assert.match(html,/location\.replace\('techo\.html'/);
      return; // The former stationery event entrance opens the merged Techo.
    }
    if (page === 'reading.html') {
      assert.match(html,/params\.set\('module', 'reading'\)/);
      assert.match(html,/location\.replace\('cinema\.html'/);
      return;
    }
    const version = ['index.html','backup.html','cinema.html','fandom.html'].includes(page) ? '20261216-archive-names' : ['techo.html','bjd.html','bjd-legacy.html','etc.html'].includes(page) ? '20261130-photo-lanes1' : '20261125-language1';
    assert.ok(html.includes('cloud-sync.js?v='+version), page);
  });
  assert.match(cloudSync, /function showsCloudBadge\(\)[\s\S]*?=== 'index\.html'/);
  assert.match(cloudSync, /if \(!showsCloudBadge\(\)\) \{[\s\S]*?return;/);
});
