import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { scheduledCompanionContext, createCompanionSchedulerStore } from '../supabase/functions/_shared/companion-scheduler.mjs';
import { companionSpeechContext } from '../jane-companion-dialogue.mjs';

const source = fs.readFileSync(new URL('../character-runtime.js', import.meta.url), 'utf8');
const id = '11111111-1111-4111-8111-111111111111';
const user = '22222222-2222-4222-8222-222222222222';
const initial = {
  schedule_packs: { version: 2, worlds: { liminal: { packs: [], events: [] }, cbi: { packs: [], events: [
    { id: 'field', title: '测试日程', startDate: '2026-11-14', endDate: '2026-11-14', assignment: 'field', participants: ['jane'] }
  ] } } },
  schedule_user_events: { version: 2, events: [
    { id: 'office', title: '测试日程', date: '2026-11-15', scope: 'world', worldId: 'cbi', assignment: 'office', companions: ['jane'] }
  ] },
  cbi_db: { work: { deployments: { '2026-11-16': { bossMode: 'office', fieldAgents: ['jane'], returnedAgents: ['jane'], returnedAt: '2026-11-16T12:45:00+09:00' } } } }
};
function browserRuntime(data) {
  const values = new Map(Object.entries(data).map(([key, value]) => [key, JSON.stringify(value)]));
  const window = {};
  vm.runInNewContext(source, { window, Date, console, localStorage: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value))
  }, setInterval: () => { throw Error('must not initialize'); } });
  return window.CharacterRuntime;
}

test('the server matches the real Japan-time client over month boundaries, rest days, sleep and changed deployments', () => {
  const previous = process.env.TZ;
  process.env.TZ = 'Asia/Tokyo';
  try {
    const runtime = browserRuntime(initial), seen = new Set(), start = Date.parse('2026-11-01T00:00:00+09:00');
    const snapshot = JSON.stringify(initial);
    for (let at = start; at < start + 33 * 86400000; at += 47 * 60000) {
      const p = runtime.getCbiCharacterPresence('jane', new Date(at));
      const expected = { context: companionSpeechContext(runtime, at)?.context || null, away: p.location === 'away' };
      assert.deepEqual(JSON.parse(JSON.stringify(scheduledCompanionContext(initial, at))), JSON.parse(JSON.stringify(expected)), new Date(at).toISOString());
      seen.add(p.sleeping ? 'sleep' : p.location);
    }
    assert.deepEqual([...seen].sort(), ['away', 'home', 'office', 'sleep']);
    assert.equal(JSON.stringify(initial), snapshot);
  } finally {
    if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous;
  }
});

test('cloud presence is independent of the server timezone and never uses another account snapshot', () => {
  const previous = process.env.TZ;
  const at = Date.parse('2026-11-15T14:00:00+09:00');
  try {
    process.env.TZ = 'UTC';
    const actual = scheduledCompanionContext(initial, at);
    process.env.TZ = 'America/Los_Angeles';
    assert.deepEqual(scheduledCompanionContext(initial, at), actual);
    const different = { ...initial, schedule_user_events: { version: 2, events: [
      { id: 'field', title: '测试', date: '2026-11-15', scope: 'world', worldId: 'cbi', assignment: 'field', companions: ['jane'] }
    ] } };
    assert.equal(scheduledCompanionContext(different, at).context, null);
    assert.deepEqual(scheduledCompanionContext(initial, at), actual, 'one tick cannot contaminate the next owner');
  } finally {
    if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous;
  }
});

test('scheduler claim is a single filtered service-only PATCH, returns only the job owner and snapshot, then erases it', async () => {
  const calls = [];
  const store = createCompanionSchedulerStore({ SUPABASE_URL: 'https://unit.test', SUPABASE_SERVICE_ROLE_KEY: 'test-server' },
    async (url, options) => {
      calls.push({ url: decodeURIComponent(url), options });
      return options.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json([{ user_id: user, inputs: {} }]);
    });
  const at = '2026-11-15T05:00:00.000Z', hash = 'a'.repeat(64);
  assert.deepEqual(await store.claimTick(id, hash, at), { user_id: user, inputs: {} });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.method, 'PATCH');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer test-server');
  assert.ok(calls[0].url.includes('id=eq.' + id));
  assert.ok(calls[0].url.includes('token_hash=eq.' + hash));
  assert.ok(calls[0].url.includes('expires_at=gt.' + at));
  assert.match(calls[0].url, /claimed_at=is\.null&select=user_id,inputs$/);
  await store.deleteTick(id);
  assert.equal(calls[1].options.method, 'DELETE');
  assert.match(calls[1].url, /id=eq\..+&claimed_at=not\.is\.null$/);
  assert.ok(calls.every(x => !x.url.includes('user_state')));
});
