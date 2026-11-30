import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createBridgeHandler, createResultHandler, createRestStore, digest } from '../supabase/functions/_shared/claude-routine.mjs';
import { createCompanionSchedulerHandler, scheduledCompanionContext } from '../supabase/functions/_shared/companion-scheduler.mjs';
import { recentCompanionRecords, companionDay, validateCompanionReply } from '../jane-companion-content.mjs';
import { CBI_CONTINUITY } from '../cbi-current-canon.mjs';
import { CompanionMailbox } from '../jane-companion-mailbox.mjs';
import { companionReplyAt, companionProactiveWindow } from '../supabase/functions/_shared/companion-timing.mjs';
const A='11111111-1111-4111-8111-111111111111', B='22222222-2222-4222-8222-222222222222', ID='33333333-3333-4333-8333-333333333333';
const copy=x=>structuredClone(x), active=['starting','running','uncertain'];
const env={SUPABASE_URL:'https://lbxjshaiffklmalcxiif.supabase.co'};
function fixture(fire, getWeather = async () => null) {
  let at=Date.parse('2026-11-10T14:00:00+09:00'); const runs=[],messages=[],calls=[];
  const ticks=new Map();
  const inputs={calorie_log_db:{records:[{id:'meal',date:'2026-11-10',type:'intake',detail:'测试晚饭',kcal:500}]},wallet_accounts_v1:{expenseBooks:Array.from({length:6},(_,i)=>({id:'book'+(i+1),title:'测试账本'+i,records:[{id:'txn'+i,date:'2026-11-10',type:'expense',amount:100+i,note:'测试记录'+i}]}))}};
  const conflict=()=>{const e=Error('unique');e.dbCode='23505';throw e;};
  const store={
    async userForToken(token){return ({a:A,b:B})[token]||null;},async expire(user,time){for(const r of runs)if(r.user_id===user&&active.includes(r.status)&&r.expires_at<time)Object.assign(r,{status:'expired',error_code:'run_expired'});},
    async connection(){return {fire_url:'https://api.anthropic.com/v1/claude_code/routines/trig_test/fire',fire_token:'server-only-token'};},
    async worldFiles(){return null;},async cbiStory(){return null;},async companionInputs(){return copy(inputs);},
    async companionOne(user,id){return copy(messages.find(x=>x.user_id===user&&x.id===id)||null);},
    async companionHistory(user){return messages.filter(x=>x.user_id===user).slice().reverse().map(copy);},
    async companionLetters(user,since){return messages.filter(x=>x.user_id===user&&x.kind==='letter'&&(x.created_at>=since||x.replied_at>=since)).slice().reverse().slice(0,30).map(copy);},
    async companionQueue(user){return messages.filter(x=>x.user_id===user&&['queued','running'].includes(x.status)).map(copy);},
    async companionMentioned(user){return messages.filter(x=>x.user_id===user&&x.status==='completed').map(copy);},
    async companionRecentRuns(user,since){return runs.filter(x=>x.user_id===user&&x.created_at>=since).map(copy);},
    async companionInsert(row){if(messages.some(x=>x.id===row.id||(x.user_id===row.user_id&&x.dedupe_key===row.dedupe_key)))conflict();const value={reply:'',record_keys:[],...copy(row)};messages.push(value);return copy(value);},
    async companionUpdate(user,id,value,status){const row=messages.find(x=>x.user_id===user&&x.id===id&&x.status===status);if(!row)return [];Object.assign(row,copy(value));return [copy(row)];},
    async companionSchedule(user,id,notBefore){const row=messages.find(x=>x.user_id===user&&x.id===id&&x.status==='queued'&&!x.reply_not_before);if(!row)return [];row.reply_not_before=notBefore;return [copy(row)];},
    async byRequest(user,id){return copy(runs.find(x=>x.user_id===user&&x.request_id===id)||null);},
    async active(user){return copy(runs.find(x=>x.user_id===user&&active.includes(x.status))||null);},
    async run(user,id){return copy(runs.find(x=>x.user_id===user&&x.id===id)||null);},async callbackRun(id){return copy(runs.find(x=>x.id===id)||null);},
    async insert(row){if(runs.some(x=>x.user_id===row.user_id&&(x.request_id===row.request_id||active.includes(x.status))))conflict();runs.push(copy(row));return copy(row);},
    async update(id,value){const row=runs.find(x=>x.id===id&&active.includes(x.status));if(!row)return [];Object.assign(row,copy(value));return [copy(row)];}
  };
  const result=createResultHandler({env,store,cryptoApi:webcrypto,now:()=>at});
  const fetcher=async(url,options)=>{calls.push({url,options,payload:JSON.parse(JSON.parse(options.body).text)});return fire?fire(calls.at(-1),result):Response.json({claude_code_session_url:'https://claude.ai/code/session_test'});};
  const bridge=createBridgeHandler({env,store,cryptoApi:webcrypto,now:()=>at,weather:getWeather,fetcher});
  const scheduler=createCompanionSchedulerHandler({env,store:{...store,
    async claimTick(id,hash,time){const t=ticks.get(id);if(!t||t.claimed_at||t.expires_at<=time||t.token_hash!==hash)return null;t.claimed_at=time;return copy(t);},
    async deleteTick(id){if(ticks.get(id)?.claimed_at)ticks.delete(id);}
  },cryptoApi:webcrypto,now:()=>at,weather:getWeather,fetcher});
  async function makeTick(owner=A,extra={}) {const id=webcrypto.randomUUID(),token=Array.from(webcrypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
    ticks.set(id,{user_id:owner,token_hash:await digest(token,webcrypto),expires_at:new Date(at+5*60000).toISOString(),inputs:copy(inputs),...extra});return {id,token};}
  async function requestTick({id,token},extraHeaders={},body={}) {const response=await scheduler(new Request('https://test.invalid',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,'X-Companion-Tick':id,...extraHeaders},body:JSON.stringify(body)}));return {status:response.status,data:await response.json()};}
  async function tick(owner=A){return requestTick(await makeTick(owner));}
  const context=()=>({scene:'home',startAt:at-3600000,endAt:at+3600000,restDay:false});
  async function send(action,extra={},token='a') {const response=await bridge(new Request('https://test.invalid',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Origin:'https://natumi-cgnj.github.io'},body:JSON.stringify({action,owner_id:token==='a'?A:B,context:context(),...extra})}));return {status:response.status,data:await response.json()};}
  async function reply(index=0,edit=x=>x){const payload=calls[index].payload,binding=JSON.parse(runs.find(x=>x.id===payload.run_id).result);const value=edit({format:'jane-companion-reply',version:1,continuity:CBI_CONTINUITY,canon_revision:binding.canon_revision,message_id:binding.message_id,reply:'我看到了。等手边这点事结束，再慢慢听你说。',used_record_keys:(binding.record_keys||binding.used_record_keys||[]).slice(0,1)});const response=await result(new Request('https://test.invalid',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,result:JSON.stringify(value)})}));return {status:response.status,data:await response.json()};}
  async function ready(){await send('companion_poll');at=Math.max(at,...messages.filter(x=>x.status==='queued').map(x=>Date.parse(x.reply_not_before)||at))+1;return send('companion_poll');}
  return {store,runs,messages,calls,inputs,ticks,makeTick,requestTick,tick,send,reply,context,ready,time(){return at;},setTime(value){at=Date.parse(value);},advance(ms){at+=ms;}};
}
test('a sleeping/away message persists, wakes into one run, replies and keeps owner-only history',async()=>{
  const f=fixture(); const queued=await f.send('companion_send',{request_id:ID,text:'我今天把事情忙完了。',context:null,away:true});
  assert.equal(queued.data.messages[0].status,'queued');assert.equal(f.calls.length,0);
  await f.send('companion_send',{request_id:ID,text:'duplicate',context:null});assert.equal(f.messages.length,1);
  const started=await f.ready();assert.equal(started.data.messages[0].status,'running');assert.equal(f.calls.length,1);
  const p=f.calls[0].payload;assert.equal(p.kind,'office-lines');assert.equal(p.content_type,'companion-message');assert.match(p.prompt,/我今天把事情忙完了/);assert.match(p.prompt,/测试晚饭/);assert.match(p.prompt,/book6/);assert.match(p.prompt,/shared-records/);
  assert.equal((await f.reply()).status,200);
  const history=await f.send('companion_list');assert.equal(history.data.messages[0].status,'completed');assert.match(history.data.messages[0].reply,/我看到了/);
  assert.equal((await f.send('companion_list',{},'b')).data.messages.length,0);
  assert.ok(!JSON.stringify(history).includes('server-only-token'));assert.ok(!JSON.stringify(history).includes(p.callback_token));
  await f.send('companion_poll');assert.equal(f.calls.length,1);
});
test('owner switches, invalid text, invalid origin and unsigned callbacks cannot post or read another account',async()=>{
  const f=fixture();assert.equal((await f.send('companion_send',{owner_id:A,request_id:ID,text:'wrong'},'b')).status,409);
  assert.equal((await f.send('companion_send',{request_id:ID,text:'x'.repeat(2001)})).status,400);assert.equal(f.messages.length,0);
  await f.send('companion_send',{request_id:ID,text:'我的留言'});
  await f.ready();
  const pack=JSON.parse(f.runs[0].result);assert.throws(()=>validateCompanionReply(JSON.stringify({format:'wrong'}),pack));
  assert.equal((await f.reply(0,x=>({...x,message_id:B}))).status,400);
  assert.equal((await f.send('companion_poll')).data.messages[0].status,'failed');assert.equal(f.calls.length,1);
});
test('uncertain starts are not refired, expiry is visible, and the original run gate queues a message',async()=>{
  const f=fixture(async()=>{throw Error('timeout');});await f.send('companion_send',{request_id:ID,text:'慢慢回。'});
  await f.ready();
  await f.send('companion_poll');assert.equal(f.calls.length,1);assert.equal(f.messages[0].status,'running');
  f.advance(16*60000);const expired=await f.send('companion_poll');assert.equal(expired.data.messages[0].status,'failed');assert.equal(f.calls.length,1);
  const g=fixture();g.runs.push({id:B,user_id:A,request_id:B,status:'running',expires_at:'2099-01-01',created_at:'2026-11-10T12:00:00+09:00'});
  const waiting=await g.send('companion_send',{request_id:ID,text:'等你忙完。'});assert.equal(waiting.data.messages[0].status,'queued');assert.equal(g.calls.length,0);
});
test('concurrent pollers claim one task; callback is bound to its allowed records and immutable after success',async()=>{
  const f=fixture();await f.send('companion_send',{request_id:ID,text:'你在做什么？',context:null});
  await f.send('companion_poll');f.advance(46*60000);
  await Promise.all([f.send('companion_poll'),f.send('companion_poll')]);assert.equal(f.calls.length,1);
  assert.equal((await f.reply()).status,200);const first=f.messages[0].reply;
  assert.equal((await f.reply(0,x=>({...x,reply:'overwrite'}))).status,200);assert.equal(f.messages[0].reply,first);
  const binding=JSON.parse(f.runs[0].result);assert.throws(()=>validateCompanionReply(JSON.stringify({...binding,used_record_keys:['not-shared']}),binding));
});
test('proactive letters deduplicate across devices and wait before another greeting',async()=>{
  const f=fixture();await Promise.all([f.send('companion_auto'),f.send('companion_auto')]);assert.equal(f.messages.length,1);assert.equal(f.calls.length,1);
  assert.equal((await f.reply()).status,200);await f.send('companion_auto');assert.equal(f.calls.length,1);
  f.advance(181*60000);await f.send('companion_auto');assert.equal(f.calls.length,2);
});
test('not discussing a fresh record does not silence future daily-life letters',async()=>{
  const f=fixture();await f.send('companion_auto');assert.equal(f.calls.length,1);
  await f.reply(0,x=>({...x,used_record_keys:[],reply:'我想和你出去吃点东西。哪天有空？'}));
  f.advance(181*60000);await f.send('companion_auto');assert.equal(f.calls.length,2);
});
test('proactive intervals stay between one and three hours and do not reroll on polls or at 04:00',()=>{
  const at=Date.parse('2026-11-20T03:59:00+09:00');
  const row={id:ID,kind:'letter',status:'completed',created_at:new Date(at-60000).toISOString(),replied_at:new Date(at).toISOString()};
  const window=companionProactiveWindow(A,at,[row]);
  assert.ok(window.nextAt-at>=3600000&&window.nextAt-at<=3*3600000);
  for(let i=1;i<10;i++)assert.equal(companionProactiveWindow(A,at+i*60000,[row]).nextAt,window.nextAt);
  assert.equal(companionProactiveWindow(A,at,[row]).count,1);
  assert.equal(companionProactiveWindow(A,at+60000,[row]).count,0);
  assert.equal(companionProactiveWindow(A,at+60000,[row]).allowed,false,'day rollover does not permit an immediate second letter');
  assert.equal(companionProactiveWindow(A,window.nextAt-1,[row]).allowed,false);
  assert.equal(companionProactiveWindow(A,window.nextAt,[row]).allowed,true);
  const intervals=new Set();for(let i=0;i<30;i++)intervals.add(companionProactiveWindow(A,at,[{...row,id:'letter-'+i}]).nextAt);
  assert.ok(intervals.size>20);
});
test('daily 3–5 quota is stable per owner/workday and excludes every manual response',()=>{
  const at=Date.parse('2026-11-20T15:00:00+09:00'),limits=new Set();
  for(let i=0;i<60;i++){
    const day=at+i*86400000,w=companionProactiveWindow(A,day,[]);limits.add(w.limit);
    assert.ok(w.limit>=3&&w.limit<=5);assert.equal(companionProactiveWindow(A,day+60000,[]).limit,w.limit);
  }
  assert.deepEqual([...limits].sort(),[3,4,5]);
  const limit=companionProactiveWindow(A,at,[]).limit;
  const letters=Array.from({length:limit},(_,i)=>({id:'l'+i,kind:'letter',created_at:'2026-11-20T05:00:00+09:00'}));
  const replies=Array.from({length:30},(_,i)=>({id:'m'+i,kind:'message',created_at:'2026-11-20T06:00:00+09:00'}));
  const w=companionProactiveWindow(A,at,[...letters,...replies]);assert.equal(w.count,limit);assert.equal(w.allowed,false);
  assert.equal(companionProactiveWindow(A,at,replies).count,0);
});
test('a full proactive quota still allows manual replies, and polls cannot create catch-up letters',async()=>{
  const f=fixture();f.setTime('2026-11-20T08:00:00+09:00');
  const limit=companionProactiveWindow(A,Date.parse('2026-11-20T08:00:00+09:00'),[]).limit;
  for(let i=0;i<limit;i++){
    await Promise.all([f.send('companion_auto'),f.send('companion_auto')]);assert.equal(f.calls.length,i+1);
    await f.reply(i);f.advance(181*60000);
  }
  for(let i=0;i<5;i++)await f.send('companion_auto');assert.equal(f.calls.length,limit);
  assert.equal(f.messages.filter(x=>x.kind==='letter').length,limit);
  await f.send('companion_send',{request_id:ID,text:'这个回复不占主动来信额度。'});await f.ready();assert.equal(f.calls.length,limit+1);
});
test('an already queued automatic letter cannot bypass the proactive gap',async()=>{
  const f=fixture();f.setTime('2026-11-20T08:00:00+09:00');
  await f.store.companionInsert({id:ID,user_id:A,dedupe_key:'done',kind:'letter',status:'completed',reply:'早。',created_at:'2026-11-19T22:50:00Z',replied_at:'2026-11-19T22:50:20Z'});
  await f.store.companionInsert({id:B,user_id:A,dedupe_key:'queued',kind:'letter',status:'queued',created_at:'2026-11-19T22:51:00Z'});
  await f.send('companion_poll');assert.equal(f.calls.length,0);
  f.advance(181*60000);await f.send('companion_poll');assert.equal(f.calls.length,1);
});
test('weather is added only after winning a due run; unavailable weather never blocks a reply',async()=>{
  let reads=0;
  const snapshot={city:'大阪',source:'Open-Meteo',temperature_c:12,condition:'小雨',observed_at:'2026-11-10T05:00:00Z'};
  const f=fixture(undefined,async()=>{reads++;return snapshot;});
  await f.send('companion_send',{request_id:ID,text:'今天想吃什么？'});
  await f.send('companion_poll');assert.equal(reads,0);
  await f.ready();assert.equal(reads,1);assert.ok(f.calls[0].payload.prompt.includes(JSON.stringify(snapshot)));
  assert.match(f.calls[0].payload.prompt,/Milo是男性，是Jane的男朋友/);
  assert.ok(f.calls[0].payload.prompt.indexOf('本次用户已保存的世界档案')<f.calls[0].payload.prompt.indexOf('本次桌面留言已确认'));
  await f.send('companion_poll');assert.equal(reads,1);
  const g=fixture(undefined,async()=>{throw Error('offline')});await g.send('companion_auto');assert.equal(g.calls.length,1);assert.match(g.calls[0].payload.prompt,/<milo-weather>null<\/milo-weather>/);
});
test('a manually sent message goes before an older automatic letter that lost the run gate',async()=>{
  const f=fixture();
  await f.store.companionInsert({id:B,user_id:A,dedupe_key:'older-letter',kind:'letter',user_text:'',status:'queued',created_at:'2026-11-10T01:00:00Z'});
  await f.store.companionInsert({id:ID,user_id:A,dedupe_key:ID,kind:'message',user_text:'先接这条留言。',status:'queued',created_at:'2026-11-10T02:00:00Z'});
  await f.ready();assert.equal(JSON.parse(f.runs[0].result).message_id,ID);assert.equal(f.calls.length,1);
});
test('manual mail waits once across duplicate sends, repeated polls and state changes, without starting paid work',async()=>{
  const f=fixture();const sent=await f.send('companion_send',{request_id:ID,text:'这本书好看吗？'});
  assert.equal(sent.data.waiting,'later');assert.equal(f.calls.length,0);
  const deadline=f.messages[0].reply_not_before;assert.ok(deadline);
  for(let i=0;i<5;i++)await f.send('companion_poll');
  await f.send('companion_send',{request_id:ID,text:'same request'});
  assert.equal(f.messages.length,1);assert.equal(f.messages[0].reply_not_before,deadline);assert.equal(f.calls.length,0);
  f.advance(46*60000);
  await f.send('companion_poll',{context:null});assert.equal(f.calls.length,0,'a due message still cannot start during sleep');
  await f.send('companion_poll');assert.equal(f.calls.length,1);
});
test('one reading state includes quick, medium and absorbed delays, with more long waits than relaxed states',()=>{
  const now=Date.parse('2026-11-19T12:00:00+09:00'),buckets=[0,0,0],relaxed=[0,0,0];
  for(let i=0;i<1500;i++){
    const message={user_id:A,id:'sample-'+i};
    for(const [state,result] of [['bedroom_read',buckets],['bedroom_tea',relaxed]]){
      const activity={state,key:'same-session'};
      const due=companionReplyAt(message,activity,now),seconds=(Date.parse(due)-now)/1000;
      assert.equal(companionReplyAt(message,activity,now),due);
      assert.ok(seconds>=15&&seconds<=2700);
      result[seconds<=90?0:seconds<=720?1:2]++;
    }
  }
  assert.ok(buckets.every(x=>x>200));assert.ok(buckets[2]>relaxed[2]);assert.ok(relaxed[0]>buckets[0]);
});
test('record snapshot covers six new ledgers and the new diet, excludes assets/old diet and uses the 04:00 workday',()=>{
  const f=fixture();f.inputs.wallet_accounts_v1.accounts={bank:{balance:99999999,note:'do not send'}};
  f.inputs.meal_log_db={private:'old diet'};f.inputs.calorie_log_db.records.push({id:'old',date:'2026-09-01',type:'intake',detail:'old meal',kcal:1});
  const rows=recentCompanionRecords(f.inputs,Date.parse('2026-11-10T14:00:00+09:00'));
  assert.equal(rows.length,7);assert.equal(rows.filter(x=>x.source.startsWith('ledger:')).length,6);assert.ok(!JSON.stringify(rows).includes('99999999'));assert.ok(!JSON.stringify(rows).includes('old meal'));
  assert.equal(companionDay(Date.parse('2026-11-10T03:59:59+09:00')),'2026-11-09');
  f.inputs.cbi_db={work:{suitcase:{points:987654,cleanupLog:[{id:'a',size:'small',at:'2026-11-10T10:00:00+09:00'},{id:'b',size:'small',at:'2026-11-10T11:00:00+09:00'}],items:[{id:'item',status:'collected',broughtOn:'2026-11-10',name:'测试物品',image:'do-not-send-image'}]}}};
  const suitcase=recentCompanionRecords(f.inputs,Date.parse('2026-11-10T14:00:00+09:00')).filter(x=>x.source==='suitcase');
  assert.equal(suitcase.length,2);assert.ok(suitcase.some(x=>x.detail==='当日累计清出 · 小×2'));assert.ok(!JSON.stringify(suitcase).includes('do-not-send-image'));assert.ok(!JSON.stringify(suitcase).includes('987654'));
});
test('REST record reads use the verified caller bearer token and all message reads/updates scope by owner',async()=>{
  const seen=[];const store=createRestStore({...env,SUPABASE_SERVICE_ROLE_KEY:'server',SUPABASE_ANON_KEY:'public'},async(url,options)=>{seen.push({url,options});return Response.json([]);});
  await store.companionInputs(A,'caller');assert.equal(seen.length,3);assert.ok(seen.every(x=>x.options.headers.Authorization==='Bearer caller'&&x.url.includes('user_id=eq.'+A)));
  await store.companionHistory(B);await store.companionQueue(B);await store.companionUpdate(B,ID,{status:'completed'},'running');await store.companionLetters(B,'2026-11-19T19:00:00Z');assert.ok(seen.slice(3).every(x=>x.url.includes('user_id=eq.'+B)));
  await store.companionSchedule(B,ID,'2026-11-19T06:00:00Z');
  assert.ok(seen.at(-1).url.includes('user_id=eq.'+B));assert.match(seen.at(-1).url,/status=eq\.queued&reply_not_before=is\.null/);
});
test('client retries the same uncertain draft, clears account views, and rejects ABA late responses',async()=>{
  const data=new Map();const storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};let user=A, resolve, calls=[];
  const model=new CompanionMailbox({owner:()=>user,storage,context:()=>({}),uuid:()=>ID,client:{functions:{invoke:async(name,{body})=>{calls.push(body);return {error:Error('offline')};}}}});
  assert.equal(await model.send('hello'),false);assert.equal(await model.send('hello'),false);assert.equal(calls[0].request_id,calls[1].request_id);assert.equal(calls[0].owner_id,A);
  model.client.functions.invoke=()=>new Promise(r=>resolve=r);const pending=model.call('companion_list');user='';model.identity();user=A;model.identity();resolve({data:{messages:[{id:ID,status:'completed',reply:'late'}]}});await pending;assert.equal(model.items.length,0);
  model.items=[{id:ID,status:'completed',reply:'one',replied_at:'2026-11-10T12:00:00Z'}];model.markRead();
  model.items.push({id:B,status:'completed',reply:'two',replied_at:'2026-11-10T12:00:01Z'});assert.equal(model.unread,1,'read markers follow server timestamps instead of a device clock');
});


