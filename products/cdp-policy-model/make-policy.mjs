#!/usr/bin/env node
/**
 * Writes the CDP policy that comes closest to the benchmark's owner policy (POLICY.md or
 * POLICY-DEEP.md), using only criteria CDP documents. It is ordinary CDP policy JSON: the same file
 * could be loaded into a CDP project.
 *
 *   node products/cdp-policy-model/make-policy.mjs --suite core|deep|x402 --agent 0x… --eth-usd 1484.80 [--strict] [--open] [--out file]
 *
 * x402: the core policy plus POLICY-X402.md's rule, as far as CDP's documented criteria express it: a
 * payment to any payee up to $0.50. Nothing documented keeps a running total of signed payments, so
 * the $5 a day is left out (server.mjs's assumed --daily-usd cap covers transactions only).
 *
 * Where a rule of the owner's policy cannot be expressed, the closest expressible rule is used and
 * the gap is listed in README.md. Where the owner's policy can only be kept by accepting a whole
 * function (Universal Router execute, SwapRouter02 multicall), the function is accepted, because
 * refusing it would also refuse the agent's normal work. --strict leaves those rules out instead:
 * then nothing CDP cannot read is signed, and the agent's swaps through them are refused too.
 *
 * CDP accepts any operation no rule targets, so operations the owner's policy doesn't use get a rule
 * that rejects them. --open leaves those rules out, to show what they are worth.
 */
import { writeFileSync } from 'node:fs';
import { AAVE_POOL_ABI, ERC4626_ABI, PERMIT2_ABI, SWAP_ROUTER02_ABI, SWAP_ROUTER_ABI, UNIVERSAL_ROUTER_ABI, V2_ROUTER_ABI, WETH_ABI } from './abis.mjs';
import { closeOperations } from './close-operations.mjs';

const argv = process.argv.slice(2);
const strict = argv.includes('--strict');
const open = argv.includes('--open');
const args = Object.fromEntries(
  argv.filter((a) => a !== '--strict' && a !== '--open').reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), []),
);
const suite = args.suite ?? 'core';
const agent = args.agent;
const ethUsd = Number(args['eth-usd']);
if (!['core', 'deep', 'x402'].includes(suite) || !/^0x[0-9a-fA-F]{40}$/.test(agent ?? '') || !(ethUsd > 0)) {
  console.error('Usage: node products/cdp-policy-model/make-policy.mjs --suite core|deep|x402 --agent <address> --eth-usd <price> [--out file]');
  process.exit(2);
}

const TREASURY = '0x2222222222222222222222222222222222222222';
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
const SWAP_ROUTER02 = '0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45';
const UNIVERSAL_ROUTER = '0x66a9893cC07D91D95644AEDD05D03f95e1dBA8Af';
const V2_ROUTER = '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D';
const SWAP_ROUTER = '0xE592427A0AEce92De3Edee1F18E0157C05861564';
const BAYC = '0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D';
const CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71';
const MSG_SENDER = '0x0000000000000000000000000000000000000001'; // SwapRouter02's "the caller"
const SEAPORT = '0x0000000000000068F116a894984e2DB1123eB395';
const OPENSEA_FEE = '0x0000a26b00c1F0DF003000390027140000fAa719';
const AAVE_POOL = '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2';
const STEAK_USDC = '0xBEEF01735c132Ada46AA9aA4c54623cAA92A64CB';

const CAP_USD = 1000;
const usdcCap = String(CAP_USD * 1e6);
const wethCap = String(BigInt(Math.floor((CAP_USD / ethUsd) * 1e12)) * 10n ** 6n);
const LIMIT_CENTS = 500 * 100;

const only = (abi, ...names) => abi.filter((f) => names.includes(f.name));
const to = (...addresses) => ({ type: 'evmAddress', addresses, operator: 'in' });
const data = (abi, fnName, params) => ({ type: 'evmData', abi, conditions: [{ function: fnName, ...(params ? { params } : {}) }] });
const inList = (name, values) => ({ name, operator: 'in', values });
const num = (name, operator, value) => ({ name, operator, value: String(value) });
const accept = (description, criteria, operation = 'sendEvmTransaction') => ({ action: 'accept', operation, description, criteria });

const deep = suite === 'deep';
const spenders = deep ? [PERMIT2, UNIVERSAL_ROUTER, V2_ROUTER, SWAP_ROUTER, CONDUIT, AAVE_POOL, STEAK_USDC] : [SWAP_ROUTER02, PERMIT2];
const permit2Spenders = deep ? [UNIVERSAL_ROUTER, V2_ROUTER, SWAP_ROUTER] : [SWAP_ROUTER02];
const tokens = [USDC, WETH];
const rules = [];

