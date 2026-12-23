export const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ja');
// Display classification only. Vocabulary and inflection rules keep their original tags.
export const grammarByPos = new Map([
  ['名詞', ['人称','数詞']],
  ['動詞', ['第一動詞','第二動詞']],
  ['修飾詞', ['第一修飾詞','第二修飾詞']],
  ['接続詞', ['並列','選択']],
  ['機能詞', ['名詞機能語','動詞機能語','助動機能詞','格','相','節','モダリティ']],
  ['疑問詞', ['代名疑問詞','修飾疑問詞','疑問']]
]);
export const grammarTags = new Set([...grammarByPos.values()].flat());

export function positionCounts(words,state) {
  const pool=searchWords(words,{...state,pos:[],grammar:[]});
  const counts=new Map();
  for(const w of pool){
    counts.set(w.pos,(counts.get(w.pos)??0)+1);
    for(const tag of w.tags){
      if(grammarTags.has(tag))counts.set(tag,(counts.get(tag)??0)+1);
    }
  }
  return counts;
}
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
  const subgroups = new Map();
  for(const pos of state.pos){
    const chosen=(grammarByPos.get(pos)??[]).filter(tag=>state.grammar?.includes(tag));
    if(chosen.length)subgroups.set(pos,chosen);
  }
  for (const w of words) {
    if (state.pos.length && !state.pos.includes(w.pos)) continue;
    const group=subgroups.get(w.pos);
    if(group && !group.some(tag=>w.tags.includes(tag)))continue;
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
  const pos=[...new Set(p.getAll('pos').filter(Boolean))];
  const grammar=[...new Set(p.getAll('grammar'))].filter(tag=>pos.some(part=>grammarByPos.get(part)?.includes(tag)));
  return {q:p.get('q') ?? '', tags:[...new Set(p.getAll('tag'))], pos, grammar, mode:p.get('mode') === 'any' ? 'any':'all', sort:['form','updated'].includes(p.get('sort')) ? p.get('sort'):'source', page: Math.max(1, Math.min(100000, Number.parseInt(p.get('page'),10) || 1)), word:p.get('word') ?? ''};
}
export function stateQuery(s) {
  const p = new URLSearchParams();
  if(s.q) p.set('q',s.q);
  s.tags.forEach(t=>p.append('tag',t));
  s.pos.forEach(pos=>p.append('pos',pos));
  s.grammar?.forEach(tag=>p.append('grammar',tag));
  if(s.mode==='any') p.set('mode','any');
  if(s.sort==='updated'||s.sort==='form') p.set('sort',s.sort);
  if(s.page>1) p.set('page',String(s.page));
  if(s.word) p.set('word',s.word);
  return p.toString();
}
