(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CinemaSeries = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const clean = value => typeof value === 'string' ? value.trim() : '';
  const keyFor = title => clean(title).normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();
  const numberFor = value => {
    const number = Number(value);
    return Number.isInteger(number) && number >= 1 && number <= 999 ? number : null;
  };
  const digits = '零一二三四五六七八九';
  function seasonNumber(value) {
    if (/^\d{1,3}$/.test(value)) return numberFor(value);
    if (value === '两') return 2;
    if (value.length === 1 && value !== '十') return numberFor(digits.indexOf(value));
    const [tens, ones] = value.split('十');
    return numberFor(10 * (tens ? digits.indexOf(tens) : 1) + (ones ? digits.indexOf(ones) : 0));
  }
  function splitTitle(value, kind) {
    const name = clean(value).normalize('NFKC');
    const suffix = kind === 'reading'
      ? name.match(/(?:[\s·・:–—\-([]+(?:vol(?:ume)?\.?\s*|v)(\d{1,3})|(?:第\s*|(?<!\d))([\d一二两三四五六七八九十]{1,3})\s*[卷巻冊册])(?:\s*[)\]])?$/i)
      : name.match(/(?:[\s·・:–—\-([]+(?:season\s*|s)(\d{1,3})|第\s*([\d一二两三四五六七八九十]{1,3})\s*季|シーズン\s*(\d{1,3}))(?:\s*[)\]])?$/i);
    if (!suffix) return null;
    const title = name.slice(0, suffix.index).replace(/[\s·・:–—\-([]+$/, '');
    const number = seasonNumber(suffix[1] || suffix[2] || suffix[3]);
    return title && number ? { title, number } : null;
  }
  function makeAssignment(title, number, standalone = false) {
    if (standalone) return false;
    const name = clean(title);
    if (!name && !String(number ?? '').trim()) return undefined;
    const season = /^\d{1,3}$/.test(String(number).trim()) && numberFor(number);
    if (!name || !season) throw Error('Enter a series title and a season number from 1 to 999.');
    return { title: name, number: season };
  }
  function readAssignment(value) {
    if (!value || typeof value !== 'object') return null;
    try { return makeAssignment(value.title, value.number) || null; }
    catch { return null; }
  }
  function grouped(values, key) {
    const buckets = new Map();
    for (const value of values) {
      const id = key(value);
      if (!buckets.has(id)) buckets.set(id, []);
      buckets.get(id).push(value);
    }
    return buckets;
  }
  const compareSeasons = (a, b) => (a.number ?? Infinity) - (b.number ?? Infinity);
  const hasDuplicateNumbers = rows => {
    const numbers = rows.map(row => row.number).filter(Boolean);
    return new Set(numbers).size < numbers.length;
  };
  function memberKeys(row) {
    const project = row.project.id;
    if (!project) return [];
    const legacy = JSON.stringify([project, 'title', row.name]);
    return row.item.id ? [JSON.stringify([project, 'id', row.item.id]), legacy] : [legacy];
  }
  const seriesDetails = value => (Array.isArray(value) ? value : [])
    .filter(record => Array.isArray(record?.members) && (clean(record.name) || clean(record.cover)));
  const favoriteLabels = Object.freeze({event:'Event',remake:'Remake',au:'AU'});
  const defaultName = group => group.seasons.length > 1 ? group.title : group.seasons[0].name;
  const displayName = group => clean(group.details?.name) || defaultName(group);
  const seasonCover = group => group.seasons.find(row => row.item.img)?.item.img || '';
  const cover = group => clean(group.details?.cover) || seasonCover(group);
  const canEdit = group => !!group && group.seasons.some(row => row.item.series !== false &&
    (group.seasons.length > 1 || row.number || group.details) && memberKeys(row).length);
  function replaceGroupRecord(records, group, value) {
    const members = [...new Set(group.seasons.map(row => memberKeys(row)[0]).filter(Boolean))];
    if (!members.length) throw Error('Series changed. Reopen it to edit.');
    const matching = new Set(group.seasons.flatMap(memberKeys));
    const next = (Array.isArray(records) ? records : []).flatMap(record => {
      if (!Array.isArray(record?.members)) return [];
      const remaining = record.members.filter(member => !matching.has(member));
      return remaining.length ? [{...record, members: remaining}] : [];
    });
    if (value) next.push({members, ...value});
    return next;
  }
  function updateDetails(records, group, {name, cover}) {
    return replaceGroupRecord(seriesDetails(records), group, name || cover ? {name, cover} : null);
  }
  function favoriteFor(records, group) {
    if (!group || !Array.isArray(records)) return null;
    const members = new Set(group.seasons.flatMap(memberKeys));
    const matches = records.filter(record => Array.isArray(record?.members) && record.members.some(member => members.has(member)));
    if (!matches.length) return null;
    return {
      reasons: Object.keys(favoriteLabels).filter(reason => matches.some(row => Array.isArray(row.reasons) && row.reasons.includes(reason))),
      note: [...new Set(matches.map(row => clean(row.note)).filter(Boolean))].join('\n')
    };
  }
  function updateFavorite(records, group, favorite) {
    const value = favorite && {
      reasons: Object.keys(favoriteLabels).filter(reason => favorite.reasons.includes(reason)),
      note: clean(favorite.note)
    };
    return replaceGroupRecord(records, group, value);
  }
  function relocateDetails(details, moves) {
    const renamed = new Map();
    for (const {from, to} of moves) {
      const [target] = memberKeys(to);
      if (target) for (const member of memberKeys(from)) renamed.set(member, target);
    }
    let changed = false;
    const result = (Array.isArray(details) ? details : []).map(record => {
      if (!Array.isArray(record?.members) || !record.members.some(member => renamed.has(member))) return record;
      changed = true;
      return {...record, members: [...new Set(record.members.map(member => renamed.get(member) || member))]};
    });
    return changed ? result : details;
  }
  function index(projects, titleFor = (_project, item) => item.name, details, kind) {
    const byItem = new Map(), records = [];
    function group(title, seasons) {
      const result = { title, seasons: seasons.slice().sort(compareSeasons) };
      for (const row of seasons) byItem.set(row.item, result);
    }
    for (const project of projects) {
      if (!Array.isArray(project?.items)) continue;
      project.items.forEach((item, index) => {
        if (!item) return;
        const name = clean(titleFor(project, item, index)) || clean(item.name);
        const explicit = readAssignment(item.series);
        const parts = explicit || (item.series !== false && splitTitle(name, kind));
        const row = { project, index, item, name, number: parts?.number ?? null, title: parts?.title || name, explicit };
        records.push(row);
        group(row.title, [row]);
      });
    }
    function groupByTitle(rows) {
      const numbered = rows.filter(row => row.number !== null);
      if (!numbered.length || hasDuplicateNumbers(numbered)) return;
      const first = rows.filter(row => row.number === null);
      if (first.length === 1 && !numbered.some(row => row.number === 1)) {
        first[0].number = 1;
        numbered.push(first[0]);
      }
      const title = (numbered.find(row => row.explicit) || numbered[0]).title;
      group(title, numbered);
    }
    for (const rows of grouped(records.filter(row => row.title && row.item.series !== false), row => keyFor(row.title)).values()) {
      if (hasDuplicateNumbers(rows)) {
        // The same edition can be filed in several lists. Keep each list's
        // copy together when account-wide season numbers are ambiguous.
        for (const local of grouped(rows, row => row.project).values()) groupByTitle(local);
      } else groupByTitle(rows);
    }
    for (const rows of grouped(records, row => row.project).values()) {
      const targets = grouped(rows.filter(row => row.item.id), row => row.item.id);
      for (const source of rows) {
        const matches = targets.get(source.item.nextSeason?.linkedItemId);
        if (matches?.length !== 1) continue;
        const [target] = matches;
        if (source.item.series === false || target.item.series === false) continue;
        const previous = byItem.get(source.item), next = byItem.get(target.item);
        if (previous === next) continue;
        const seasons = [...previous.seasons, ...next.seasons];
        const titles = new Set(seasons.filter(row => row.explicit).map(row => keyFor(row.explicit.title)));
        if (titles.size > 1 || hasDuplicateNumbers(seasons)) continue;
        if (!source.number && !target.number && previous.seasons.length === 1) source.number = 1;
        const candidates = [[source, (target.number ?? 1) - 1], [target, (source.number ?? 0) + 1]];
        for (const [row, number] of candidates) {
          if (!row.number && numberFor(number) && !seasons.some(season => season.number === number)) row.number = number;
        }
        group(seasons.find(row => row.explicit)?.explicit.title || previous.title, seasons);
      }
    }
    const byMember = new Map();
    seriesDetails(details).forEach((record, index) => {
      for (const member of record.members) byMember.set(member, {record, index});
    });
    if (byMember.size) for (const series of new Set(byItem.values())) {
      let newest = null;
      for (const row of series.seasons) {
        if (row.item.series === false) continue;
        for (const member of memberKeys(row)) {
          const match = byMember.get(member);
          if (match && (!newest || match.index > newest.index)) newest = match;
        }
      }
      if (newest) series.details = newest.record;
    }
    return byItem;
  }
  return { index, cover, seasonCover, canEdit, defaultName, displayName, updateDetails, relocateDetails,
    favoriteLabels, favoriteFor, updateFavorite, splitTitle, makeAssignment, readAssignment };
});
