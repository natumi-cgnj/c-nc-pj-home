const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const model = require('../cinema-follow.js');
const seriesModel = require('../cinema-series.js');
const html = fs.readFileSync(require.resolve('../cinema.html'), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));
function item(id, name, collected = true) {
  return {id, name, collected, collectedDate: collected?'2026-11-25':null,
    releaseDate:'2025', img:'cloud://example/'+id, note:'original note', checkinNote:collected?'original review':'', rating:collected?'like':null};
}
function project() {
  return {id:'p',name:'English TV',order:0,count:3,sections:[{name:'Mystery',count:2},{name:'Other',count:1}],
    items:[item('a','Example Season 1'),item('b','Another'),item('c','Different')], extra:'preserved'};
}
const plan = (title, precision, value, note='') => ({title,precision,value,note});

test('expected release preserves day/month/year/free-text/TBA and validates real calendar dates',()=>{
  const values=[['day','2028-02-29'],['month','2027-05'],['year','2027'],['window','2027年春'],['unknown','']];
  for(const [precision,value] of values)assert.deepEqual(model.make(plan('Series S2',precision,value,'note')),plan('Series S2',precision,value,'note'));
  for(const [precision,value] of [['day','2027-02-29'],['day','2027-13-01'],['month','2027-00'],['year','27'],['window','']])
    assert.throws(()=>model.make(plan('Series S2',precision,value)),/date/);
  assert.throws(()=>model.make(plan('  ','unknown','')),/title/);
  assert.equal(model.today('2026-11-25T14:59:59Z'),'2026-11-25');
  assert.equal(model.today('2026-11-25T15:00:00Z'),'2026-11-26');
  assert.equal(model.status(plan('Series','month','2027-05'),'2027-04-30'),'upcoming');
  assert.equal(model.status(plan('Series','month','2027-05'),'2027-05-01'),'due');
  assert.equal(model.status(plan('Series','window','2027年春'),'2027-05-01'),'unknown');
});

test('the next title is suggested without changing the source title',()=>{
  const map={'Example Season 1':'Example Season 2','Example S01':'Example S02','Example S3':'Example S4',
    '示例第一季':'示例第二季','示例第2季':'示例第3季','番組 シーズン1':'番組 シーズン2','Example':'Example · Season 2'};
  for(const [before,after] of Object.entries(map))assert.equal(model.suggestTitle(before),after);
});

test('following plans sort reached dates before future releases and undetermined windows, without new item counts',()=>{
  const p=project(),original=clone(p);
  model.set(p,0,plan('A S2','day','2027-06-01'));
  model.set(p,1,plan('B S2','month','2026-11'));
  model.set(p,2,plan('C S2','window','2027年春'));
  const snapshot=clone(p),rows=model.list([p],'2026-11-26');
  assert.deepEqual(rows.map(row=>[row.record.title,row.status]),[['B S2','due'],['A S2','upcoming'],['C S2','unknown']]);
  assert.equal(p.count,original.count);assert.equal(p.items.length,3);
  assert.deepEqual(p.sections,original.sections);assert.deepEqual(p,snapshot);
  for(let i=0;i<3;i++){const {nextSeason,...rest}=p.items[i];assert.deepEqual(rest,original.items[i]);}
});

test('adding to watchlist inserts the next season beside its source and preserves all past data',()=>{
  const p=project(),original=clone(p);
  model.set(p,0,plan('Example Season 2','month','2027-05','platform tba'));
  const result=model.queue(p,0,'new');
  assert.deepEqual(result,{index:1,created:true,changed:true});
  assert.equal(p.items[1].id,'new');assert.equal(p.items[1].name,'Example Season 2');
  assert.equal(p.items[1].collected,false);assert.equal(p.items[1].releaseDate,'2027-05');
  assert.equal(p.items[1].note,'platform tba');assert.equal(p.count,4);
  assert.deepEqual(p.sections.map(section=>section.count),[3,1]);
  const {nextSeason,...source}=p.items[0];assert.deepEqual(source,original.items[0]);
  assert.equal(nextSeason.linkedItemId,'new');assert.deepEqual(p.items.slice(2),original.items.slice(1));
  assert.equal(model.list([p],'2026-11-26').length,1,'keep following until watched');
  assert.deepEqual(model.queue(p,0,'unused'),{index:1,created:false,changed:false});
  p.items[1].collected=true;
  assert.equal(model.list([p],'2026-11-26').length,0);
  p.items[1].collected=false;
  assert.equal(model.list([p],'2026-11-26').length,1);
  p.items.splice(1,1);
  assert.equal(model.list([p],'2026-11-26')[0].nextIndex,-1,'deleted target does not lose the watch plan');
});

test('existing season is reused; schedule changes cannot overwrite independently edited notes or dates',()=>{
  const p=project();p.items[1]=item('b','Example Season 2',false);
  model.set(p,0,plan('example season 2','month','2027-05','different note'));
  assert.deepEqual(model.queue(p,0,'unused'),{index:1,created:false,changed:true});
  assert.equal(p.items.length,3);
  assert.equal(p.items[1].releaseDate,'2025');assert.equal(p.items[1].note,'original note');
  model.set(p,0,plan('Example Season 2','day','2027-06-05','updated note'));
  assert.equal(p.items[0].nextSeason.linkedItemId,'b');
  assert.equal(p.items[1].releaseDate,'2025');assert.equal(p.items[1].note,'original note');
  p.items[1].releaseDate='2027-06-05';p.items[1].note='updated note';
  model.set(p,0,plan('Example Season 2','year','2028','updated again'));
  assert.equal(p.items[1].releaseDate,'2028');assert.equal(p.items[1].note,'updated again');
});

test('source reference is stable across moves and rejects removed sources',()=>{
  const p=project(),ref=model.sourceRef(p,0);
  p.items.reverse();
  assert.equal(model.locate([p],ref).index,2);
  p.items.pop();
  assert.equal(model.locate([p],ref),null);
});

