/* Shared, independent topic notebooks for Earn, Learn and Admin. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TopicWorkspaceModel = api;
})(globalThis, function () {
  'use strict';
  const WORK_TABS = Object.freeze([['log','LOG'],['idea','IDEA'],['active','ACTIVE']]);
  const CONFIG = Object.freeze({
    earn: {
      key: 'earn_topics_v1', title: 'Earn', noun: 'Source', nameLabel: '收入来源',
      tabs: WORK_TABS,
      sections: [['resources','RESOURCES'],['log','LOG'],['notes','NOTES'],['results','RESULTS']]
    },
    learn: {
      key: 'learn_topics_v1', title: 'Learn', noun: 'Topic', nameLabel: '学习主题',
      tabs: WORK_TABS,
      sections: [['resources','RESOURCES'],['notes','NOTES'],['log','PRACTICE'],['results','RESULTS']]
    },
    admin: {
      key: 'admin_topics_v1', title: 'Admin', noun: 'File', nameLabel: '名称', cover: false,
      sections: [['info','INFO'],['documents','DOCUMENTS'],['log','LOG']]
    }
  });
  const text = v => typeof v === 'string' ? v.trim() : '';
  const requireValue = (value, message) => {
    if (!value) throw new Error(message);
    return value;
  };
  const validStage = stage => WORK_TABS.some(([value]) => value === stage);
  const topicStage = entry => entry.stage ?? 'active';
  function config(mode) {
    return requireValue(CONFIG[mode], 'invalid workspace');
  }
  function empty(mode) {
    const c = config(mode);
    return {version:1, categories:[{id:'default',name:c.title.toUpperCase(),heading:c.title}], topics:[]};
  }
  function webUrl(value) {
    const raw = text(value);
    if (!raw) return '';
    try {
      const parsed = new URL(raw);
      return /^https?:$/.test(parsed.protocol) ? raw : '';
    } catch (_) { return ''; }
  }
  function validate(db, mode) {
    const cfg = config(mode), kinds = cfg.sections.map(section => section[0]);
    const stringFields = (object, fields) => fields.every(field => object[field] == null || typeof object[field] === 'string');
    requireValue(db && db.version === 1 && Array.isArray(db.categories) && db.categories.length && Array.isArray(db.topics), '无法读取栏目存档');
    const cats = new Set(), ids = new Set(), entries = new Set();
    for (const c of db.categories) {
      requireValue(c && text(c.id) && text(c.name) && text(c.heading) && !cats.has(c.id), '分类存档不完整');
      cats.add(c.id);
    }
    for (const topic of db.topics) {
      requireValue(topic && text(topic.id) && text(topic.title) && cats.has(topic.categoryId) && !ids.has(topic.id) && Array.isArray(topic.records) && stringFields(topic,['summary','cover']), '栏目存档不完整');
      requireValue(!cfg.tabs || validStage(topicStage(topic)), '无效栏目页面');
      ids.add(topic.id);
      for (const record of topic.records) {
        requireValue(record && text(record.id) && kinds.includes(record.kind) && !entries.has(record.id) && stringFields(record,['title','body','date','link']), '记录存档不完整');
        entries.add(record.id);
      }
    }
    return db;
  }
  // An unreadable existing value must never be replaced with an empty notebook.
  function parse(raw, mode) {
    return raw === null || raw === undefined ? empty(mode) : validate(JSON.parse(raw), mode);
  }
  const category = (db,id) => db.categories.find(c => c.id === id);
  const topic = (db,id) => db.topics.find(t => t.id === id);
  const record = (db,topicId,id) => topic(db,topicId)?.records.find(r => r.id === id);
  const topicsIn = (db,categoryId,stage) => db.topics.filter(t => t.categoryId === categoryId && (!stage || topicStage(t) === stage));
  function saveCategory(db, draft) {
    const name = requireValue(text(draft.name), '请输入分类名称');
    requireValue(!db.categories.some(c => c.id !== draft.id && c.name.toLowerCase() === name.toLowerCase()), '分类名称已存在');
    const existing = category(db,draft.id);
    if (draft.edit) requireValue(existing, '分类已不存在');
    const value = {...(existing || {}), id:requireValue(text(draft.id),'无效分类'), name, heading:text(draft.heading === undefined ? existing?.heading : draft.heading) || name};
    if (existing) Object.assign(existing,value);
    else db.categories.push(value);
    return value;
  }
  function removeCategory(db,id) {
    requireValue(db.categories.length > 1, '至少保留一个分类');
    requireValue(category(db,id), '分类已不存在');
    db.categories = db.categories.filter(c => c.id !== id);
    const destination = db.categories[0].id;
    db.topics.forEach(t => { if (t.categoryId === id) t.categoryId = destination; });
    return destination;
  }
  function moveCategory(db,id,targetId) {
    const from = db.categories.findIndex(c => c.id === id);
    const to = db.categories.findIndex(c => c.id === targetId);
    requireValue(from >= 0 && to >= 0,'分类已不存在');
    if (from === to) return;
    const [moved] = db.categories.splice(from,1);
    db.categories.splice(to,0,moved);
  }
  function renameHeading(db,id,heading) {
    requireValue(category(db,id),'分类已不存在').heading = requireValue(text(heading),'请输入标题');
  }
  function saveTopic(db,draft) {
    requireValue(category(db,draft.categoryId),'请选择归属分类');
    const existing = topic(db,draft.id);
    if (draft.edit) requireValue(existing,'栏目已不存在');
    const rawCover = draft.cover === undefined ? existing?.cover : draft.cover;
    const cover = webUrl(rawCover);
    requireValue(!text(rawCover) || cover,'图片链接无效');
    const value = {...(existing || {}), id:requireValue(text(draft.id),'无效栏目'), categoryId:draft.categoryId,
      title:requireValue(text(draft.title),'请输入栏目名称'), summary:text(draft.summary === undefined ? existing?.summary : draft.summary), cover, records:existing?.records || []};
    if (draft.stage !== undefined) value.stage = requireValue(validStage(draft.stage) && draft.stage,'无效栏目页面');
    if (existing) Object.assign(existing,value);
    else db.topics.push(value);
    return value;
  }
  function removeTopic(db,id) {
    requireValue(topic(db,id),'栏目已不存在');
    db.topics = db.topics.filter(t => t.id !== id);
  }
  function reorderWithin(rows,selection,id,targetId) {
    const from = selection.findIndex(entry => entry.id === id), to = selection.findIndex(entry => entry.id === targetId);
    requireValue(from >= 0 && to >= 0,'顺序已更新，请重试');
    if (from === to) return rows;
    const members = new Set(selection);
    const [moved] = selection.splice(from,1);
    selection.splice(to,0,moved);
    let index = 0;
    return rows.map(entry => members.has(entry) ? selection[index++] : entry);
  }
  function moveTopic(db,categoryId,stage,id,targetId) {
    db.topics = reorderWithin(db.topics,topicsIn(db,categoryId,stage),id,targetId);
  }
  function saveRecord(db,mode,topicId,draft) {
    const parent = requireValue(topic(db,topicId),'栏目已不存在');
    const old = record(db,topicId,draft.id);
    if (draft.edit) requireValue(old,'记录已不存在');
    requireValue(config(mode).sections.some(s => s[0] === draft.kind),'无效记录类型');
    const title = text(draft.title), body = text(draft.body), date = text(draft.date), link = webUrl(draft.link);
    requireValue(!text(draft.link) || link,'请输入有效的网址');
    requireValue(title || body || link,'请填写记录内容');
    const value = {...(old || {}),id:requireValue(text(draft.id),'无效记录'),kind:draft.kind,title,body,date,link};
    if (old) Object.assign(old,value);
    else parent.records.push(value);
    return value;
  }
  function removeRecord(db,topicId,id) {
    const parent = requireValue(topic(db,topicId),'栏目已不存在');
    requireValue(record(db,topicId,id),'记录已不存在');
    parent.records = parent.records.filter(r => r.id !== id);
  }
  function moveRecord(db,topicId,kind,id,targetId) {
    const parent = requireValue(topic(db,topicId),'栏目已不存在');
    parent.records = reorderWithin(parent.records,parent.records.filter(r => r.kind === kind),id,targetId);
  }
  return {config,empty,parse,validate,webUrl,category,topic,record,topicStage,topicsIn,saveCategory,removeCategory,moveCategory,renameHeading,saveTopic,removeTopic,moveTopic,saveRecord,removeRecord,moveRecord};
});
