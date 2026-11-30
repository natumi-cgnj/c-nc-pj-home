import '../../../character-runtime.js';
import { normalizeLanguage } from '../../../language-core.mjs';
import { storySnapshot, storyRevision, WORLD_FILES_KEY } from '../../../world-story-content.mjs';
import { RECORD_KEYS } from '../../../jane-companion-content.mjs';
import { companionSpeechContext } from '../../../jane-companion-dialogue.mjs';
import { createRestStore, digest, ClientError } from './claude-routine.mjs';
import { companionRequest } from './claude-companion.mjs';
import { createCompanionWeather } from './companion-weather.mjs';

const JST = 9 * 3600000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const createRuntime = globalThis.createCharacterRuntime;

// The browser engine uses local calendar dates. Only the scheduler's isolated
// Date implementation uses Japan time; do not mutate the process timezone.
class TokyoDate extends Date {
  constructor(...args) { super(...(args.length >= 2 ? [Date.UTC(...args) - JST] : args)); }
  shifted() { return new Date(this.getTime() + JST); }
  getFullYear() { return this.shifted().getUTCFullYear(); }
  getMonth() { return this.shifted().getUTCMonth(); }
  getDate() { return this.shifted().getUTCDate(); }
  getDay() { return this.shifted().getUTCDay(); }
  getHours() { return this.shifted().getUTCHours(); }
  getMinutes() { return this.shifted().getUTCMinutes(); }
  setHours(...args) { return this.setTime(this.shifted().setUTCHours(...args) - JST); }
  setDate(...args) { return this.setTime(this.shifted().setUTCDate(...args) - JST); }
}

export function scheduledCompanionContext(inputs, now) {
  // Legacy normalizations are allowed only in this throwaway map. No main-app
  // initialization, timers, wallet writes, or updates to synced records.
  const storage = new Map();
  for (const key of ['schedule_packs', 'schedule_user_events', 'cbi_db']) {
    if (inputs[key] != null) storage.set(key, JSON.stringify(inputs[key]));
  }
  const runtime = createRuntime({}, {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value))
  }, TokyoDate);
  const presence = runtime.getCbiCharacterPresence('jane', new Date(now));
  return { context: companionSpeechContext(runtime, now)?.context || null, away: presence?.location === 'away' };
}

// Only this internal scheduler may claim the DB-created, short-lived job.
// It has no general-purpose user_state reader or user-token/owner override.
export function createCompanionSchedulerStore(env, fetcher = fetch) {
  const store = createRestStore(env, fetcher), key = env.SUPABASE_SERVICE_ROLE_KEY;
  const base = env.SUPABASE_URL + '/rest/v1/jane_companion_background_ticks';
  async function rest(filter, method, body) {
    const result = await fetcher(base + '?' + filter, {
      method, headers: { apikey: key, Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json', Prefer: method === 'PATCH' ? 'return=representation' : 'return=minimal' },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(12000)
    });
    if (!result.ok) throw Error('scheduler_database_error');
    return method === 'PATCH' ? result.json() : null;
  }
  return { ...store,
    async claimTick(id, hash, at) {
      const filter = 'id=eq.' + encodeURIComponent(id) + '&token_hash=eq.' + encodeURIComponent(hash) +
        '&expires_at=gt.' + encodeURIComponent(at) + '&claimed_at=is.null&select=user_id,inputs';
      const rows = await rest(filter, 'PATCH', { claimed_at: at });
      return rows[0] || null;
    },
    async deleteTick(id) {
      await rest('id=eq.' + encodeURIComponent(id) + '&claimed_at=not.is.null', 'DELETE');
    }
  };
}

const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

export function createCompanionSchedulerHandler({
  env, store = createCompanionSchedulerStore(env), fetcher = fetch, cryptoApi = globalThis.crypto,
  now = () => Date.now(), weather = createCompanionWeather({ fetcher, now })
}) {
  return async req => {
    let id, claimed = false;
    try {
      if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
      // No accepted browser calls, authenticated sessions or arbitrary owners.
      // The random bearer is created by the database for precisely one tick.
      if (req.headers.has('origin')) return json({ error: 'scheduler_only' }, 403);
      const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('authorization') || '');
      id = req.headers.get('x-companion-tick') || '';
      if (!token || !UUID.test(id)) return json({ error: 'scheduler_unauthorized' }, 401);
      const tick = await store.claimTick(id, await digest(token[1], cryptoApi), new Date(now()).toISOString());
      if (!tick) return json({ error: 'scheduler_unauthorized' }, 401);
      claimed = true;
      const user = tick.user_id, inputs = tick.inputs;
      if (!UUID.test(user) || !inputs || typeof inputs !== 'object' || Array.isArray(inputs)) throw Error('invalid_scheduler_context');
      // Inputs are limited to this enrolled owner by the SQL job. Erase the
      // snapshot immediately after claiming, retaining it only in this request.
      await store.deleteTick(id);
      claimed = false;
      const at = now(), state = scheduledCompanionContext(inputs, at);
      await store.expire(user, new Date(at).toISOString());
      const scopedStore = { ...store, async companionInputs(owner) {
        if (owner !== user) throw Error('scheduler_owner_mismatch');
        return Object.fromEntries(RECORD_KEYS.map(key => [key, inputs[key] ?? null]));
      } };
      const language = normalizeLanguage(inputs.omn_terminal_language_v1?.dialogue);
      const getStory = async () => {
        const story = storySnapshot('sacramento', inputs[WORLD_FILES_KEY] || {}, inputs.cbi_db || null);
        const revision = await storyRevision(story, cryptoApi);
        return { ...story, language, versioned: story.versioned || language !== 'zh',
          revision: language === 'zh' ? revision : await digest(revision + ':dialogue:' + language, cryptoApi) };
      };
      // The very same queue, reply delay, state/quiet-period guards, quota,
      // run claims and callback used by the online companion.
      const result = await companionRequest({ input: { action: 'companion_auto', owner_id: user, ...state },
        user, store: scopedStore, now: () => at, cryptoApi, fetcher, env,
        getStory, getWeather: weather, digest, ClientError });
      // Never return the mailbox, snapshot, credentials or prompt to pg_net.
      return json({ ok: true, waiting: result.waiting });
    } catch {
      return json({ error: 'scheduler_failed' }, 500);
    } finally {
      if (claimed) { try { await store.deleteTick(id); } catch {} }
    }
  };
}
