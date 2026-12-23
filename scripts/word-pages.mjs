import {mkdir, writeFile} from 'node:fs/promises';
import {grammarTags} from '../site/assets/core.js';

export const wordPath = id => 'words/' + encodeURIComponent(id) + '.html';

export async function writeWordPages(words, output, base, esc) {
  await mkdir(new URL('words/', output), {recursive: true});
  const byId = new Map(words.map(word => [word.id, word]));
  const section = (title, html) => html ? '<section><h2>' + title + '</h2>' + html + '</section>' : '';
  const paragraph = text => text ? '<p>' + esc(text) + '</p>' : '';

  for (const word of words) {
    const url = wordPath(word.id);
    const meanings = word.meanings.join('／');
    const title = word.form + '（' + meanings + '）｜人工言語Tum辞書';
    const body = [
      section('意味', '<ol>' + word.meanings.map(m => '<li>' + esc(m) + '</li>').join('') + '</ol>'),
      section('文法分類', paragraph(word.tags.filter(tag=>grammarTags.has(tag)).join('・'))),
      section('意味タグ', paragraph(word.tags.filter(tag=>!grammarTags.has(tag)).join('・'))),
      section('語義', paragraph(word.sense ?? word.usage)),
      section('語法', paragraph(word.usageNote)),
      section('活用形', word.tumInflections.map(f => paragraph(f.label + '　' + f.form)).join('')),
      section('例文', word.examples.map(e => '<blockquote>' + paragraph(e.text) + paragraph(e.translation) + '</blockquote>').join('')),
      section('語源', paragraph(word.etymology)),
      section('メモ', paragraph(word.notes)),
      section('関連語', (word.related ?? []).map(id => '<a href="../' + wordPath(id) + '">' + esc(byId.get(id).form) + '</a>').join(' ・ '))
    ].join('');
    const html = `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc('人工言語Tumの' + word.pos + '「' + word.form + '」の意味は「' + meanings + '」。')}">
<link rel="canonical" href="${base + url}"><link rel="icon" href="../assets/icon.svg">
<script src="../assets/theme.js?v=shift1"></script><link rel="stylesheet" href="../assets/night.css?v=5">
<style>@font-face{font-family:Tum;src:url(../assets/fonts/Tum.otf)}body{font:1rem/1.7 system-ui,sans-serif;color:#243119;max-width:48rem;margin:auto;padding:1.25rem;overflow-wrap:anywhere}a{color:#365d3a}h1{margin-bottom:0}h2{font-size:1.2rem;border-bottom:1px solid #c9dcc5}p{white-space:pre-line}.tum{font:2.4rem Tum;margin:1rem 0}</style>
</head><body class="reference"><nav><a href="../">Tum辞書</a> ／ <a href="../contents.html">単語索引</a></nav>
<main><h1>${esc(word.form)}</h1><div class="tum" aria-hidden="true">${esc(word.form)}</div>
<p>${esc(word.pos)}${word.ipa ? '　/' + esc(word.ipa) + '/' : ''}</p>${body}</main>
<footer><a href="../?word=${encodeURIComponent(word.id)}">辞書の検索画面で開く</a></footer></body></html>`;
    await writeFile(new URL(url, output), html);
  }
}