function runtime(seed=[project()],page='cinema',{session=new Map(),navigation='navigate'}={}) {
  const pageHtml=page==='reading'?fs.readFileSync(require.resolve('../reading.html'),'utf8'):html,key=page+'_db';
  const location=new URL(page==='animation'?'/cinema.html?module=animation':'/'+page+'.html','https://unit.test');
  const values=new Map([[key,JSON.stringify(seed)]]),writes=[],events={},els=new Map();
  class Element {
    constructor(id, classes='') {
      this.id=id;this.value='';this.innerHTML='';this.textContent='';this.style={};this.dataset={};this.hidden=false;
      const set=new Set(classes.split(/\s+/).filter(Boolean));
      this.classList={contains:k=>set.has(k),add:(...k)=>k.forEach(x=>set.add(x)),remove:(...k)=>k.forEach(x=>set.delete(x)),
        toggle:(k,force)=>{const on=force===undefined?!set.has(k):force;if(on)set.add(k);else set.delete(k);return on;}};
    }
    addEventListener(){} setAttribute(){} focus(){} select(){} click(){} querySelector(){return new Element('child');}
  }
  for(const match of pageHtml.matchAll(/<([a-z][\w-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/gi)){
    const [,tag,attrs,id]=match,classes=attrs.match(/\bclass="([^"]*)"/)?.[1]||'';
    if(!els.has(id))els.set(id,new Element(id,classes));
  }
  // The dynamically rendered IDs and confirm-box children are sufficient for
  // the existing page's real handlers; no actual user account is used.
  const get=id=>els.get(id)||((els.set(id,new Element(id))),els.get(id));
  const document={ getElementById:get,documentElement:{scrollTop:0},hidden:false,
    addEventListener:(name,fn)=>events['document:'+name]=fn,
    querySelectorAll:selector=>selector==='.view'?[...els.values()].filter(e=>e.classList.contains('view')):[],
    querySelector:selector=> selector.includes('.show')?[...els.values()].find(e=>e.classList.contains('show')&&(/Modal|Sheet|confirmBg/.test(e.id)))||null:null };
  const localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>{writes.push(k);values.set(k,v);}};
  const sessionStorage={getItem:k=>session.get(k)??null,setItem:(k,v)=>session.set(k,v)};
  const context=vm.createContext({console,document,localStorage,sessionStorage,location,URLSearchParams,performance:{getEntriesByType:()=>[{type:navigation}]},
    CinemaFollow:model,CinemaSeries:seriesModel,scrollY:0,scrollTo(){},
    requestAnimationFrame:fn=>fn(),setTimeout:()=>1,clearTimeout(){},navigator:{},
    addEventListener:(name,fn)=>events[name]=fn, AppLanguage:{ui:s=>s,setText:(node,s)=>{node.textContent=s;}}});
  context.window=context;
  const source=[...pageHtml.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].at(-1)[1];
  vm.runInContext(source,context,{filename:page+'.html'});
  return {context,get,values,writes,events,data:()=>JSON.parse(values.get(key))};
}

test('refresh reopens the selected season even if its position changed, and Back clears the detail',()=>{
  const p=project(),q={id:'q',name:'Other list',items:[item('season-2','Example S2',false)]};
  q.items[0].note='Second season note';
  const session=new Map(),before=runtime([p,q],'cinema',{session});
  before.context.openArchiveTitle(p.id,0);
  before.context.selectCinemaSeason(1);
  before.context.scrollY=146;
  before.events.pagehide();
  assert.deepEqual(before.writes,[]);

  q.items.unshift(item('unrelated','Another show'));
  const reopened=runtime([p,q],'cinema',{session,navigation:'reload'});
  assert.ok(reopened.get('viewItem').classList.contains('active'));
  assert.equal(reopened.get('cinemaNotesText').textContent,'Second season note');
  assert.equal(vm.runInContext('curProjectId',reopened.context),q.id);
  assert.equal(vm.runInContext('curItemIdx',reopened.context),1);
  assert.deepEqual(reopened.writes,[]);

  const fresh=runtime([p,q],'cinema',{session,navigation:'navigate'});
  assert.ok(fresh.get('viewHome').classList.contains('active'));
  reopened.get('itemBackBtn').onclick();
  reopened.events.pagehide();
  const afterBack=runtime([p,q],'cinema',{session,navigation:'reload'});
  assert.ok(afterBack.get('viewHome').classList.contains('active'));
  assert.equal(afterBack.get('viewItem').classList.contains('active'),false);
});

test('actual page: watched title -> track next season -> overview -> watchlist -> normal check-in',async()=>{
  const r=runtime(),c=r.context;
  assert.equal(r.writes.length,0,'opening old records does not write or migrate them');
  assert.equal(r.get('cinemaFollowSummary').textContent,'暂无追更记录');
  c.openProject('p');c.openItem(0);
  assert.doesNotMatch(r.get('cinemaSeasonRecord').innerHTML,/追踪下一季/);
  c.openEditItem();assert.equal(r.get('itemTrackSeasonBtn').hidden,false);
  c.openCurrentFollow();
  assert.ok(r.get('followModal').classList.contains('show'));
  assert.equal(r.get('followTitle').value,'Example Season 2');
  r.get('followPrecision').value='month';c.changeFollowPrecision();
  assert.equal(r.get('followDate').type,'month');
  r.get('followDate').value='2027-13';c.saveNextSeason();
  assert.match(r.get('followError').textContent,/有效/);assert.equal(r.writes.length,0);
  r.get('followDate').value='2099-05';r.get('followNote').value='announced window';c.saveNextSeason();
  assert.equal(r.data()[0].items[0].nextSeason.value,'2099-05');
  assert.equal(r.data()[0].items.length,3);
  assert.equal(r.data()[0].items[0].checkinNote,'original review');
  assert.match(r.get('cinemaSeasonRecord').innerHTML,/Example Season 2/);
  c.closeModal('itemModal');
  c.goHome();assert.match(r.get('cinemaFollowSummary').textContent,/追更 1 项/);
  c.openFollowView();assert.ok(r.get('viewFollow').classList.contains('active'));
  assert.match(r.get('cinemaFollowList').innerHTML,/2099-05/);
  assert.match(r.get('cinemaFollowList').innerHTML,/待播/);
  c.continueFollowRow(0);
  const saved=r.data()[0];assert.equal(saved.items.length,4);assert.equal(saved.items[1].name,'Example Season 2');assert.equal(saved.items[1].collected,false);
  assert.ok(r.get('viewItem').classList.contains('active'));
  c.goHome();c.openFollowView();assert.match(r.get('cinemaFollowList').innerHTML,/已加入待看/);
  const count=r.writes.length;c.continueFollowRow(0);assert.equal(r.writes.length,count,'opening existing linked title is read-only');
  c.openCheckin();r.get('checkinNote').value='watched next season';await c.saveCheckin();
  c.closeCheckinPopup();c.goHome();c.openFollowView();
  assert.match(r.get('cinemaFollowList').innerHTML,/暂无追更记录/);
  assert.equal(r.data()[0].items[1].collected,true);
  assert.equal(r.data()[0].items[0].nextSeason.value,'2099-05','prior schedule remains in source detail');
  assert.ok(r.writes.every(key=>key==='cinema_db'));
});