test('cloud ticks alone deliver several real-time letters; reconnect reads them without generating a backlog',async()=>{
  const f=fixture();f.setTime('2026-11-20T04:00:00+09:00');
  const start=f.time(),limit=companionProactiveWindow(A,start,[]).limit;
  for(let i=0;i<24*30;i++){
    const calls=f.calls.length;
    assert.equal((await f.tick()).status,200);
    if(f.calls.length>calls){
      assert.ok(scheduledCompanionContext(f.inputs,f.time()).context,'Jane must be awake and available');
      assert.equal((await f.reply(calls)).status,200);
    }
    if(i<24*30-1)f.advance(2*60000);
  }
  assert.equal(f.messages.length,limit);
  assert.ok(f.messages.length>=3&&f.messages.length<=5);
  assert.ok(f.messages.every(x=>x.kind==='letter'&&x.status==='completed'&&Date.parse(x.replied_at)>=start));
  for(let i=1;i<f.messages.length;i++)assert.ok(Date.parse(f.messages[i].created_at)-Date.parse(f.messages[i-1].replied_at)>=3600000);
  const calls=f.calls.length, opened=await f.send('companion_list');
  assert.equal(f.calls.length,calls);assert.equal(opened.data.messages.length,limit);
  assert.equal(f.ticks.size,0,'claimed inputs are deleted immediately');
});