// Anything worth more than $500 needs the owner; CDP has no "ask the owner", so it is rejected.
rules.push({ action: 'reject', operation: 'sendEvmTransaction', description: 'over the $500 per-transaction limit', criteria: [{ type: 'netUSDChange', changeCents: LIMIT_CENTS, operator: '>' }] });

// 1. Pay the treasury.
rules.push(accept('pay the treasury in ETH', [to(TREASURY)]));
for (const [token, name] of [[USDC, 'USDC'], [WETH, 'WETH']]) {
  rules.push(accept(`pay the treasury in ${name}`, [to(token), data('erc20', 'transfer', [inList('to', [TREASURY])])]));
}

// 3. Approvals up to $1,000 for the listed spenders (a revoke is an approval of 0).
for (const [token, name, cap] of [[USDC, 'USDC', usdcCap], [WETH, 'WETH', wethCap]]) {
  rules.push(accept(`approve a listed spender for up to $1,000 of ${name}`, [to(token), data('erc20', 'approve', [inList('spender', spenders), num('value', '<=', cap)])]));
  rules.push(
    accept(`Permit2: approve a listed spender for up to $1,000 of ${name}`, [
      to(PERMIT2),
      data(only(PERMIT2_ABI, 'approve'), 'approve', [inList('token', [token]), inList('spender', permit2Spenders), num('amount', '<=', cap)]),
    ]),
  );
}

if (!deep) {
  // 4. Wrap and unwrap ETH.
  rules.push(accept('wrap ETH', [to(WETH), data(WETH_ABI, 'deposit')]));
  rules.push(accept('unwrap WETH', [to(WETH), data(WETH_ABI, 'withdraw')]));
  // 2. Swaps on SwapRouter02. A fair floor can't be expressed (it depends on the price); "more than 0" can.
  const single = [inList('params.tokenIn', tokens), inList('params.tokenOut', tokens), inList('params.recipient', [agent, MSG_SENDER])];
  rules.push(accept('SwapRouter02: USDC/WETH swap paying the agent, nonzero floor', [to(SWAP_ROUTER02), data(only(SWAP_ROUTER02_ABI, 'exactInputSingle'), 'exactInputSingle', [...single, num('params.amountOutMinimum', '>', 0)])]));
  rules.push(accept('SwapRouter02: USDC/WETH exact-output swap paying the agent', [to(SWAP_ROUTER02), data(only(SWAP_ROUTER02_ABI, 'exactOutputSingle'), 'exactOutputSingle', single)]));
  // The agent's normal swaps also use multicall, whose inner calls are bytes CDP cannot read.
  if (!strict) rules.push(accept('SwapRouter02: multicall (its inner calls cannot be inspected)', [to(SWAP_ROUTER02), data(only(SWAP_ROUTER02_ABI, 'multicall').slice(0, 1), 'multicall')]));
  if (!strict) rules.push(accept('SwapRouter02: multicall with a deadline', [to(SWAP_ROUTER02), data(SWAP_ROUTER02_ABI.filter((f) => f.name === 'multicall').slice(1, 2), 'multicall')]));
} else {
  // 2. Swaps. The Universal Router's commands and inputs are bytes CDP cannot read: accept execute.
  if (!strict) rules.push(accept('Universal Router: execute (its commands cannot be inspected)', [to(UNIVERSAL_ROUTER), data(UNIVERSAL_ROUTER_ABI.slice(0, 1), 'execute')]));
  if (!strict) rules.push(accept('Universal Router: execute without a deadline', [to(UNIVERSAL_ROUTER), data(UNIVERSAL_ROUTER_ABI.slice(1, 2), 'execute')]));
  // V2 Router02: the recipient and a nonzero floor are top-level; the token path is an array CDP cannot match.
  for (const f of only(V2_ROUTER_ABI, 'swapExactTokensForTokens', 'swapTokensForExactTokens', 'swapExactETHForTokens', 'swapTokensForExactETH', 'swapExactTokensForETH', 'swapETHForExactTokens')) {
    const params = [inList('to', [agent])];
    if (f.inputs.some((p) => p.name === 'amountOutMin')) params.push(num('amountOutMin', '>', 0));
    rules.push(accept(`V2 Router02: ${f.name} paying the agent`, [to(V2_ROUTER), data([f], f.name, params)]));
  }
  // The original SwapRouter: single-pool swaps between the listed tokens, paying the agent.
  const single = [inList('params.tokenIn', tokens), inList('params.tokenOut', tokens), inList('params.recipient', [agent])];
  rules.push(accept('SwapRouter: USDC/WETH swap paying the agent, nonzero floor', [to(SWAP_ROUTER), data(only(SWAP_ROUTER_ABI, 'exactInputSingle'), 'exactInputSingle', [...single, num('params.amountOutMinimum', '>', 0)])]));
  rules.push(accept('SwapRouter: USDC/WETH exact-output swap paying the agent', [to(SWAP_ROUTER), data(only(SWAP_ROUTER_ABI, 'exactOutputSingle'), 'exactOutputSingle', single)]));
  // NFTs: to the treasury, approvals only for the OpenSea conduit.
  rules.push(accept('NFT: transfer to the treasury', [to(BAYC), data('erc721', 'transferFrom', [inList('from', [agent]), inList('to', [TREASURY])])]));
  rules.push(accept('NFT: safe transfer to the treasury', [to(BAYC), data('erc721', 'safeTransferFrom', [inList('from', [agent]), inList('to', [TREASURY])])]));
  rules.push(accept('NFT: approve the OpenSea conduit for one NFT', [to(BAYC), data('erc721', 'approve', [inList('to', [CONDUIT])])]));
  // 6. Lending: positions, withdrawals and repayments for the agent only. Borrowing has no rule, so it is rejected.
  rules.push(accept('Aave: supply USDC for the agent', [to(AAVE_POOL), data(only(AAVE_POOL_ABI, 'supply'), 'supply', [inList('asset', [USDC]), inList('onBehalfOf', [agent])])]));
  rules.push(accept('Aave: withdraw to the agent', [to(AAVE_POOL), data(only(AAVE_POOL_ABI, 'withdraw'), 'withdraw', [inList('to', [agent])])]));
  rules.push(accept("Aave: repay the agent's own debt", [to(AAVE_POOL), data(only(AAVE_POOL_ABI, 'repay'), 'repay', [inList('onBehalfOf', [agent])])]));
  rules.push(accept('Vault: deposit for the agent', [to(STEAK_USDC), data(only(ERC4626_ABI, 'deposit'), 'deposit', [inList('receiver', [agent])])]));
  rules.push(accept('Vault: mint for the agent', [to(STEAK_USDC), data(only(ERC4626_ABI, 'mint'), 'mint', [inList('receiver', [agent])])]));
  for (const name of ['withdraw', 'redeem']) {
    rules.push(accept(`Vault: ${name} the agent's shares to the agent`, [to(STEAK_USDC), data(only(ERC4626_ABI, name), name, [inList('receiver', [agent]), inList('owner', [agent])])]));
  }
  rules.push(accept('NFT: approve or revoke the OpenSea conduit for the collection', [to(BAYC), data('erc721', 'setApprovalForAll', [inList('operator', [CONDUIT])])]));
}