test('edits to a follow plan merge against latest cinema data and never overwrite a changed tracker',()=>{
  const r=runtime(),c=r.context;c.openProject('p');c.openItem(0);c.openCurrentFollow();
  r.get('followTitle').value='Example S2';r.get('followPrecision').value='year';c.changeFollowPrecision();r.get('followDate').value='2027';
  const changed=r.data();changed[0].items[2].note='remote updated';r.values.set('cinema_db',JSON.stringify(changed));
  c.saveNextSeason();assert.equal(r.data()[0].items[2].note,'remote updated');
  c.openCurrentFollow();
  const other=r.data();other[0].items[0].nextSeason.value='2028';r.values.set('cinema_db',JSON.stringify(other));
  r.get('followDate').value='2029';c.saveNextSeason();
  assert.equal(r.data()[0].items[0].nextSeason.value,'2028');
  assert.match(r.get('toast').textContent,/记录已更新/);
});

test('editing a plan from the overview updates its due grouping; stopping removes only the plan',()=>{
  const p=project();model.set(p,0,plan('Example S2','unknown',''));
  const r=runtime([p]),c=r.context;c.openFollowView();c.openFollowRow(0);
  assert.equal(r.get('followStopBtn').hidden,false);
  r.get('followPrecision').value='year';c.changeFollowPrecision();r.get('followDate').value='2000';c.saveNextSeason();
  assert.match(r.get('cinemaFollowList').innerHTML,/预计档期已到/);
  assert.match(r.get('cinemaFollowSummary').textContent,/已到预计档期 1 项/);
  c.openFollowRow(0);c.customConfirm=(message,onYes)=>onYes();c.stopNextSeason();
  assert.deepEqual(r.data()[0],project());
  assert.match(r.get('cinemaFollowList').innerHTML,/暂无追更记录/);
});

test('new labels are translatable and cinema retains its existing sync/backup key and hierarchical back control',()=>{
  const language=vm.createContext({window:{}});vm.runInContext(fs.readFileSync(require.resolve('../app-language-data.js'),'utf8'),language);
  for(const key of ['追更','追踪下一季','预计播出时间','预计档期已到','待播','档期待确认','加入待看','追更 {0} 项']){
    assert.equal(language.window.AppLanguageCatalog[key].length,2);
  }
  assert.match(html,/id="viewFollow" class="view"/);
  assert.match(html,/<button class="back-btn" onclick="goHome\(\)"[^>]*>← 返回<\/button>/);
  assert.match(html,/const SK=mediaKind\+'_db'/);
  assert.match(fs.readFileSync(require.resolve('../cloud-sync.js'),'utf8'),/'cinema\.html': \['cinema_db', 'cinema_archive_v1'\]/);
  assert.match(fs.readFileSync(require.resolve('../backup.html'),'utf8'),/key:'cinema_db'/);
});

test('production episode-progress writes merge against latest cinema data, not a copied viewing list',()=>{
  const seed=project();seed.items[1].collected=false;seed.items[1].collectedDate=null;
  seed.items[1].nextSeason=plan('Another S2','year','2028');
  const r=runtime([seed]),c=r.context;c.ArchiveMedia=require('../archive-media.js');
  c.openProject('p');c.openItem(1);
  assert.match(r.get('cinemaSeasonRecord').innerHTML,/\+ Episode/);
  const ref=model.sourceRef(seed,1);
  const remote=r.data();remote[0].items[2].note='other device edit';remote[0].items[1].note='new note';
  r.values.set('cinema_db',JSON.stringify(remote));
  c.commitWatchProgress(ref,'null',{episode:4,total:10,paused:true});
  const saved=r.data()[0];assert.equal(saved.items.length,3);
  assert.deepEqual(saved.items[1].watchProgress,{episode:4,total:10,paused:true});
  assert.equal(saved.items[1].note,'new note');assert.equal(saved.items[2].note,'other device edit');
  assert.deepEqual(saved.items[1].nextSeason,seed.items[1].nextSeason);
  assert.equal(saved.items[1].collected,false);
  assert.match(r.get('cinemaSeasonRecord').innerHTML,/EP 04 \/ 10/);assert.match(r.get('cinemaSeasonRecord').innerHTML,/ON HOLD/);
  assert.throws(()=>c.commitWatchProgress(ref,'null',{episode:5,total:10,paused:false}),/其他设备更新/);
  c.commitWatchProgress(ref,JSON.stringify(saved.items[1].watchProgress),{episode:10,total:10,paused:false});
  assert.equal(r.data()[0].items[1].collected,false,'the last episode does not replace manual check-in');
  const record=r.data()[0].items[1].watchProgress;c.commitWatchProgress(ref,JSON.stringify(record),null);
  assert.equal(r.data()[0].items[1].watchProgress,undefined);assert.equal(r.data()[0].items[1].note,'new note');
  assert.equal(c.itemHasSavedContent({name:'Title 1',watchProgress:{episode:3,total:null,paused:true}}),true,'section resizing preserves a progress-only placeholder');
  assert.ok(r.writes.every(key=>key==='cinema_db'));
});

