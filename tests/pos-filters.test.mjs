import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareWords,positionCounts,readState,searchWords,stateQuery,tagCounts} from '../site/assets/core.js';

const words=prepareWords([
  {form:'a',pos:'名詞',tags:['数詞','数量'],meanings:['1']},
  {form:'b',pos:'名詞',tags:['言語'],meanings:['声']},
  {form:'c',pos:'動詞',tags:['第一動詞','言語'],meanings:['話す']},
  {form:'d',pos:'動詞',tags:['第二動詞','移動'],meanings:['歩く']}
]);
const state=readState('?pos=名詞&pos=動詞&grammar=第一動詞');
const forms=s=>searchWords(words,s).map(w=>w.form);

test('文法分類は親品詞だけを絞り込み、同じ階層はどれか一致',()=>{
  assert.deepEqual(forms(state),['a','b','c']);
  assert.deepEqual(forms({...state,grammar:['数詞','第一動詞']}),['a','c']);
  assert.deepEqual(forms({...state,grammar:['第一動詞','第二動詞']}),['a','b','c','d']);
  assert.deepEqual(forms({...state,tags:['言語']}),['b','c']);
  assert.deepEqual(forms({...state,tags:['移動','言語'],mode:'any'}),['b','c']);
});
test('品詞と細分類の件数は他の品詞を追加できるように計算する',()=>{
  const s={...state,pos:['動詞'],q:'言語'};
  const counts=positionCounts(words,s);
  assert.equal(counts.get('名詞'),1);
  assert.equal(counts.get('動詞'),1);
  assert.equal(counts.get('第一動詞'),1);
  assert(!counts.has('第二動詞'));
  assert.equal(positionCounts(words,{...s,q:'',tags:['移動']}).get('第二動詞'),1);
  assert(!tagCounts(words,s,searchWords(words,s)).has('移動'));
});
test('文法分類を共有URLで復元し、従来のタグ指定にも対応する',()=>{
  assert.deepEqual(readState(stateQuery(state)),state);
  assert.deepEqual(forms(readState('?tag=第一動詞')),['c']);
  assert.deepEqual(readState('?pos=名詞&grammar=第一動詞').grammar,[]);
});
