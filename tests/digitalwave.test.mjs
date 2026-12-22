import test from 'node:test';
import assert from 'node:assert/strict';
import { boardTemplate, level, allows } from '../functions/core/model.mjs';

test('a team viewer can open boards without being granted editor powers',()=>{
  const board={...boardTemplate(),members:{edit:'editor'},teamVisible:true};
  assert.equal(board.prefix,'DW');
  const alice={id:'reader',role:'member',active:true};
  assert.equal(level(board,alice),'viewer');
  assert.equal(allows(level(board,alice),board.policy.create),false);
  assert.equal(level(board,{...alice,active:false}),null);
  assert.equal(level(board,{...alice,id:'edit'}),'editor');
  assert.equal(level(board,{...alice,role:'owner'}),'admin');
  assert.equal(level({...board,teamVisible:false},alice),null);
});