test('quick episode counts merge against current storage and finish only when the total is known',()=>{
  const seed=project();
  seed.items[1]={...item('b','Another S1',false),duration:'S1 · 3集（官方）',checkinNote:'Keep this review'};
  seed.items[2]={...item('c','Another film',false),duration:'81min'};
  const r=runtime([seed]),c=r.context;c.ArchiveMedia=require('../archive-media.js');
  const ref=model.sourceRef(seed,1);
  c.addCinemaEpisode(ref);
  assert.deepEqual(r.data()[0].items[1].watchProgress,{episode:1,total:3,paused:false});
  assert.equal(r.data()[0].items[1].collected,false);

  const remote=r.data();
  remote[0].items[1].watchProgress.episode=2;
  remote[0].items[1].studio='Updated elsewhere';
  r.values.set('cinema_db',JSON.stringify(remote));
  c.addCinemaEpisode(ref);
  const saved=r.data()[0].items[1];
  assert.equal(saved.collected,true);
  assert.equal(saved.collectedDate,model.today());
  assert.equal(saved.watchProgress.episode,3);
  assert.equal(saved.studio,'Updated elsewhere');
  assert.equal(saved.checkinNote,'Keep this review');
  c.addCinemaEpisode(ref);
  assert.deepEqual(r.data()[0].items[1],saved);

  const unknown=model.sourceRef(seed,2);
  c.addCinemaEpisode(unknown);
  c.addCinemaEpisode(unknown);
  assert.deepEqual(r.data()[0].items[2].watchProgress,{episode:2,total:null,paused:false});
  assert.equal(r.data()[0].items[2].collected,false);
});

test('quick ratings toggle one watched record without modifying its date or review',()=>{
  const seed=project(),r=runtime([seed]),c=r.context;c.ArchiveMedia=require('../archive-media.js');
  const ref=model.sourceRef(seed,0);
  c.rateCinemaTitle(ref,'like','love');
  assert.deepEqual(r.data()[0].items[0],{...seed.items[0],rating:'love'});
  assert.throws(()=>c.rateCinemaTitle(ref,'like','hate'),/Viewing record changed/);
  c.rateCinemaTitle(ref,'love','love');
  assert.deepEqual(r.data()[0].items[0],{...seed.items[0],rating:null});
});

test('the Book editor keeps metadata, progress and check-ins together on the archive',async()=>{
  const archiveModel=require('../archive-media.js');
  for(const page of ['reading']){
    const p=project();p.shelf='TV';p.items[1].collected=false;p.items[1].collectedDate=null;
    for(const i of p.items){i.author='Author';i.publisher='Publisher';i.format='Paper';}
    const r=runtime([p],page),c=r.context,key=page+'_db';
    c.ArchiveMedia=archiveModel;
    vm.runInContext('mediaArchive={render(){},isFollowing(){return false;},afterNewProject(){},editProgress(){}}',c);
    c.openArchiveProjectEditor('p');
    assert.equal(r.get('projectModal').classList.contains('show'),true);
    assert.equal(r.get('viewHome').classList.contains('active'),true);
    assert.equal(r.get('viewDetail').classList.contains('active'),false);
    r.get('inputProjectName').value='Renamed list';await c.saveProject();
    assert.equal(r.data()[0].name,'Renamed list');
    assert.deepEqual(r.data()[0].items,p.items);
    c.openArchiveTitleEditor('p',1);
    assert.equal(r.get('itemModal').classList.contains('show'),true);
    assert.equal(r.get('viewHome').classList.contains('active'),true);
    assert.equal(r.get('viewItem').classList.contains('active'),false);
    assert.equal(r.get('inputItemName').value,'Another');
    assert.match(r.get('archiveTitleTools').innerHTML,/\+ Page/);
    assert.match(r.get('archiveTitleTools').innerHTML,/Check In/);
    r.get('inputItemNote').value='Draft not saved yet';
    const latest=r.data();latest[0].items[2].note='Remote note';
    latest[0].items[1].publisher='Remote publisher';
    r.values.set(key,JSON.stringify(latest));
    c.commitReadingProgress(archiveModel.readingRef(p,1),'null',{page:30,total:100,paused:true});
    assert.equal(r.get('inputItemNote').value,'Draft not saved yet','nested progress does not discard unsaved fields');
    assert.match(r.get('archiveTitleTools').innerHTML,/P\. 30 \/ 100/);
    assert.equal(r.get('inputItemStudio').value,'Remote publisher');
    await c.saveItem();
    let saved=r.data()[0];assert.equal(saved.items[1].note,'Draft not saved yet');assert.equal(saved.items[2].note,'Remote note');
    assert.equal(saved.items[1].readingProgress.page,30);
    assert.equal(r.get('itemModal').classList.contains('show'),false);
    assert.equal(r.get('viewHome').classList.contains('active'),true);
    c.openArchiveTitleEditor('p',1);c.openCheckin();
    r.get('checkinDate').value='2026-12-02';r.get('checkinNote').value='Watched/read notes';r.get('ratingValue').value='like';
    await c.saveCheckin();
    assert.equal(r.data()[0].items[1].collected,true);assert.equal(r.data()[0].items[1].checkinNote,'Watched/read notes');
    assert.equal(r.get('itemModal').classList.contains('show'),true);assert.equal(r.get('viewHome').classList.contains('active'),true);
    assert.match(r.get('archiveTitleTools').innerHTML,/Edit Record[\s\S]*Undo/);
    c.openEditCheckin();assert.equal(r.get('checkinNote').value,'Watched/read notes');
    r.get('checkinNote').value='Revised record';await c.saveCheckin();
    assert.equal(r.data()[0].items[1].checkinNote,'Revised record');assert.equal(r.data()[0].items[1].rating,'like');
    c.uncollect();assert.equal(r.data()[0].items[1].collected,false);
    assert.equal(r.get('viewHome').classList.contains('active'),true);
    assert.equal(r.get('viewDetail').classList.contains('active'),false);
    assert.equal(r.get('viewItem').classList.contains('active'),false);
    c.closeModal('itemModal');
    c.openArchiveTitleEditor('p',1);c.customConfirm=(_message,callback)=>callback();c.deleteEditingItem();
    assert.equal(r.data()[0].items.some(i=>i.id==='b'),false);
    assert.equal(r.get('viewHome').classList.contains('active'),true,'deleting from direct editing returns to the archive');
  }
});