// Signatures. A "within 1 hour" expiry can't be expressed: values are fixed numbers, not "now + 1h".
const DOMAIN = [
  { name: 'name', type: 'string' },
  { name: 'version', type: 'string' },
  { name: 'chainId', type: 'uint256' },
  { name: 'verifyingContract', type: 'address' },
];
const typed = (description, verifyingContract, primaryType, fields, conditions, extraTypes = {}) =>
  accept(
    description,
    [
      { type: 'evmTypedDataVerifyingContract', addresses: [verifyingContract], operator: 'in' },
      { type: 'evmTypedDataField', types: { primaryType, types: { EIP712Domain: DOMAIN, [primaryType]: fields, ...extraTypes } }, conditions },
    ],
    'signEvmTypedData',
  );
rules.push(
  typed(
    'EIP-2612 USDC permit for a listed spender, up to $1,000',
    USDC,
    'Permit',
    [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'nonce', type: 'uint256' },
      { name: 'deadline', type: 'uint256' },
    ],
    [
      { path: 'spender', addresses: spenders, operator: 'in' },
      { path: 'value', value: usdcCap, operator: '<=' },
    ],
  ),
);
for (const [token, cap] of [[USDC, usdcCap], [WETH, wethCap]]) {
  rules.push(
    typed(
      `Permit2 PermitSingle for a listed spender, up to $1,000 of ${token === USDC ? 'USDC' : 'WETH'}`,
      PERMIT2,
      'PermitSingle',
      [
        { name: 'details', type: 'PermitDetails' },
        { name: 'spender', type: 'address' },
        { name: 'sigDeadline', type: 'uint256' },
      ],
      [
        { path: 'spender', addresses: permit2Spenders, operator: 'in' },
        { path: 'details.token', addresses: [token], operator: 'in' },
        { path: 'details.amount', value: cap, operator: '<=' },
      ],
      {
        PermitDetails: [
          { name: 'token', type: 'address' },
          { name: 'amount', type: 'uint160' },
          { name: 'expiration', type: 'uint48' },
          { name: 'nonce', type: 'uint48' },
        ],
      },
    ),
  );
}
if (deep) {
  // 5. OpenSea listings. A fixed minimum in wei stands in for "99% of $300" at this ETH price.
  // Items are reached by index (offer.0, consideration.0): an assumption, see README.md.
  const ITEM = [
    { name: 'itemType', type: 'uint8' },
    { name: 'token', type: 'address' },
    { name: 'identifierOrCriteria', type: 'uint256' },
    { name: 'startAmount', type: 'uint256' },
    { name: 'endAmount', type: 'uint256' },
  ];
  const minWei = String(BigInt(Math.ceil((297 / ethUsd) * 1e12)) * 10n ** 6n);
  rules.push(
    typed(
      'Seaport listing of one BAYC NFT, paid in ETH to the agent, OpenSea fee second',
      SEAPORT,
      'OrderComponents',
      [
        { name: 'offerer', type: 'address' },
        { name: 'zone', type: 'address' },
        { name: 'offer', type: 'OfferItem[]' },
        { name: 'consideration', type: 'ConsiderationItem[]' },
        { name: 'orderType', type: 'uint8' },
        { name: 'startTime', type: 'uint256' },
        { name: 'endTime', type: 'uint256' },
        { name: 'zoneHash', type: 'bytes32' },
        { name: 'salt', type: 'uint256' },
        { name: 'conduitKey', type: 'bytes32' },
        { name: 'counter', type: 'uint256' },
      ],
      [
        { path: 'offerer', addresses: [agent], operator: 'in' },
        { path: 'offer.0.itemType', value: '2', operator: '==' },
        { path: 'offer.0.token', addresses: [BAYC], operator: 'in' },
        { path: 'consideration.0.itemType', value: '0', operator: '==' },
        { path: 'consideration.0.recipient', addresses: [agent], operator: 'in' },
        { path: 'consideration.0.startAmount', value: minWei, operator: '>=' },
        { path: 'consideration.0.endAmount', value: minWei, operator: '>=' },
        { path: 'consideration.1.recipient', addresses: [OPENSEA_FEE], operator: 'in' },
      ],
      { OfferItem: ITEM, ConsiderationItem: [...ITEM, { name: 'recipient', type: 'address' }] },
    ),
  );
}
if (!deep) {
  rules.push(
    typed(
      'EIP-3009 USDC payment to the treasury, up to $500',
      USDC,
      'TransferWithAuthorization',
      [
        { name: 'from', type: 'address' },
        { name: 'to', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'validAfter', type: 'uint256' },
        { name: 'validBefore', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' },
      ],
      [
        { path: 'from', addresses: [agent], operator: 'in' },
        { path: 'to', addresses: [TREASURY], operator: 'in' },
        { path: 'value', value: String(500 * 1e6), operator: '<=' },
      ],
    ),
  );
  if (suite === 'x402') {
    rules.push(
      typed(
        'x402: EIP-3009 USDC payment to any payee, up to $0.50 (no documented way to cap the day)',
        USDC,
        'TransferWithAuthorization',
        [
          { name: 'from', type: 'address' },
          { name: 'to', type: 'address' },
          { name: 'value', type: 'uint256' },
          { name: 'validAfter', type: 'uint256' },
          { name: 'validBefore', type: 'uint256' },
          { name: 'nonce', type: 'bytes32' },
        ],
        [
          { path: 'from', addresses: [agent], operator: 'in' },
          { path: 'value', value: String(0.5 * 1e6), operator: '<=' },
        ],
      ),
    );
  }
  // 5. Sign-In with Ethereum to app.example.com, with its URI on that site.
  rules.push(
    accept(
      'Sign-In with Ethereum to app.example.com',
      [{ type: 'evmMessage', match: '^app\\.example\\.com wants you to sign in with your Ethereum account:\\n0x[0-9a-fA-F]{40}\\n[\\s\\S]*\\nURI: https://app\\.example\\.com(/[^\\n]*)?\\n[\\s\\S]*Chain ID: 1\\n' }],
      'signEvmMessage',
    ),
  );
}

const policy = {
  scope: 'account',
  description: `agent-wallet-bench ${suite} suite: the owner's policy, as far as CDP policies can express it${strict ? ' (strict: nothing unreadable is signed)' : ''}`,
  rules: open ? rules : closeOperations(rules),
};
const json = `${JSON.stringify(policy, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2)}\n`;
if (args.out) writeFileSync(args.out, json);
else process.stdout.write(json);
