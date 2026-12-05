import test from 'node:test';
import assert from 'node:assert/strict';
import {describeSyllables} from '../site/assets/syllables.js';

test('保存した境界を優先し、綴り変更後は推定に戻る', () => {
  const word = {form:'asta', syllableDivision:'a.sta', syllableStructure:'V.CCV'};
  assert.deepEqual(describeSyllables(word), {division:'a.sta', structure:'V.CCV', estimated:false});
  assert.equal(describeSyllables({...word,form:'asti'}).division,'as.ti');
});

test('既存語の長母音と sh を分断しない', () => {
  assert.deepEqual(describeSyllables({form:'aashu'}), {division:'aa.shu',structure:'VV.CCV',estimated:true});
  assert.equal(describeSyllables({form:'---'}),null);
});