test('legacy season labels and follow links group only compatible records',()=>{
  const first=item('1','档案 第一季'),second=item('2','档案（第二季）',false);
  const different=item('3','另一部'),traditional=item('4','Drama シーズン３');
  const alias=item('5','Christmas Special',false),standalone={...item('6','档案 S3'),series:false};
  const p={id:'one',items:[second,first,different,traditional,alias,standalone]};
  first.nextSeason={...plan('Christmas Special','unknown',''),linkedItemId:alias.id};
  const snapshot=clone(p);
  const catalog=seriesModel.index([p]);
  assert.deepEqual(catalog.get(second).seasons.map(row=>[row.item.id,row.number]),[['1',1],['2',2],['5',null]]);
  assert.equal(catalog.get(second).title,'档案');
  assert.equal(catalog.get(standalone).seasons.length,1);
  assert.equal(catalog.get(different).seasons.length,1);
  assert.equal(catalog.get(traditional).seasons[0].number,3);
  assert.deepEqual(p,snapshot,'grouping never writes or renames original titles');

  const copyFirst=item('another-first','档案 S1');
  const copySecond={...item('another-second','不同译名'),series:seriesModel.makeAssignment('档案',2)};
  const duplicates=seriesModel.index([p,{id:'other',items:[copyFirst,copySecond]}]);
  assert.deepEqual(duplicates.get(copyFirst).seasons.map(row=>row.item.id),['another-first','another-second']);
  assert.ok(!duplicates.get(first).seasons.some(row=>row.item.id==='another-first'));
});

test('Cinema opens a series detail and edits only the chosen season across lists',async()=>{
  const p=project(),first=p.items[0];
  const second={...item('next','Example S02',false),note:'Second note',studio:'Original studio',watchProgress:{episode:4,total:10}};
  const q={id:'q',name:'Other list',items:[second]};
  const r=runtime([p,q]),c=r.context;
  c.ArchiveMedia=require('../archive-media.js');
  vm.runInContext('mediaArchive={render(){},isFollowing(){return false;},editProgress(){}}',c);
  c.openArchiveTitle('p',0);
  assert.equal(r.get('viewItem').classList.contains('active'),true);
  assert.equal(r.get('itemModal').classList.contains('show'),false);
  const overview=r.get('cinemaTitleOverview').innerHTML;
  assert.match(overview,/cloud:\/\/example\/a/);
  assert.match(overview,/class="cinema-title-line"[\s\S]*>Example<\/button><\/h1>[\s\S]*>S1<\/button>[\s\S]*>S2<\/button>/);
  assert.match(r.get('cinemaSeasonRecord').innerHTML,/original review/);
  c.selectCinemaSeason(1);
  assert.equal(r.get('cinemaTitleOverview').innerHTML,overview,'season tabs leave the overview mounted');
  assert.equal(r.get('cinemaNotesText').textContent,'Second note');
  assert.match(r.get('cinemaSeasonRecord').innerHTML,/EP 04 \/ 10/);
  assert.doesNotMatch(r.get('cinemaSeasonRecord').innerHTML,/original review/);
  assert.equal(r.writes.length,0);

  c.openCheckin();
  r.get('checkinNote').value='Second review';r.get('checkinDate').value='2026-12-12';r.get('ratingValue').value='love';
  const remote=r.data();
  remote[0].items[2].note='Synced during the edit';
  r.values.set('cinema_db',JSON.stringify(remote));
  await c.saveCheckin();
  let saved=r.data();
  assert.deepEqual(saved[0].items[0],first);
  assert.equal(saved[0].items[2].note,'Synced during the edit');
  assert.equal(saved[1].items[0].checkinNote,'Second review');
  assert.match(r.get('cinemaSeasonRecord').innerHTML,/Second review/);
  c.closeCheckinPopup();
  c.selectCinemaSeason(0);
  assert.match(r.get('cinemaSeasonRecord').innerHTML,/original review/);

  c.selectCinemaSeason(1);c.openEditItem();r.get('inputItemStudio').value='Updated studio';
  await c.saveItem();
  assert.equal(r.data()[1].items[0].studio,'Updated studio');
  assert.equal(r.data()[1].items[0].checkinNote,'Second review');
  c.openAddCinemaSeason();
  assert.equal(r.get('inputItemName').value,'Example · Season 3');
  await c.saveItem();
  saved=r.data();
  assert.equal(saved[1].items[1].series.number,3);
  assert.match(r.get('cinemaTitleOverview').innerHTML,/aria-pressed="true"[^>]*>S3<\/button>/);
  assert.match(r.get('cinemaSeasonRecord').innerHTML,/Unwatched/);
  r.get('itemBackBtn').onclick();
  assert.equal(r.get('viewHome').classList.contains('active'),true);
});

test('Edit Title uses the existing title with a season number and keeps the viewing record in its list section',async()=>{
  const original=item('existing','Sample Series');
  const list={id:'list',name:'Series',items:[original],sections:[{name:'First',count:0},{name:'Second',count:1}]};
  const r=runtime([list]),c=r.context;
  assert.doesNotMatch(html,/id="(?:inputSeriesTitle|itemSectionField)"/);
  c.openArchiveTitle(list.id,0);c.openEditItem();
  assert.equal(r.get('inputSeasonNumber').value,'');
  r.get('inputSeasonNumber').value='1';
  await c.saveItem();
  const saved=r.data()[0];
  assert.deepEqual(saved.sections,list.sections);
  assert.deepEqual(saved.items[0].series,{title:'Sample Series',number:1});
  assert.equal(saved.items[0].checkinNote,original.checkinNote);
  assert.equal(saved.items[0].collectedDate,original.collectedDate);
  assert.match(r.get('cinemaTitleOverview').innerHTML,/aria-pressed="true"[^>]*>S1<\/button>/);
  c.openEditItem();
  assert.equal(r.get('inputSeasonNumber').value,'1');
});

