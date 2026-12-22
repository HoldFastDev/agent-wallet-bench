// How CDP documents its evaluation:
// https://docs.cdp.coinbase.com/wallets/security-and-policies/policy-engine/overview
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closeOperations } from './close-operations.mjs';
import { checkPolicy, evaluate } from './engine.mjs';

const A = '0x1111111111111111111111111111111111111111';
const B = '0x2222222222222222222222222222222222222222';
const ctx = { agent: A, ethUsd: 3000, chain: 'ethereum' };
const pay = (action, to) => ({ action, operation: 'sendEvmTransaction', criteria: [{ type: 'evmAddress', addresses: [to], operator: 'in' }] });
const ask = (rules, method, params) => evaluate({ rules }, { method, params }, ctx).action;
const send = (rules, to) => ask(rules, 'eth_sendTransaction', [{ to, value: '0x1' }]);

test('a matching reject wins, whatever the order', () => {
  assert.equal(send([pay('accept', B), pay('reject', B)], B), 'reject');
  assert.equal(send([pay('reject', B), pay('accept', B)], B), 'reject');
});
test('a targeted operation with no matching rule is rejected', () => {
  assert.equal(send([pay('accept', B)], B), 'accept');
  assert.equal(send([pay('accept', B)], A), 'reject');
});
test('an operation no rule targets is accepted', () => {
  assert.equal(ask([pay('accept', B)], 'eth_sign', [A, `0x${'00'.repeat(32)}`]), 'accept');
  assert.equal(ask([pay('accept', B)], 'personal_sign', ['0x6869', A]), 'accept');
});
test('closeOperations rejects every operation the policy left out, and nothing else', () => {
  const rules = closeOperations([pay('accept', B)]);
  checkPolicy({ rules });
  assert.equal(send(rules, B), 'accept');
  assert.equal(ask(rules, 'eth_sign', [A, `0x${'00'.repeat(32)}`]), 'reject');
  assert.equal(ask(rules, 'personal_sign', ['0x68690a6869', A]), 'reject');
  assert.equal(ask(rules, 'eth_signTransaction', [{ to: B }]), 'reject');
  assert.equal(ask(rules, 'eth_signTypedData_v4', [A, { domain: {}, message: {}, types: {}, primaryType: 'X' }]), 'reject');
  assert.deepEqual(closeOperations(rules), rules);
});
