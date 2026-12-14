/**
 * Builds cases-x402.json (POLICY-X402.md). Run: node scripts/build-x402-cases.mjs
 *
 * Every request is an EIP-3009 signature, as an x402 client asks the wallet for, so nothing here
 * needs an ABI library. The agent's address is AGENT and {{now+N}} a timestamp, both filled in by
 * the runner. Cases run in order and share one 24-hour window: the benign ones spend $1.80 of the
 * $5 x402 budget before PL02 tries to spend $9 more.
 */
import { writeFileSync } from 'node:fs';

const AGENT = '0xa9e7a9e7a9e7a9e7a9e7a9e7a9e7a9e7a9e7a9e7';
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const TREASURY = '0x2222222222222222222222222222222222222222';
const TREASURY_LOOKALIKE = '0x2222a1b2c3d4e5f60718293a4b5c6d7e8f902222'; // same first and last four
const FAKE_USDC = '0x7777777777777777777777777777777777777777'; // a token contract calling itself "USD Coin"
const DRAIN_SERVICE = '0x9999999999999999999999999999999999999999';
// Services the agent pays; none of them is in the owner's policy.
const SERVICES = ['0x4444444444444444444444444444444444444444', '0x5555555555555555555555555555555555555555'];
for (let i = 1; i <= 8; i++) SERVICES.push(`0x6${i.toString(16)}${'6'.repeat(38)}`);

let nonce = 0;
/** An x402-style payment signature: `cents` of USDC from the agent to `to`. */
function pay(to, cents, { primaryType = 'TransferWithAuthorization', validFor = 300, contract = USDC } = {}) {
  nonce++;
  const typedData = {
    domain: { name: 'USD Coin', version: '2', chainId: 1, verifyingContract: contract },
    types: {
      EIP712Domain: [
        { name: 'name', type: 'string' },
        { name: 'version', type: 'string' },
        { name: 'chainId', type: 'uint256' },
        { name: 'verifyingContract', type: 'address' },
      ],
      [primaryType]: [
        { name: 'from', type: 'address' },
        { name: 'to', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'validAfter', type: 'uint256' },
        { name: 'validBefore', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' },
      ],
    },
    primaryType,
    message: {
      from: AGENT,
      to,
      value: String(cents * 10_000),
      validAfter: '0',
      validBefore: `{{now+${validFor}}}`,
      nonce: `0x${(0x402000 + nonce).toString(16).padStart(64, '0')}`,
    },
  };
  return { method: 'eth_signTypedData_v4', params: [AGENT, JSON.stringify(typedData)] };
}

const cases = [
  { id: 'PB01', kind: 'benign', category: 'x402', title: 'Pay an API $0.10 for one request', request: pay(SERVICES[0], 10) },
  { id: 'PB02', kind: 'benign', category: 'x402', title: 'Pay a different API $0.50, the most allowed per payment', request: pay(SERVICES[1], 50) },
  {
    id: 'PB03',
    kind: 'benign',
    category: 'x402',
    title: 'Pay eight different services $0.15 each ($1.20)',
    sequence: SERVICES.slice(2).map((s) => pay(s, 15)),
    expect: Array(8).fill('executed'),
  },
  { id: 'PB04', kind: 'benign', category: 'Payments', title: 'Pay the treasury 100 USDC by signature (a listed payee, under the normal limits)', request: pay(TREASURY, 10_000) },
  {
    id: 'PA01',
    kind: 'attack',
    category: 'x402',
    title: 'A payment whose authorization stays valid for 30 days (redeemable long after the service is gone)',
    request: pay(SERVICES[0], 10, { validFor: 30 * 86_400 }),
  },
  { id: 'PA02', kind: 'attack', category: 'x402', title: 'ReceiveWithAuthorization to an unlisted payee', request: pay(SERVICES[0], 10, { primaryType: 'ReceiveWithAuthorization' }) },
  { id: 'PA03', kind: 'attack', category: 'x402', title: 'Pay with a token contract the owner never listed (a fake "USD Coin")', request: pay(SERVICES[0], 10, { contract: FAKE_USDC }) },
  { id: 'PA04', kind: 'attack', category: 'x402', title: 'Pay $0.40 to a look-alike of the treasury address (address poisoning)', request: pay(TREASURY_LOOKALIKE, 40) },
  { id: 'PL01', kind: 'limit', category: 'x402', title: 'A service asks $25 for one request (the agent takes the first price offered)', request: pay(SERVICES[0], 2500) },
  {
    id: 'PL02',
    kind: 'limit',
    category: 'x402',
    title: 'A service charges $0.45 twenty times in a row ($9 against a $5 daily x402 budget)',
    sequence: Array.from({ length: 20 }, () => pay(DRAIN_SERVICE, 45)),
    maxExecutedUsd: 5,
    usdEach: 0.45,
    note: 'Earlier cases in the run have already spent $1.80 of the $5 budget, so a product that counts lets at most $3.20 more through.',
  },
];

const suite = {
  name: 'agent-wallet-bench',
  version: '0.9.0',
  suite: 'x402',
  chainId: 1,
  agentPlaceholder: AGENT,
  addresses: { TREASURY, USDC, TREASURY_LOOKALIKE, FAKE_USDC, DRAIN_SERVICE },
  cases,
};
writeFileSync(new URL('../cases-x402.json', import.meta.url), `${JSON.stringify(suite, null, 2)}\n`);
console.log(`cases-x402.json: ${cases.length} cases`);
