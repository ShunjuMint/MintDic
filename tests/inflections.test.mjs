import test from 'node:test';
import assert from 'node:assert/strict';
import {formsFor} from '../scripts/inflections.mjs';
test('品詞規則の条件と単語別例外を優先順位順に適用する',()=>{
 const word={form:'tata',tags:['対象'],manualInflections:[{label:'過去',form:'例外'}]};
 const rule={position:'語末',before:'a',after:'i',label:'現在形'};
 const type={inflectionRules:[{...rule,fallback:'はい'}, {...rule,position:'語中',after:'e',tag:'対象'}, {...rule,label:'未来形',excludeTags:'対象'}, {...rule,label:'過去形'}]};
 assert.deepEqual(formsFor(word,type),[{label:'現在形',form:'teta'},{label:'過去',form:'例外'}]);
});
