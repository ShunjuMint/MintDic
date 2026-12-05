// The editor counts letters in the spelling, including both letters in sh and aa.
export function describeSyllables(word) {
  const {form, syllableDivision, syllableStructure} = word;
  if (typeof syllableDivision === 'string' && typeof syllableStructure === 'string') {
    const parts = syllableDivision.split('.');
    const shapes = syllableStructure.split('.');
    if (parts.join('') === form && parts.length === shapes.length &&
        shapes.every(shape => /^C*V+C*$/.test(shape))) {
      return {division: syllableDivision, structure: syllableStructure, estimated: false};
    }
  }

  // Older entries only record the spelling. Keep each vowel run together,
  // and attach one consonant (or sh) to the following nucleus.
  if (!/^[aeioucdfhjmnprstv]+$/i.test(form)) return null;
  const nuclei = [...form.matchAll(/[aeiou]+/gi)];
  if (!nuclei.length) return null;
  const parts = [];
  let start = 0;
  for (const nucleus of nuclei.slice(1)) {
    const end = nucleus.index;
    const onsetLength = form.slice(0, end).toLowerCase().endsWith('sh') ? 2 : 1;
    const boundary = end - onsetLength;
    parts.push(form.slice(start, boundary));
    start = boundary;
  }
  parts.push(form.slice(start));
  const shapes = parts.map(part => [...part].map(letter => /[aeiou]/i.test(letter) ? 'V' : 'C').join(''));
  return {division: parts.join('.'), structure: shapes.join('.'), estimated: true};
}