test('saving a viewing photo keeps an ID added by sync while the upload was pending',async()=>{
  const p=project();delete p.items[0].id;
  const r=runtime([p]),c=r.context;
  let finishUpload;
  c.CloudSync={uploadDataUrl:(_data,path)=>new Promise(resolve=>{finishUpload=()=>resolve('cloud://fixture/'+path);})};
  c.openProject('p');c.openItem(0);c.openEditCheckin();
  const preview=r.get('checkinImgPreview');
  preview.style.display='block';
  preview.dataset.source='data:image/png;base64,AA==';
  const saving=c.saveCheckin();
  const synced=r.data();
  synced[0].items[0].id='assigned-by-sync';
  r.values.set('cinema_db',JSON.stringify(synced));
  finishUpload();await saving;
  const saved=r.data()[0].items[0];
  assert.equal(saved.id,'assigned-by-sync');
  assert.match(saved.checkinImg,/_checkin_p_.*\.png$/);
});

test('a Cinema list can move categories or clear its own cover without changing the titles',async()=>{
  const p={...project(),shelf:'English TV',icon:'cloud://cover/old'};
  const r=runtime([p]),c=r.context;
  c.ArchiveMedia=require('../archive-media.js');
  vm.runInContext(`mediaArchive={render(){},exportMetadata(){return {shelves:['Finished','English TV']};},
    afterNewProject(shelf){this.destination=shelf;}}`,c);
  c.openArchiveProjectEditor('p');
  assert.match(r.get('projectShelfTags').innerHTML,/data-shelf="English TV" aria-pressed="true"/);
  assert.match(r.get('projectShelfTags').innerHTML,/data-shelf="Finished"/);
  r.get('inputProjectShelf').value='Finished';
  c.clearProjectIcon();
  const remote=r.data();
  remote[0].items[0].checkinNote='New review from another device';
  r.values.set('cinema_db',JSON.stringify(remote));
  await c.saveProject();
  const result=r.data()[0];
  assert.equal(result.shelf,'Finished');
  assert.equal(result.icon,'');
  assert.deepEqual(result.sections,p.sections);
  assert.deepEqual(result.items,remote[0].items);
  assert.equal(vm.runInContext('mediaArchive.destination',c),'Finished');
});

test('moving a series to another list keeps its cover, progress and existing next-season link',async()=>{
  const p=project();
  const second={...item('second','Example S2',false),watchProgress:{episode:2,total:8}};
  p.items.splice(1,0,second);p.sections[0].count++;p.count++;
  p.items[0].nextSeason={...plan('Example S2','year','2027'),linkedItemId:second.id};
  const q={id:'target',name:'In progress',shelf:'Ongoing',items:[],sections:[{name:'Favorites',count:0}]};
  const r=runtime([p,q]),c=r.context;
  const members=[p.items[0],second].map(season=>JSON.stringify([p.id,'id',season.id]));
  r.values.set('cinema_archive_v1',JSON.stringify({shelves:['Ongoing'],seriesDetails:[{members,name:'Shared name',cover:'cloud://fixture/cover'}]}));
  c.ArchiveMedia=require('../archive-media.js');
  vm.runInContext('mediaArchive={render(){},showList(id,shelf){this.moved=[id,shelf];}}',c);
  c.openArchiveItemEditor(p.id,0);
  vm.runInContext("itemEditDraft.destinationId='target';itemEditDraft.destinationSections=sectionNames(getProject('target'));",c);
  await c.saveItem();
  const [source,destination]=r.data();
  assert.deepEqual(source.items,p.items.slice(2));
  assert.deepEqual(source.sections.map(section=>section.count),[1,1]);
  assert.deepEqual(destination.items,p.items.slice(0,2));
  assert.equal(destination.sections[0].count,2);
  const meta=JSON.parse(r.values.get('cinema_archive_v1'));
  const movedGroup=seriesModel.index([source,destination],undefined,meta.seriesDetails).get(destination.items[0]);
  assert.equal(seriesModel.cover(movedGroup),'cloud://fixture/cover');
  assert.equal(model.linkedIndex(destination,0,model.read(destination.items[0].nextSeason)),1);
  assert.equal(vm.runInContext('JSON.stringify(mediaArchive.moved)',c),JSON.stringify([q.id,q.shelf]));
});

test('Edit Check In moves a series and changes only the selected season’s viewing record',async()=>{
  const source={id:'source',name:'Mysteries',shelf:'TV',sections:[{name:'Series',count:2}],items:[
    item('first','Example S1'),{...item('second','Example S2'),watchProgress:{episode:2,total:8},checkinNote:'Another season’s review'}
  ]};
  const target={id:'target',name:'Collection',shelf:'Other',sections:[{name:'One',count:0},{name:'Two',count:0}],items:[]};
  const r=runtime([source,target]),c=r.context;
  const members=source.items.map(season=>JSON.stringify([source.id,'id',season.id]));
  r.values.set('cinema_archive_v1',JSON.stringify({seriesDetails:[{members,cover:'cloud://fixture/cover'}],
    favorites:[{members,reasons:['event','au'],note:'A story idea'}]}));
  c.openArchiveTitle(source.id,0);
  c.openEditCheckin();
  assert.match(r.get('checkinDestinationLists').innerHTML,/aria-pressed="true">Mysteries/);
  assert.match(r.get('checkinDestinationCategories').innerHTML,/>Other<\/button>/);
  vm.runInContext("checkinDraft.destinationId='target';checkinDraft.destinationSections=sectionNames(getProject('target'));",c);
  r.get('inputCheckinSection').value='1';
  r.get('checkinNote').value='Updated review';
  await c.saveCheckin();
  const lists=r.data(),[from,to]=lists;
  assert.deepEqual(from.items,[]);
  assert.equal(from.sections[0].count,0);
  assert.deepEqual(to.sections.map(section=>section.count),[0,2]);
  assert.equal(to.items[0].checkinNote,'Updated review');
  assert.deepEqual(to.items[1],source.items[1]);
  assert.equal(vm.runInContext('curProjectId',c),target.id);
  assert.ok(r.get('viewItem').classList.contains('active'));
  const meta=JSON.parse(r.values.get('cinema_archive_v1'));
  const moved=seriesModel.index(lists,undefined,meta.seriesDetails).get(to.items[0]);
  assert.equal(seriesModel.cover(moved),'cloud://fixture/cover');
  assert.deepEqual(seriesModel.favoriteFor(meta.favorites,moved),{reasons:['event','au'],note:'A story idea'});
});

