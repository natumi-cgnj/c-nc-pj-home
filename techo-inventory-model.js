/* Techo physical inventory. Separate from the Item/List reference archive. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TechoInventoryModel = api;
})(globalThis, function () {
  'use strict';
  const KEY = 'techo_inventory_v1';
  const KINDS = Object.freeze(['consumable', 'durable', 'undecided']);
  const LEVELS = Object.freeze(['new', 'light', 'half', 'low', 'finished']);
  const empty = () => ({version: 1, items: [], groups: []});
  const text = value => typeof value === 'string' ? value.trim() : '';
  const itemById = (state, id) => state.items.find(item => item.id === id);
  const groupById = (state, id) => state.groups.find(group => group.id === id);
  const isFinished = item => item.kind === 'consumable' && item.remaining === 'finished';
  const isUsing = item => Boolean(item.inUse && !isFinished(item));
  const light = item => isFinished(item) ? 'finished' : isUsing(item) ? 'using' : 'unlit';
  const levelBars = item => item.kind === 'consumable' ? LEVELS.length - 1 - LEVELS.indexOf(item.remaining) : null;
  function makeId(prefix) {
    const uuid = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
    return prefix + '_' + uuid;
  }
  function normalizeItem(input, id) {
    const kind = KINDS.includes(input.kind) ? input.kind : 'consumable';
    const remaining = LEVELS.includes(input.remaining) ? input.remaining : 'new';
    const item = {
      id,
      name: text(input.name),
      category: text(input.category),
      kind,
      remaining, // Kept when management type changes; visible only for consumables.
      inUse: input.inUse === true,
      image: text(input.image),
      note: text(input.note),
      groupId: text(input.groupId) || null
    };
    if (!item.id || !item.name) throw new Error('invalid-item');
    if (isFinished(item)) item.inUse = false;
    return item;
  }
  function normalizeGroup(input, id) {
    const group = {id, name: text(input.name), primaryId: text(input.primaryId) || null};
    if (!group.id || !group.name) throw new Error('invalid-group');
    return group;
  }
  function normalize(value) {
    if (!value || value.version !== 1 || !Array.isArray(value.items) || !Array.isArray(value.groups)) {
      throw new Error('invalid-inventory');
    }
    const result = {
      version: 1,
      items: value.items.map(item => normalizeItem(item, text(item.id))),
      groups: value.groups.map(group => normalizeGroup(group, text(group.id)))
    };
    for (const records of [result.items, result.groups]) {
      if (new Set(records.map(record => record.id)).size !== records.length) throw new Error('duplicate-id');
    }
    const groupIds = new Set(result.groups.map(group => group.id));
    for (const item of result.items) if (!groupIds.has(item.groupId)) item.groupId = null;
    repairPrimaries(result);
    return result;
  }
  function read(storage) {
    const raw = storage.getItem(KEY);
    return raw === null ? empty() : normalize(JSON.parse(raw));
  }
  function copy(state) {
    return {version: 1, items: state.items.map(item => ({...item})), groups: state.groups.map(group => ({...group}))};
  }
  function repairPrimaries(state) {
    const members = new Map(state.items.map(item => [item.id, item.groupId]));
    for (const group of state.groups) {
      if (members.get(group.primaryId) !== group.id) group.primaryId = null;
    }
  }
  function assertGroup(state, groupId) {
    if (groupId && !groupById(state, groupId)) throw new Error('missing-group');
  }
  function createItem(state, fields, id = makeId('item')) {
    if (itemById(state, id)) throw new Error('duplicate-id');
    const next = copy(state);
    const item = normalizeItem(fields, id);
    assertGroup(next, item.groupId);
    next.items.unshift(item);
    return next;
  }
  function updateItem(state, id, patch) {
    const next = copy(state);
    const index = next.items.findIndex(item => item.id === id);
    if (index < 0) throw new Error('missing-item');
    const item = normalizeItem({...next.items[index], ...patch}, id);
    assertGroup(next, item.groupId);
    next.items[index] = item;
    repairPrimaries(next);
    return next;
  }
  function setRemaining(state, id, remaining) {
    const item = itemById(state, id);
    if (!item || item.kind !== 'consumable' || !LEVELS.includes(remaining)) throw new Error('invalid-status');
    return updateItem(state, id, {remaining});
  }
  function setUsing(state, id, inUse) {
    const item = itemById(state, id);
    if (!item || (inUse && isFinished(item))) throw new Error('invalid-status');
    return updateItem(state, id, {inUse});
  }
  function removeItem(state, id) {
    if (!itemById(state, id)) throw new Error('missing-item');
    const next = copy(state);
    next.items = next.items.filter(item => item.id !== id);
    repairPrimaries(next);
    return next;
  }
  function saveGroup(state, fields, id = null, newId = makeId('group')) {
    const next = copy(state);
    if (id && !groupById(next, id)) throw new Error('missing-group');
    if (!id && groupById(next, newId)) throw new Error('duplicate-id');
    const group = normalizeGroup(fields, id || newId);
    // One physical object, one current group. The primary is also a member.
    const desired = new Set([...(fields.memberIds || []), ...(group.primaryId ? [group.primaryId] : [])]);
    for (const memberId of desired) if (!itemById(next, memberId)) throw new Error('missing-item');
    for (const item of next.items) {
      if (desired.has(item.id)) item.groupId = group.id;
      else if (item.groupId === group.id) item.groupId = null;
    }
    if (id) next.groups[next.groups.findIndex(entry => entry.id === id)] = group;
    else next.groups.unshift(group);
    repairPrimaries(next);
    return next;
  }
  function removeGroup(state, id) {
    if (!groupById(state, id)) throw new Error('missing-group');
    const next = copy(state);
    next.groups = next.groups.filter(group => group.id !== id);
    for (const item of next.items) if (item.groupId === id) item.groupId = null;
    return next;
  }
  const members = (state, groupId) => state.items.filter(item => item.groupId === groupId);
  const categories = state => [...new Set(state.items.map(item => item.category).filter(Boolean))].sort((a,b) => a.localeCompare(b));
  // The two working pages are views of the same physical records, not separate archives.
  const placement=item=>item.groupId||isUsing(item)||isFinished(item)?'system':'stock';
  const stockItems=state=>state.items.filter(item=>placement(item)==='stock');
  const activeItems=state=>state.items.filter(item=>!item.groupId&&isUsing(item));
  const completedItems=state=>state.items.filter(item=>!item.groupId&&isFinished(item));
  function stockCategories(state,kind){
    const groups=new Map();
    for(const item of stockItems(state)){
      if(item.kind!==kind)continue;
      const category=item.category||'';
      if(!groups.has(category))groups.set(category,{key:'category:'+category,category,items:[]});
      groups.get(category).items.push(item);
    }
    return [...groups.values()];
  }
  function sortEntries(state,spec){
    const records=items=>items.map(item=>({key:item.id,items:[item]}));
    if(spec.scope==='stock-categories')return stockCategories(state,spec.kind);
    if(spec.scope==='stock-items')return records(stockItems(state).filter(item=>item.kind===spec.kind&&(item.category||'')===spec.category));
    if(spec.scope==='systems')return state.groups.map(group=>({key:group.id,group}));
    if(spec.scope==='members'){
      const group=groupById(state,spec.groupId);if(!group)throw new Error('stale');
      return records(members(state,group.id).filter(item=>item.id!==group.primaryId));
    }
    if(spec.scope==='using')return records(activeItems(state));
    if(spec.scope==='finished')return records(completedItems(state));
    throw new Error('stale');
  }
  const sortKeys=(state,spec)=>sortEntries(state,spec).map(entry=>entry.key);
  function reorder(state,spec,order,expected){
    const next=copy(state),entries=sortEntries(next,spec),keys=entries.map(entry=>entry.key);
    if(!Array.isArray(order)||order.length!==keys.length||new Set(order).size!==keys.length||
       order.some(key=>!keys.includes(key))||(expected&&JSON.stringify(expected)!==JSON.stringify(keys)))throw new Error('stale');
    const lookup=new Map(entries.map(entry=>[entry.key,entry]));
    if(spec.scope==='systems')next.groups=order.map(key=>lookup.get(key).group);
    else{
      const ordered=order.flatMap(key=>lookup.get(key).items),ids=new Set(ordered.map(item=>item.id));let i=0;
      next.items=next.items.map(item=>ids.has(item.id)?ordered[i++]:item);
    }
    return next;
  }
  function stats(state) {
    const result = {total: state.items.length, consumables: 0, durables: 0, undecided: 0, unfinished: 0, low: 0, finished: 0, using: 0, groups: state.groups.length};
    for (const item of state.items) {
      if (isUsing(item)) result.using++;
      if (item.kind === 'durable') result.durables++;
      else if (item.kind === 'undecided') result.undecided++;
      else if (item.kind === 'consumable') {
        result.consumables++;
        if (isFinished(item)) result.finished++;
        else {
          result.unfinished++;
          if (item.remaining === 'low') result.low++;
        }
      }
    }
    return result;
  }
  function statusMatches(item, status) {
    if (!status || status === 'all') return true;
    if (status === 'using') return isUsing(item);
    if (status === 'idle') return !isFinished(item) && !isUsing(item);
    if (status === 'unfinished') return item.kind === 'consumable' && !isFinished(item);
    return item.kind === 'consumable' && item.remaining === status;
  }
  const searchable = values => values.join(' ').toLocaleLowerCase();
  function filterItems(state, filters = {}) {
    const query = text(filters.query).toLocaleLowerCase();
    const names = new Map(state.groups.map(group => [group.id, group.name]));
    return state.items.filter(item => (
      (!filters.kind || filters.kind === 'all' || item.kind === filters.kind) &&
      (!filters.category || item.category === filters.category) &&
      statusMatches(item, filters.status) &&
      (!query || searchable([item.name, item.category, item.note, names.get(item.groupId)]).includes(query))
    ));
  }
  function filterGroups(state, query = '') {
    const term = text(query).toLocaleLowerCase();
    return state.groups.filter(group => !term || searchable([group.name, ...members(state, group.id).flatMap(item => [item.name, item.category, item.note])]).includes(term));
  }
  return Object.freeze({KEY, KINDS, LEVELS, empty, normalize, read, makeId, itemById, groupById, isFinished, isUsing, light, levelBars, createItem, updateItem, setRemaining, setUsing, removeItem, saveGroup, removeGroup, members, categories, placement, stockItems, activeItems, completedItems, stockCategories, sortKeys, reorder, stats, filterItems, filterGroups});
});
