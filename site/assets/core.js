export const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ja');
export function prepareWords(words) {
  return words.map(w => ({
    ...w,
    _form: normalize(w.form),
    _meanings: w.meanings.map(normalize),
    _inflections: (w.tumInflections ?? []).map(i => ({...i, key: normalize(i.form)})),
    _search: normalize([w.form, w.ipa, w.pos, ...w.meanings, ...w.tags, w.etymology, w.notes,
      ...(w.examples ?? []).flatMap(e => [e.text, e.translation])].join(' '))
  }));
}
export function searchWords(words, state) {
  const query = normalize(state.q).trim();
  const tokens = query.split(/\s+/).filter(Boolean);
  const results = [];
  for (const w of words) {
    if (state.pos.length && !state.pos.includes(w.pos)) continue;
    if (state.tags.length && !(state.mode === 'any' ? state.tags.some(t => w.tags.includes(t)) : state.tags.every(t => w.tags.includes(t)))) continue;
    // Match whole inflections only, so short fragments don't pull in every conjugation.
    const matches = w._inflections.filter(i => i.key && (i.key === query || tokens.includes(i.key)));
    if (!matches.some(i => i.key === query) &&
        !tokens.every(t => w._search.includes(t) || matches.some(i => i.key === t))) continue;
    results.push(matches.length && w._form !== query ? {...w, matchedInflections: matches} : w);
  }
  if (state.sort === 'updated') results.sort((a,b) => (b.updated ?? '').localeCompare(a.updated ?? '') || a.form.localeCompare(b.form,'ja'));
  else if (state.sort === 'form') results.sort((a,b) => a.form.localeCompare(b.form,'ja') || a.id.localeCompare(b.id));
  if (query) {
    // Stable sort preserves the selected order within each group.
    const rank = w => w._form === query ? 0 :
      w._meanings.includes(query) || w.matchedInflections?.some(i => i.key === query) ? 1 : 2;
    results.sort((a,b) => rank(a) - rank(b));
  }
  return results;
}
// In OR mode show each tag's own count within the query and POS, not the union.
export function tagCounts(words, state, results) {
  const pool = state.mode === 'any' && state.tags.length
    ? searchWords(words, {...state, tags:[]}) : results;
  const counts = new Map();
  for (const word of pool) {
    for (const tag of word.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return counts;
}
export function readState(search) {
  const p = new URLSearchParams(search);
  return {q:p.get('q') ?? '', tags:[...new Set(p.getAll('tag'))], pos:[...new Set(p.getAll('pos').filter(Boolean))], mode:p.get('mode') === 'any' ? 'any':'all', sort:['form','updated'].includes(p.get('sort')) ? p.get('sort'):'source', page: Math.max(1, Math.min(100000, Number.parseInt(p.get('page'),10) || 1)), word:p.get('word') ?? ''};
}
export function stateQuery(s) {
  const p = new URLSearchParams();
  if(s.q) p.set('q',s.q);
  s.tags.forEach(t=>p.append('tag',t));
  s.pos.forEach(pos=>p.append('pos',pos));
  if(s.mode==='any') p.set('mode','any');
  if(s.sort==='updated'||s.sort==='form') p.set('sort',s.sort);
  if(s.page>1) p.set('page',String(s.page));
  if(s.word) p.set('word',s.word);
  return p.toString();
}
