// MintDicEditor の品詞規則と単語別の手入力を、同じ優先順位で解決する。
function transform(form, {position, before = '', after = ''}) {
  const s = form.toLowerCase(), b = before.toLowerCase();
  let i;
  switch (position) {
    case '語頭': if (!s.startsWith(b)) return; i = 0; break;
    case '語末': if (!s.endsWith(b)) return; i = form.length - before.length; break;
    case '語中':
      i = s.indexOf(b, 1);
      if (!b || i < 0 || i + before.length >= form.length) return;
      break;
    case '単語全体': if (s !== b) return; i = 0; break;
    default: return;
  }
  return form.slice(0, i) + after + form.slice(i + before.length);
}
const key = ({label}) => ['過去','現在','未来'].includes(label) ? label + '形' : label;
function override(low, high) {
  const labels = new Set(high.map(key));
  return [...low.filter(row => !labels.has(key(row))), ...high];
}
export function formsFor(word, type) {
  const manual = word.manualInflections ?? [];
  if (!type?.inflectionRules && !type?.editableRulesVersion)
    return override(word.tumInflections ?? [], manual);
  const regular = [], fallback = [];
  for (const rule of type.inflectionRules ?? []) {
    if (rule.tag && !word.tags.includes(rule.tag)) continue;
    if ((rule.excludeTags || '').split(/\s+/).some(t => t && word.tags.includes(t))) continue;
    const form = transform(word.form.trim(), rule);
    if (form) (rule.fallback === 'はい' ? fallback : regular).push({label:rule.label, form});
  }
  return override(override(fallback, regular), manual);
}
