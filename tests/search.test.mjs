import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareWords,searchWords,readState,stateQuery,tagCounts} from '../site/assets/core.js';
import {validate,loadAndValidate} from '../scripts/validate.mjs';
const {config}=await loadAndValidate();
const words=[
 {id:'a',form:'TEST',ipa:'teːst',pos:'名詞',meanings:['検索用の意味'],tags:['タグ1','タグ2']},
 {id:'b',form:'VALUE',pos:'動詞',meanings:['別の意味'],tags:['タグ1']}
];
const prepared=prepareWords(words);const state=values=>({...readState(''),...values});
test('タグ件数はANDでは選択を含み、ORでは検索語と品詞だけを反映する',()=>{
  const counts=filters=>{
    const s=state({tags:['タグ2'],...filters});
    return tagCounts(prepared,s,searchWords(prepared,s));
  };
  assert.equal(counts({}).get('タグ1'),1);
  assert.equal(counts({mode:'any'}).get('タグ1'),2);
  assert.equal(counts({mode:'any',pos:['動詞']}).has('タグ2'),false);
  assert.equal(counts({mode:'any',q:'value'}).get('タグ1'),1);
  assert.equal(counts({pos:['動詞']}).size,0);
});
test('日本語・発音・複数語・全角英字の検索',()=>{assert.equal(searchWords(prepared,state({q:'検索用 意味'}))[0].id,'a');assert.equal(searchWords(prepared,state({q:'ＴＥＳＴ'}))[0].id,'a');assert.equal(searchWords(prepared,state({q:'teːst'}))[0].id,'a');});
test('タグAND/ORと品詞の組み合わせ',()=>{assert.equal(searchWords(prepared,state({tags:['タグ1','タグ2']})).length,1);assert.equal(searchWords(prepared,state({tags:['タグ1','タグ2'],mode:'any'})).length,2);assert.equal(searchWords(prepared,state({tags:['タグ1'],pos:['動詞']}))[0].id,'b');});
test('未知タグと空検索',()=>{assert.equal(searchWords(prepared,state({tags:['ないタグ']})).length,0);assert.equal(searchWords(prepared,state({q:'  '})).length,words.length);});
test('日本語・記号を含む共有URLの往復',()=>{const s=state({q:'意味 & /',tags:['タグ1','タグ2'],mode:'any',pos:['名詞'],sort:'updated',page:2,word:'a'});assert.deepEqual(readState(stateQuery(s)),s);assert.equal(readState('?page=-2').page,1);});
test('異なるアクセントの綴りを勝手に同一視しない',()=>{assert.equal(searchWords(prepareWords([{id:'a',form:'ā',pos:'名詞',meanings:['長母音'],tags:[]}]),state({q:'a'})).length,0);});
test('重複ID・壊れた関連語・日付を公開前に拒否する',()=>{assert.throws(()=>validate([...words,words[0]],config),/重複/);assert.throws(()=>validate([{...words[0],related:['missing']}],config),/見つかりません/);assert.throws(()=>validate([{...words[0],related:[],updated:'2026-02-30'}],config),/実在/);});
test('HTMLとして解釈させない描画方法を維持',async()=>{const js=await readFile(new URL('../site/assets/app.js',import.meta.url),'utf8');assert(!/innerHTML|insertAdjacentHTML|document\.write|\beval\(/.test(js));});

test('従来の品詞リンクと複数品詞のOR検索をタグ条件と併用できる',()=>{
  assert.deepEqual(readState('?pos=動詞').pos,['動詞']);
  const filters=readState('?pos=名詞&pos=動詞&pos=名詞&pos=&tag=タグ1&tag=タグ2');
  assert.deepEqual(filters.pos,['名詞','動詞']);
  assert.deepEqual(readState(stateQuery(filters)),filters);
  const pool=prepareWords([...words,{...words[0],id:'c',pos:'人称名詞'}]);
  assert.deepEqual(searchWords(pool,filters).map(w=>w.id),['a']);
  assert.deepEqual(searchWords(pool,{...filters,mode:'any'}).map(w=>w.id),['a','b']);
  assert.deepEqual(searchWords(pool,{...filters,pos:['動詞']}),[]);
});

test('活用形の逆引きは同形の見出し語を優先し、同じ原形を重複表示しない',()=>{
  const pool=prepareWords([
    {...words[0],form:'purceeta'},
    {...words[1],form:'purcee',tumInflections:[{label:'過去形',form:'purceet'},{label:'別形',form:'purceet'}]},
    {...words[0],id:'c',form:'purceet'}
  ]);
  for(const sort of ['source','updated','form']){
    const results=searchWords(pool,state({q:'  ＰurCeeT ',sort}));
    assert.deepEqual(results.map(w=>w.id),['c','b','a']);
    assert.equal(results[1].matchedInflections[0].label,'過去形');
  }
  assert.equal(searchWords(pool,state({q:'purceet 動詞'}))[0].id,'b');
  assert.equal(searchWords(pool,state({q:'ceet',pos:['動詞']})).length,0);
  assert.equal(searchWords(pool,state({q:'purcee'}))[0].matchedInflections,undefined);
});

test('日本語の語義が完全一致した場合も部分一致より優先する',()=>{
  const pool=prepareWords([...words,{...words[1],id:'c',meanings:['意味']}]);
  assert.deepEqual(searchWords(pool,state({q:'意味'})).map(w=>w.id),['c','a','b']);
});