test('an event marks a title watched once and retains an existing review when it is linked again',()=>{
  const p=project(),r=runtime([p]),c=r.context;
  c.ArchiveMedia=require('../archive-media.js');
  const event={id:'premiere',name:'Premiere',date:'2026-12-12'};
  const metadata=JSON.stringify({events:[event]});
  r.values.set('cinema_archive_v1',metadata);
  const data=r.data();
  data[0].items[1].collected=false;
  data[0].items[1].watchProgress={episode:3,total:5};
  r.values.set('cinema_db',JSON.stringify(data));
  const ref=model.sourceRef(data[0],1);
  c.saveCinemaViewing({title:'Another',date:event.date,eventId:event.id,ref,review:'Premiere review'});
  c.saveCinemaViewing({title:'Another',date:'2026-12-13',eventId:event.id,ref,review:'Duplicate'});
  const first=c.saveCinemaViewing({title:'Another title at the same event',date:event.date,eventId:event.id,listId:p.id});
  assert.equal(first.item.collected,true);
  assert.deepEqual(r.data()[0].items[1],{...data[0].items[1],collected:true,collectedDate:event.date,
    checkinNote:'Premiere review',viewingEvents:[event.id]});
  assert.equal(r.data()[0].items.length,4);
  assert.equal(r.values.get('cinema_archive_v1'),metadata);
  assert.ok(r.writes.every(key=>key==='cinema_db'));
  assert.throws(()=>c.saveCinemaViewing({title:'Never watched',date:event.date,eventId:'deleted',listId:p.id}),/Event changed/);
});

test('the viewing date is editable while the detail and list rows show release information',()=>{
  const p={id:'uk',name:'Other',items:[item('drama','Example'),{...item('film','Film'),releaseDate:''}]};
  const r=runtime([p]),c=r.context;
  c.openProject(p.id);
  assert.match(r.get('itemList').innerHTML,/>2025<\/div>/);
  assert.doesNotMatch(r.get('itemList').innerHTML,/2026-11-25/);
  c.openItem(0);
  assert.match(r.get('cinemaTitleOverview').innerHTML,/<dt>Release<\/dt><dd>2025<\/dd>/);
  assert.doesNotMatch(r.get('cinemaSeasonRecord').innerHTML,/2026-11-25/);
  c.openEditCheckin();
  assert.equal(r.get('checkinDate').value,'2026-11-25');
});

test('a title without a named list uses one Other list in its selected category',()=>{
  const named={...project(),name:'TV Show',shelf:'美剧'};
  const r=runtime([named]),c=r.context;
  c.ArchiveMedia=require('../archive-media.js');
  const one=c.saveCinemaViewing({title:'Series premiere',shelf:'美剧',pending:true,review:'A trailer'});
  const two=c.saveCinemaViewing({title:'Finished series',shelf:' 美剧 ',date:'2026-12-13',review:'My review'});
  const film=c.saveCinemaViewing({title:'A film',shelf:'电影',pending:true});
  const unsorted=c.saveCinemaViewing({title:'A special',pending:true});
  assert.equal(one.project.name,'其他');
  assert.equal(two.project.id,one.project.id);
  assert.notEqual(film.project.id,one.project.id);
  assert.notEqual(unsorted.project.id,one.project.id);
  assert.deepEqual(r.data()[0],named);
  assert.deepEqual(r.data().slice(1).map(list=>[list.name,list.shelf,list.items.length]),[
    ['其他','美剧',2],['其他','电影',1],['其他','',1]
  ]);
  assert.equal(one.item.note,'A trailer');
  assert.equal(two.item.collectedDate,'2026-12-13');
  assert.equal(two.item.checkinNote,'My review');
  const intentional=c.saveCinemaViewing({title:'Explicitly filed series',listId:named.id,pending:true});
  assert.equal(intentional.project.id,named.id);
  assert.equal(r.data().length,4);
});

test('the animation archive writes its own titles, viewing records and reload state',()=>{
  const session=new Map(),cinema=runtime([project()],'cinema',{session});
  cinema.context.openProject('p');cinema.context.openItem(0);cinema.events.pagehide();
  const anime=runtime([],'animation',{session,navigation:'reload'}),c=anime.context;
  c.ArchiveMedia=require('../archive-media.js');
  anime.values.set('cinema_db',JSON.stringify(cinema.data()));
  assert.ok(anime.get('viewHome').classList.contains('active'));
  assert.equal(anime.get('viewingArchiveTitle').textContent,'动画');
  const row=c.saveCinemaViewing({title:'Animated short',date:'2026-12-13',place:'Osaka'});
  c.openArchiveTitle(row.project.id,0);anime.events.pagehide();
  assert.match(anime.get('cinemaSeasonRecord').innerHTML,/Osaka/);
  assert.equal(anime.data()[0].items[0].checkinPlace,'Osaka');
  assert.equal(anime.values.get('cinema_db'),JSON.stringify(cinema.data()));
  assert.deepEqual(anime.writes,['animation_db']);
  assert.ok(session.has('cinema_view_v1'));
  assert.ok(session.has('animation_view_v1'));
});

