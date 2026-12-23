import {setupNight} from './night.js?v=4';
import {loadLanguageFont} from './language-font.js';
void loadLanguageFont();
import {classColors} from './appearance.js';
import {prepareWords,searchWords,readState,stateQuery,normalize,tagCounts,grammarByPos,grammarTags,positionCounts} from './core.js?v=pos1';
const $=id=>document.getElementById(id);
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
const button=(text,className,action)=>{const n=el('button',text,className);n.type='button';n.addEventListener('click',action);return n;};
function pronunciationText(word){
  const parts=(word.syllableDivision || '').split('.');
  const hasDivision=parts.every(Boolean) && parts.join('').normalize()===word.form.normalize();
  return [hasDivision ? parts.join('・') : '', word.ipa ? `/${word.ipa}/` : ''].filter(Boolean).join('  ');
}
function wordTitle(tag,form){
  const title=el(tag,undefined,'word-title');
  const ruby=el('ruby',undefined,'language-text');
  ruby.append(el('span',form,'language-script'),el('rt',form,'romanization'));
  title.append(ruby);
  return title;
}
const BATCH_SIZE=24;
let results=[], shown=0;
const more=$('load-more');
const observer=window.IntersectionObserver ? new IntersectionObserver(entries=>{
  if(entries.some(entry=>entry.isIntersecting)) appendBatch();
},{rootMargin:'0px 0px 300px 0px'}) : null;
more.onclick=()=>appendBatch(true);
const posColors=new Map();
function applyPosColor(node,name){
  const colors=classColors(posColors.get(name));
  node.style.setProperty('--pos-background',colors.background);
  node.style.setProperty('--pos-foreground',colors.foreground);
}
function posBadge(name){const node=el('span',name||'未分類','pos-badge');applyPosColor(node,name);return node;}
function togglePos(pos){
  if(!state.pos.includes(pos))return change({pos:[...state.pos,pos]});
  change({pos:state.pos.filter(p=>p!==pos),
    grammar:state.grammar.filter(tag=>!grammarByPos.get(pos)?.includes(tag))});
}
function toggleGrammar(pos,tag){
  change({pos:state.pos.includes(pos)?state.pos:[...state.pos,pos],
    grammar:state.grammar.includes(tag)?state.grammar.filter(t=>t!==tag):[...state.grammar,tag]});
}
function choice(name,action){
  const label=el('label',undefined,'filter-choice');
  const input=el('input');
  input.type='checkbox';
  input.value=name;
  input.onchange=action;
  label.append(input,el('span',name),el('span','0','choice-count'));
  return label;
}
function setupPositions(positions,tags){
  for(const pos of positions){
    $('pos').append(choice(pos,()=>togglePos(pos)));
    const options=(grammarByPos.get(pos)??[]).filter(t=>tags.has(t));
    if(!options.length)continue;
    const group=el('fieldset');
    group.dataset.pos=pos;
    group.append(el('legend',pos));
    for(const tag of options)group.append(choice(tag,()=>toggleGrammar(pos,tag)));
    $('grammar-groups').append(group);
  }
}
function updatePositions(){
  const counts=positionCounts(words,state);
  const selected=new Set([...state.pos,...state.grammar]);
  for(const label of document.querySelectorAll('.filter-choice')){
    const input=label.firstElementChild;
    const hits=counts.get(input.value)??0;
    input.checked=selected.has(input.value);
    input.disabled=!hits&&!input.checked;
    label.lastElementChild.textContent=hits.toLocaleString();
  }
  for(const group of $('grammar-groups').children)group.hidden=!state.pos.includes(group.dataset.pos);
  const visible=$('grammar-groups').querySelectorAll('fieldset:not([hidden])');
  $('grammar').hidden=!visible.length;
  for(const group of visible)group.querySelector('legend').classList.toggle('sr-only',visible.length===1);
  $('clear-pos').disabled=!state.pos.length;
}
let words=[], state=readState(location.search), currentWord=null, ready=false;
const homeTitle = document.title;
function setCanonical(path) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.append(link);
  }
  link.href = new URL(path, document.baseURI).href;
}
function syncURL(){const query=stateQuery(state);history.replaceState(null,'',location.pathname+(query?'?'+query:'')+location.hash);}
function change(values){Object.assign(state,values,{page:1});render();syncURL();}
function toggleTag(tag){change({tags:state.tags.includes(tag)?state.tags.filter(t=>t!==tag):[...state.tags,tag]});}
function tagChip(tag,pos){
  const grammar=grammarTags.has(tag);
  const chip=button(grammar?tag:'# '+tag,grammar?'tag-chip grammar-chip':'tag-chip',()=>{
    if($('word-dialog').open)closeWord();
    if($('night').open)$('night').close();
    if(grammar)toggleGrammar(pos,tag);
    else toggleTag(tag);
  });
  if(grammar)chip.title='文法分類で絞り込む';
  return chip;
}
function appendBatch(manual=false){
  observer?.unobserve(more);
  if(shown>=results.length){more.hidden=true;return;}
  const start=shown, end=Math.min(start+BATCH_SIZE,results.length);
  const fragment=document.createDocumentFragment();
  for(let i=start;i<end;i++){
    const w=results[i];
    const card=el('article',undefined,'word-card');const top=el('div',undefined,'card-top');top.append(posBadge(w.pos),el('span',String(i+1).padStart(3,'0'),'word-number'));
    const open=button('','word-open',()=>openWord(w.id));open.append(wordTitle('h3',w.form));open.setAttribute('aria-label',`${w.form} の詳細を開く`);
    open.setAttribute('aria-haspopup','dialog');
    const tags=el('div',undefined,'card-tags');w.tags.forEach(t=>tags.append(tagChip(t,w.pos)));
    const info=el('div',undefined,'word-info');
    info.append(open,el('p',pronunciationText(w),'pronunciation'));
    if(w.matchedInflections){
      info.append(el('p',w.matchedInflections.map(i=>i.label+' '+i.form).join(' / '),'matched-form'));
    }
    const meaning=el('p',w.meanings.slice(0,2).join(' / '),'meaning');
    if(w.meanings.length>2){
      meaning.append(el('span',' …','more-hint'),el('span',' / '+w.meanings.slice(2).join(' / '),'more-meanings'));
    }
    card.append(top,info,meaning,tags);
    fragment.append(card);
  }
  $('cards').append(fragment);
  shown=end;
  more.hidden=shown>=results.length;
  if(manual) $('cards').children[start].querySelector('.word-open').focus();
  if(!more.hidden) observer?.observe(more);
}
// Touch browsers can shift a click across the separator between two rows.
const cards=$('cards');
let touchedCard=null;
cards.addEventListener('pointerdown',event=>{
  touchedCard=event.pointerType==='touch'
    ? document.elementFromPoint(event.clientX,event.clientY)?.closest('.word-card') : null;
});
cards.addEventListener('pointercancel',()=>{touchedCard=null;});
cards.addEventListener('click',event=>{
  const card=touchedCard ?? event.target.closest('.word-card');
  touchedCard=null;
  if(!card || !cards.contains(card) || event.target.closest('button, a') || event.defaultPrevented)return;
  const selection=window.getSelection();
  if(selection && !selection.isCollapsed && selection.containsNode(card,true))return;
  const open=card.querySelector('.word-open');
  open.focus({preventScroll:true});
  open.click();
});
function render(){
  results=searchWords(words,state);
  shown=0;state.page=1;
  $('result-count').textContent=results.length===words.length ? `全${words.length.toLocaleString()}語` : `${results.length.toLocaleString()}語 / 全${words.length.toLocaleString()}語`;
  $('cards').replaceChildren();
  appendBatch();
  const fullPositions=state.pos.filter(pos=>!grammarByPos.get(pos)?.some(t=>state.grammar.includes(t)));
  const count=fullPositions.length+state.grammar.length+state.tags.length;
  $('filter-count').textContent=count ? '（'+count+'）' : '';
  $('active-filters').replaceChildren(
    ...fullPositions.map(p=>button(p+' ×','active-filter pos-summary',()=>togglePos(p))),
    ...state.grammar.map(t=>button(t+' ×','active-filter pos-summary',()=>change({grammar:state.grammar.filter(g=>g!==t)}))),
    ...state.tags.map(t=>button('# '+t+' ×','active-filter',()=>toggleTag(t))));
  updatePositions();
  $('clear-filters').disabled=!count;
  $('tag-settings-toggle').textContent=state.tags.length>1 || state.mode==='any'
    ? (state.mode==='all'?'すべて一致':'どれか一致') : 'タグ設定';
  $('tag-settings-toggle').setAttribute('aria-label','タグ設定を開閉、現在は'+(state.mode==='all'?'すべて一致':'どれか一致'));
  $('show-results').textContent=results.length ? results.length.toLocaleString()+'語を見る' : '該当なし・閉じる';
  const counts=tagCounts(words,state,results);
  for(const b of $('tag-list').children){
    const tag=b.dataset.tag;
    const selected=state.tags.includes(tag);
    const hits=counts.get(tag)??0;
    b.setAttribute('aria-pressed',String(selected));
    b.disabled=!selected && !hits;
    b.lastElementChild.textContent=hits.toLocaleString();
  }

  $('message').hidden=results.length>0;
  if(!results.length){
    $('message').textContent=words.length?'一致する単語はありません。':'まだ単語が登録されていません。';
    if(count)$('message').append(button('絞り込みを解除','outline',clearFilters));
  }
}
function controls(){
  $('query').value=state.q;$('sort').value=state.sort;
  document.querySelectorAll('[name=mode]').forEach(n=>n.checked=n.value===state.mode);
}
function section(title,node){const s=el('section',undefined,'detail-section');s.append(el('h3',title),node);return s;}
function openWord(id,writeURL=true){
  const w=words.find(w=>w.id===id);
  if(!w){state.word='';if($('word-dialog').open)$('word-dialog').close();if(writeURL)syncURL();$('message').textContent='指定された単語は見つかりませんでした。';$('message').hidden=false;return;}
  setCanonical('words/' + encodeURIComponent(w.id) + '.html');
  document.title=w.form+'（'+w.meanings.join('／')+'）｜'+$('site-name').textContent;
  currentWord=w;state.word=w.id;const body=$('word-body');body.replaceChildren();
  const title=wordTitle('h2',w.form);title.id='word-title';body.append(posBadge(w.pos),title);
  const pronunciation=pronunciationText(w);
  if(pronunciation)body.append(el('p',pronunciation,'pronunciation'));
  const meanings=el('ol');w.meanings.forEach(m=>meanings.append(el('li',m)));body.append(section('意味',meanings));
  for(const [name,grammar] of [['文法分類',true],['意味タグ',false]]){
    const tags=el('div',undefined,'card-tags');
    for(const t of w.tags)if(grammarTags.has(t)===grammar)tags.append(tagChip(t,w.pos));
    if(tags.childElementCount)body.append(section(name,tags));
  }
  const sense = w.sense ?? w.usage;
  for (const [label, text] of [['語義', sense], ['語法', w.usageNote]]) {
    if (typeof text === 'string' && text.trim()) body.append(section(label, el('p', text, 'paragraph')));
  }
  if(w.tumInflections?.length){
    const list=el('dl',undefined,'inflections');
    for(const {label,form} of w.tumInflections) list.append(el('dt',label),wordTitle('dd',form));
    body.append(section('活用形',list));
  }
  if(w.examples?.length){const examples=el('div');w.examples.forEach(e=>{const x=el('div',undefined,'example');x.append(el('p',e.text),el('p',e.translation));examples.append(x);});body.append(section('例文',examples));}
  for(const [key,label] of [['etymology','語源'],['notes','メモ']])if(w[key])body.append(section(label,el('p',w[key],'paragraph')));
  if(w.related?.length){const links=el('div',undefined,'card-tags');w.related.forEach(id=>{const other=words.find(x=>x.id===id);if(other)links.append(button(other.form+' ↗','outline',()=>openWord(id)));});body.append(section('関連語',links));}
  if(w.updated)body.append(section('最終更新',el('p',w.updated,'small')));
  $('copy-status').textContent='';$('fallback-link').hidden=true;
  if(!$('word-dialog').open)$('word-dialog').showModal();else $('word-dialog').scrollTop=0;
  if(writeURL)syncURL();
}
function closeWord(){document.title=homeTitle;setCanonical('./');state.word='';currentWord=null;$('word-dialog').close();syncURL();}
$('close-word').onclick=closeWord;
$('word-dialog').addEventListener('cancel',e=>{e.preventDefault();closeWord();});
$('word-dialog').addEventListener('click',e=>{if(e.target===$('word-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeWord();}});
$('copy-link').onclick=async()=>{if(!currentWord)return;const link=new URL(location.href);link.search=stateQuery({...readState(''),word:currentWord.id});link.hash='';try{await navigator.clipboard.writeText(link.href);$('copy-status').textContent='コピーしました';}catch{$('fallback-link').hidden=false;$('fallback-link').value=link.href;$('fallback-link').select();$('copy-status').textContent='下のURLをコピーしてください';}};
$('about-button').onclick=()=>$('about-dialog').showModal();$('close-about').onclick=()=>$('about-dialog').close();
$('query').addEventListener('input',()=>{if(ready)change({q:$('query').value});});
$('sort').onchange=()=>change({sort:$('sort').value});
const filterToggle=$('filter-toggle');
function setFiltersExpanded(expanded){
  filterToggle.setAttribute('aria-expanded',String(expanded));
  $('filter-panel').classList.toggle('expanded',expanded);
}
filterToggle.onclick=()=>setFiltersExpanded(filterToggle.getAttribute('aria-expanded')!=='true');
$('show-results').onclick=()=>{
  setFiltersExpanded(false);
  $('results-title').focus({preventScroll:true});
  filterToggle.scrollIntoView({block:'start'});
};
const views=document.querySelectorAll('[data-view]');
function setView(view){
  $('cards').classList.toggle('list-view',view==='list');
  for(const b of views)b.setAttribute('aria-pressed',String(b.dataset.view===view));
}
try{if(localStorage.getItem('mintdic-view')==='grid')setView('grid');}catch{}
for(const b of views)b.onclick=()=>{
  setView(b.dataset.view);
  try{localStorage.setItem('mintdic-view',b.dataset.view);}catch{}
};
for(const n of document.querySelectorAll('[name=mode]'))n.onchange=()=>change({mode:n.value});
function clearFilters(){
  $('tag-query').value='';
  filterTags();
  change({pos:[],grammar:[],tags:[]});
}
$('clear-pos').onclick=()=>change({pos:[],grammar:[]});
$('clear-filters').onclick=clearFilters;
$('reset').onclick=()=>{
  state=readState('');
  controls();
  $('tag-order').value='name';
  sortTags();
  clearFilters();
};
function sortTags(){
  const byCount=$('tag-order').value==='count';
  const list=$('tag-list');
  const sorted=[...list.children].sort((a,b)=>
    (byCount && Number(b.dataset.total)-Number(a.dataset.total)) ||
    a.dataset.tag.localeCompare(b.dataset.tag,'ja'));
  list.replaceChildren(...sorted);
  list.scrollTop=0;
}
$('tag-order').onchange=sortTags;
$('tag-settings-toggle').onclick=()=>{
  const settings=$('tag-settings');
  settings.hidden=!settings.hidden;
  $('tag-settings-toggle').setAttribute('aria-expanded',String(!settings.hidden));
};
function filterTags(){
  const q=normalize($('tag-query').value).trim().replace(/^#\s*/,'');
  let visible=0;
  for(const b of $('tag-list').children){
    b.hidden=!normalize(b.dataset.tag).includes(q);
    if(!b.hidden)visible++;
  }
  $('tag-list').scrollTop=0;
  $('tag-empty').hidden=visible>0;
}
$('tag-query').oninput=filterTags;

window.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();$('query').focus();}});
window.addEventListener('popstate',()=>{if(!ready)return;state=readState(location.search);controls();render();if(state.word)openWord(state.word,false);else {document.title=homeTitle;setCanonical('./');if($('word-dialog').open)$('word-dialog').close();}});
async function loadJSON(path){const r=await fetch(new URL(path,document.baseURI),{cache:'no-cache'});if(!r.ok)throw new Error('HTTP '+r.status);return r.json();}
try{
  const [config,data,classes]=await Promise.all([loadJSON('./data/config.json'),loadJSON('./data/words.json'),loadJSON('./data/classes.json')]);
  classes.forEach(c=>posColors.set(c.name,c.color));
  words=prepareWords(data);$('site-name').textContent=config.title;document.title=homeTitle;setCanonical('./');
  $('about-text').textContent=typeof config.about==='string' && config.about.trim()?config.about:'説明はまだ登録されていません。';document.querySelector('meta[name="description"]').content=config.description??'';
  $('total').textContent=words.length.toLocaleString();
  const tags=new Map();words.forEach(w=>w.tags.forEach(t=>tags.set(t,(tags.get(t)||0)+1)));
  $('tag-total').textContent=tags.size;
  for(const [tag,count] of tags){
    if(grammarTags.has(tag))continue;
    const b=button('','tag-filter',()=>toggleTag(tag));
    b.dataset.tag=tag;
    b.dataset.total=count;
    b.append(el('span','# '+tag,'tag-name'),el('span',count,'tag-number'));
    $('tag-list').append(b);
  }
  sortTags();
  const positions=new Set([...classes.map(c=>c.name),...state.pos]);
  setupPositions(positions,tags);
  if(config.repositoryUrl){const url=new URL(config.repositoryUrl);if(url.protocol==='https:'&&url.hostname==='github.com'){$('repo-link').href=url.href;$('repo-link').hidden=false;$('site-footer').hidden=false;}}
  if(words.length) setupNight(words, openWord);
  ready=true;controls();render();if(state.word)openWord(state.word,false);syncURL();
}catch(error){$('about-text').textContent='説明を読み込めませんでした。ページを再読み込みしてください。';console.error(error);$('result-count').textContent='読み込みエラー';$('message').hidden=false;$('message').textContent='辞書を読み込めませんでした。\nページを再読み込みしてください。ファイルを直接開いている場合は、READMEのプレビュー手順をご確認ください。';}