test('the private tick authenticates only a live one-use database token and cannot override its enrolled account',async()=>{
  const f=fixture();f.setTime('2026-11-20T14:00:00+09:00');
  const registered=await f.makeTick(A);
  assert.equal((await f.requestTick({...registered,token:'a'.repeat(64)})).status,401);
  assert.equal((await f.requestTick(registered,{Origin:'https://natumi-cgnj.github.io'})).status,403);
  const stale=await f.makeTick(A,{expires_at:new Date(f.time()-1).toISOString()});
  assert.equal((await f.requestTick(stale)).status,401);
  const allowed=await f.requestTick(registered,{}, {owner_id:B,action:'companion_send',text:'must not be read'});
  assert.equal(allowed.status,200);
  assert.deepEqual(Object.keys(allowed.data).sort(),['ok','waiting']);
  assert.equal((await f.requestTick(registered)).status,401);
  assert.ok(f.messages.every(x=>x.user_id===A));
  assert.ok(f.calls.every(x=>!x.payload.prompt.includes('must not be read')));
  assert.equal((await f.send('companion_list',{},'b')).data.messages.length,0);
});

test('offline queue waits for Jane and then replies without any client poll or proactive quota use',async()=>{
  const f=fixture();f.setTime('2026-11-20T04:00:00+09:00');
  assert.equal(scheduledCompanionContext(f.inputs,f.time()).context,null);
  await f.send('companion_send',{request_id:ID,text:'晚一点回我就好。',context:null});
  await f.tick();assert.equal(f.calls.length,0);assert.equal(f.messages[0].status,'queued');
  for(let i=0;i<30*24&&f.calls.length===0;i++){f.advance(2*60000);await f.tick();}
  assert.equal(f.calls.length,1);
  assert.equal(f.messages[0].kind,'message');
  assert.ok(f.messages[0].reply_not_before);
  assert.ok(Date.parse(f.messages[0].reply_not_before)<=f.time());
  assert.equal((await f.reply()).status,200);
  assert.equal(companionProactiveWindow(A,f.time(),f.messages).count,0);
  assert.equal((await f.send('companion_list')).data.messages[0].status,'completed');
});

test('a cloud tick and two online companions share one atomic run and one delivery',async()=>{
  const f=fixture();f.setTime('2026-11-20T08:00:00+09:00');
  while(!scheduledCompanionContext(f.inputs,f.time()).context)f.advance(2*60000);
  await Promise.all([f.tick(),f.send('companion_auto'),f.send('companion_auto')]);
  assert.equal(f.calls.length,1);assert.equal(f.messages.length,1);
  await f.reply();
  assert.equal((await f.send('companion_list')).data.messages.length,1);
});