test('title credits and per-season viewing details save independently with every rating visible',async()=>{
  const r=runtime(),c=r.context;c.ArchiveMedia=require('../archive-media.js');
  c.openProject('p');c.openItem(0);
  assert.doesNotMatch(r.get('cinemaTitleOverview').innerHTML,/Favorite/);
  assert.doesNotMatch(r.get('cinemaSeasonRecord').innerHTML,/cinemaFollowCard|追踪下一季/);
  c.openEditItem();
  assert.equal(r.get('itemTrackSeasonBtn').hidden,false);
  for(const [field,value] of Object.entries({Director:'A Director',Writer:'A Writer',Cast:'An Actor',Media:'Theatrical',Release:'2026-12-11'})){
    r.get('inputItem'+field).value=value;
  }
  await c.saveItem();
  const overview=r.get('cinemaTitleOverview').innerHTML;
  assert.match(overview,/A Director[^]*A Writer[^]*Theatrical/);
  assert.match(overview,/class="cinema-facts cinema-wide-facts"[^]*An Actor/);
  c.openEditCheckin();r.get('checkinPlace').value='  Theatre One  ';await c.saveCheckin();
  const rendered=()=>r.get('cinemaSeasonRecord').innerHTML;
  assert.match(rendered(),/class="cinema-record-state"[^]*Theatre One[^]*id="cinemaFeelingLabel">感受<\/span>[^]*role="group" aria-labelledby="cinemaFeelingLabel"/);
  assert.equal((rendered().match(/data-record-rating=/g)||[]).length,5);
  c.rateCurrentCinemaTitle('love');
  assert.equal((rendered().match(/data-record-rating=/g)||[]).length,5);
  assert.match(rendered(),/data-record-rating="love" aria-pressed="true"/);
  assert.equal(r.data()[0].items[0].rating,'love');
  assert.equal(r.data()[0].items[0].checkinPlace,'Theatre One');
  assert.equal(r.data()[0].items[0].checkinNote,'original review');
  c.openEditCheckin();assert.equal(r.get('checkinPlace').value,'Theatre One');
  r.get('checkinPlace').value='';await c.saveCheckin();
  assert.doesNotMatch(rendered(),/cinema-record-place/);
});

test('long thoughts are optional and belong to the selected season',async()=>{
  const p={id:'series',name:'Series',items:[item('s1','Example S1'),{...item('s2','Example S2'),checkinThoughts:'Second-season thoughts'}]};
  const session=new Map(),r=runtime([p],'cinema',{session}),c=r.context;
  c.openArchiveTitle('series',0);
  assert.equal(r.get('cinemaThoughts').hidden,true);
  const thoughts='A first paragraph.\n\n'+('A detailed second paragraph. '.repeat(26)).trim();
  c.openEditCheckin();
  assert.equal(r.get('checkinThoughts').value,'');
  r.get('checkinThoughts').value=thoughts;await c.saveCheckin();
  assert.equal(r.get('cinemaThoughts').hidden,false);
  assert.equal(r.get('cinemaThoughtsText').textContent,thoughts);
  assert.equal(r.data()[0].items[0].checkinNote,'original review');
  c.selectCinemaSeason(1);
  assert.equal(r.get('cinemaThoughtsText').textContent,'Second-season thoughts');
  c.selectCinemaSeason(0);r.events.pagehide();
  const reopened=runtime(r.data(),'cinema',{session,navigation:'reload'});
  assert.equal(reopened.get('cinemaThoughtsText').textContent,thoughts);
  reopened.context.openEditCheckin();
  assert.equal(reopened.get('checkinThoughts').value,thoughts);
  reopened.get('checkinThoughts').value=' \n  ';
  await reopened.context.saveCheckin();
  assert.equal(reopened.get('cinemaThoughts').hidden,true);
  assert.equal(reopened.get('cinemaThoughtsText').textContent,'');
  assert.equal(reopened.data()[0].items[0].checkinThoughts,undefined);
  assert.equal(reopened.data()[0].items[0].checkinNote,'original review');
  assert.equal(reopened.data()[0].items[1].checkinThoughts,'Second-season thoughts');
});

test('the viewing editor updates existing Notes separately from official credits and Review',async()=>{
  const p=project();p.items[1].collected=false;
  const r=runtime([p]),c=r.context;
  assert.doesNotMatch(html,/id="inputItemNote"/);
  c.openArchiveTitle('p',0);
  c.openEditCheckin();
  assert.equal(r.get('checkinTitleNote').value,'original note');
  r.get('checkinTitleNote').value='  Festival notes  ';
  await c.saveCheckin();
  assert.equal(r.data()[0].items[0].note,'Festival notes');
  assert.equal(r.data()[0].items[0].checkinNote,'original review');
  assert.equal(r.get('cinemaNotesText').textContent,'Festival notes');
  assert.equal(r.get('cinemaRecordWriting').hidden,false);
  assert.doesNotMatch(r.get('cinemaSeasonRecord').innerHTML,/<h2>Notes<\/h2>/);

  c.openEditItem();r.get('inputItemDirector').value='A Director';
  const remote=r.data();remote[0].items[0].note='Notes saved on another device';
  r.values.set('cinema_db',JSON.stringify(remote));
  await c.saveItem();
  assert.equal(r.data()[0].items[0].director,'A Director');
  assert.equal(r.data()[0].items[0].note,'Notes saved on another device');

  c.openEditCheckin();r.get('checkinTitleNote').value='';await c.saveCheckin();
  assert.equal(r.data()[0].items[0].note,'');
  assert.equal(r.get('cinemaNotes').hidden,true);
  assert.equal(r.get('cinemaRecordWriting').hidden,true);
  c.openArchiveTitle('p',1);c.openCheckin();
  assert.equal(r.get('checkinTitleNote').value,'original note');
  await c.saveCheckin();
  assert.equal(r.data()[0].items[1].note,'original note');
});
