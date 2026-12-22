import test from 'node:test';
import assert from 'node:assert/strict';
import { boardTemplate, level, allows } from '../functions/core/model.mjs';
import { pendingVerification } from '../src/verification.mjs';

function verifyFixture() {
  const entries = new Map();
  const storage = { getItem: key => entries.get(key), setItem: (key,value) => entries.set(key,value) };
  const sent = [];
  const request = (mode, uid = 'alice', send = async user => sent.push(user.uid)) =>
    pendingVerification({uid}, mode, send, storage);
  return {request, sent};
}
test('only registration or explicit resend sends verification email, with a cooldown per account', async () => {
  const {request, sent} = verifyFixture();
  await request('register');
  const later = await request('signIn');
  assert.ok(later.verificationPending && later.retryAt > Date.now());
  await request('resend');
  await request('signIn', 'bob');
  await request('restore', 'bob');
  assert.deepEqual(sent, ['alice']);
  await request('resend', 'bob');
  assert.deepEqual(sent, ['alice','bob']);
});
test('mail throttling keeps the account pending without reporting a failed sign-in or a successful send', async () => {
  const {request, sent} = verifyFixture();
  const response = await request('register','alice',async () => {throw Object.assign(Error(), {code:'auth/too-many-requests'});});
  assert.ok(response.verificationPending);
  assert.match(response.message,/temporarily limited/);
  assert.doesNotMatch(response.message,/email sent|too many attempts/i);
  await request('resend');
  assert.deepEqual(sent, []);
});
test('mail delivery failure leaves a way to retry without registering again', async () => {
  const {request} = verifyFixture();
  const response = await request('register','alice',async () => {throw Error('offline');});
  assert.match(response.message, /account exists/);
  assert.ok(response.verificationPending);
});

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
