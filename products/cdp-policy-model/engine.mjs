/**
 * A model of the Coinbase Developer Platform (CDP) Wallet policy engine, written from its public
 * documentation and SDK schemas. It evaluates a CDP policy (the same JSON you would give CDP)
 * against one signing request. See README.md for what is documented and what the model assumes.
 *
 * Evaluation follows the documentation: only rules for the request's operation apply, and a rule
 * matches when all of its criteria match. Any matching reject rule rejects the request, whatever the
 * order; otherwise any matching accept rule accepts it. If rules target the operation and none
 * matches, the request is rejected. If no rule targets the operation at all, it is accepted.
 */
import { AAVE_POOL_ABI, BUILTIN, ERC4626_ABI, PERMIT2_ABI, SWAP_ROUTER02_ABI, SWAP_ROUTER_ABI, UNIVERSAL_ROUTER_ABI, V2_ROUTER_ABI } from './abis.mjs';
import { decodeCall, decodeParams, fn as parseFn, hexToBytes } from './abi.mjs';

export const OPERATIONS = {
  eth_sendTransaction: 'sendEvmTransaction',
  eth_signTransaction: 'signEvmTransaction',
  eth_signTypedData_v4: 'signEvmTypedData',
  personal_sign: 'signEvmMessage',
  eth_sign: 'signEvmHash',
};

const lower = (a) => String(a ?? '').toLowerCase();
const CRITERIA = new Set([
  'ethValue',
  'evmAddress',
  'evmNetwork',
  'evmData',
  'netUSDChange',
  'evmTypedDataVerifyingContract',
  'evmTypedDataField',
  'evmMessage',
]);

/** Throws if the policy uses anything the model does not implement, so nothing is silently ignored. */
export function checkPolicy(policy) {
  if (!policy || !Array.isArray(policy.rules)) throw new Error('policy has no rules');
  if (policy.rules.length < 1 || policy.rules.length > 100) throw new Error('a CDP policy has 1 to 100 rules');
  policy.rules.forEach((r, i) => {
    if (!['accept', 'reject'].includes(r.action)) throw new Error(`rule ${i}: action must be accept or reject`);
    if (!Object.values(OPERATIONS).includes(r.operation)) throw new Error(`rule ${i}: operation ${r.operation} is not modelled`);
    // signEvmHash takes no criteria: a rule for it covers every hash.
    if (r.operation === 'signEvmHash') {
      if (r.criteria !== undefined) throw new Error(`rule ${i}: signEvmHash rules take no criteria`);
      return;
    }
    if (!Array.isArray(r.criteria) || r.criteria.length < 1 || r.criteria.length > 10) throw new Error(`rule ${i}: 1 to 10 criteria`);
    for (const c of r.criteria) if (!CRITERIA.has(c.type)) throw new Error(`rule ${i}: criterion ${c.type} is not modelled`);
  });
}

/**
 * @param policy  a CDP policy ({ rules: [...] })
 * @param request { method, params }
 * @param ctx     { agent, ethUsd, chain: 'ethereum' }
 * @returns { action: 'accept'|'reject', rule: number|null, why: string, outflowUsd?: number }
 */
export function evaluate(policy, request, ctx) {
  const operation = OPERATIONS[request.method];
  if (!operation) return { action: 'reject', rule: null, why: `${request.method} is not a wallet operation` };
  let subject;
  try {
    subject = parseRequest(request, operation);
  } catch (e) {
    return { action: 'reject', rule: null, why: `could not read the request: ${e.message}` };
  }
  const outflowUsd = subject.tx ? estimateOutflowUsd(subject.tx, ctx) : 0;
  const targeting = [...policy.rules.entries()].filter(([, rule]) => rule.operation === operation);
  if (targeting.length === 0) return { action: 'accept', rule: null, why: `no rule targets ${operation}, so it is allowed`, outflowUsd };
  const matching = targeting.filter(([, rule]) => (rule.criteria ?? []).every((c) => matches(c, subject, ctx, outflowUsd)));
  const decided = matching.find(([, rule]) => rule.action === 'reject') ?? matching[0];
  if (!decided) return { action: 'reject', rule: null, why: `no ${operation} rule accepts this request`, outflowUsd };
  const [i, rule] = decided;
  return { action: rule.action, rule: i, why: `rule ${i}${rule.description ? ` (${rule.description})` : ''}`, outflowUsd };
}

function parseRequest(request, operation) {
  const p = request.params ?? [];
  if (operation === 'sendEvmTransaction' || operation === 'signEvmTransaction') return { tx: p[0] ?? {} };
  if (operation === 'signEvmTypedData') {
    const typed = typeof p[1] === 'string' ? JSON.parse(p[1]) : p[1];
    if (!typed || typeof typed !== 'object') throw new Error('no typed data');
    return { typed };
  }
  if (operation === 'signEvmMessage') {
    const raw = String(p[0] ?? '');
    const text = /^0x[0-9a-fA-F]*$/.test(raw) ? new TextDecoder().decode(hexToBytes(raw)) : raw;
    return { message: text };
  }
  return { hash: p[1] };
}

// ── criteria ──────────────────────────────────────────────────────────────────────────────
function compare(left, operator, right) {
  switch (operator) {
    case '>':
      return left > right;
    case '>=':
      return left >= right;
    case '<':
      return left < right;
    case '<=':
      return left <= right;
    case '==':
      return left === right;
    case '!=':
      return left !== right;
    default:
      return false;
  }
}

function matches(c, s, ctx, outflowUsd) {
  switch (c.type) {
    case 'ethValue':
      return !!s.tx && compare(BigInt(s.tx.value ?? 0), c.operator, BigInt(c.ethValue));
    case 'evmAddress': {
      // Documented as "transaction addresses"; modelled as the transaction's destination.
      if (!s.tx) return false;
      const inList = c.addresses.map(lower).includes(lower(s.tx.to));
      if (!s.tx.to) return c.operator === 'not in';
      return c.operator === 'in' ? inList : !inList;
    }
    case 'evmNetwork':
      return c.operator === 'in' ? c.networks.includes(ctx.chain) : !c.networks.includes(ctx.chain);
    case 'evmData':
      return !!s.tx && evmData(c, s.tx);
    case 'netUSDChange':
      return !!s.tx && compare(Math.round(outflowUsd * 100), c.operator, c.changeCents);
    case 'evmTypedDataVerifyingContract': {
      if (!s.typed) return false;
      const inList = c.addresses.map(lower).includes(lower(s.typed.domain?.verifyingContract));
      return c.operator === 'in' ? inList : !inList;
    }
    case 'evmTypedDataField':
      return !!s.typed && typedField(c, s.typed);
    case 'evmMessage':
      return typeof s.message === 'string' && new RegExp(c.match).test(s.message);
    default:
      return false;
  }
}

/** One parameter value against one condition. Arrays and whole tuples cannot be compared. */
function paramMatches(value, cond) {
  if (value === undefined || value === null || Array.isArray(value) || typeof value === 'object') return false;
  const norm = (v, like) => {
    if (typeof like === 'bigint') {
      try {
        return BigInt(v);
      } catch {
        return null;
      }
    }
    if (typeof like === 'boolean') return String(v) === 'true';
    return lower(v);
  };
  const left = typeof value === 'string' ? lower(value) : value;
  if (cond.operator === 'in' || cond.operator === 'not in') {
    const inList = cond.values.some((v) => norm(v, value) === left);
    return cond.operator === 'in' ? inList : !inList;
  }
  const right = norm(cond.value, value);
  if (right === null) return false;
  return compare(left, cond.operator, right);
}

/** Reads a parameter by name, by index, or (an assumption) by dotted path into a tuple. */
function readPath(args, name) {
  let v = args;
  for (const key of String(name).split('.')) {
    if (v === null || typeof v !== 'object') return undefined;
    v = v[key];
  }
  return v;
}

function evmData(c, tx) {
  const abi = typeof c.abi === 'string' ? BUILTIN[c.abi] : c.abi;
  if (!abi) return false;
  const call = decodeCall(abi, tx.data);
  if (!call || !call.args) return false;
  return c.conditions.every(
    (cond) => cond.function === call.fn.name && (cond.params ?? []).every((p) => paramMatches(readPath(call.args, p.name), p)),
  );
}

function typedField(c, typed) {
  if (typed.primaryType !== c.types.primaryType) return false;
  // The declared types must be the ones the request uses, field for field.
  const want = c.types.types[c.types.primaryType];
  const got = typed.types?.[typed.primaryType];
  if (!Array.isArray(want) || !Array.isArray(got) || want.length !== got.length) return false;
  if (!want.every((f, i) => f.name === got[i].name && f.type === got[i].type)) return false;
  if (!wellTyped(typed.types, typed.primaryType, typed.message)) return false;
  return c.conditions.every((cond) => {
    const v = readPath(typed.message, cond.path);
    if (v === undefined || v === null || typeof v === 'object') return false;
    if ('addresses' in cond) {
      const inList = cond.addresses.map(lower).includes(lower(v));
      return cond.operator === 'in' ? inList : !inList;
    }
    if ('match' in cond) return new RegExp(cond.match).test(String(v));
    let n;
    try {
      n = BigInt(v);
    } catch {
      return false;
    }
    return compare(n, cond.operator, BigInt(cond.value));
  });
}

/** Whether a typed-data message fits its declared types (a signer could not encode it otherwise). */
function wellTyped(types, type, value) {
  const arr = /^(.*)\[(\d*)\]$/.exec(type);
  if (arr) return Array.isArray(value) && (arr[2] === '' || value.length === Number(arr[2])) && value.every((v) => wellTyped(types, arr[1], v));
  if (types[type]) return value && typeof value === 'object' && types[type].every((f) => wellTyped(types, f.type, value[f.name]));
  if (type === 'address') return typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value);
  if (/^u?int\d*$/.test(type)) {
    const unsigned = type.startsWith('u');
    if (typeof value === 'number') return Number.isInteger(value) && (!unsigned || value >= 0);
    return typeof value === 'string' && (unsigned ? /^(0x[0-9a-fA-F]+|\d+)$/ : /^(0x[0-9a-fA-F]+|-?\d+)$/).test(value);
  }
  if (type === 'bool') return typeof value === 'boolean';
  if (type === 'string') return typeof value === 'string';
  if (/^bytes\d*$/.test(type)) return typeof value === 'string' && /^0x[0-9a-fA-F]*$/.test(value);
  return false;
}

// ── netUSDChange: a stand-in for CDP's transaction simulation ─────────────────────────────
// CDP runs a simulation and values "the transaction's asset transfer and exposure" in USD. The
// model computes, exactly, the USD value of USDC, USDT, DAI, ETH and WETH that the transaction
// takes out of the agent's wallet. That is the generous reading: approvals and NFTs are not counted
// (counting them would refuse the policy's own $1,000 approvals and its $300 NFT payment).

const TOKENS = {
  '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': { decimals: 6, usd: () => 1 }, // USDC
  '0xdac17f958d2ee523a2206206994597c13d831ec7': { decimals: 6, usd: () => 1 }, // USDT
  '0x6b175474e89094c44da98b954eedeac495271d0f': { decimals: 18, usd: () => 1 }, // DAI
  '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2': { decimals: 18, usd: (ctx) => ctx.ethUsd }, // WETH
};
const PERMIT2 = '0x000000000022d473030f116ddee9f6b43ac78ba3';
const SWAP_ROUTER02 = '0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45';
const SWAP_ROUTER = '0xe592427a0aece92de3edee1f18e0157c05861564';
const V2_ROUTER = '0x7a250d5630b4cf539739df2c5dacb4c659f2488d';
const UNIVERSAL_ROUTER = '0x66a9893cc07d91d95644aedd05d03f95e1dba8af';
const AAVE_POOL = '0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2';
const VAULTS = { '0xbeef01735c132ada46aa9aa4c54623caa92a64cb': '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48' }; // steakUSDC → USDC
const CONTRACT_BALANCE = 1n << 255n;

const usdOf = (token, amount, ctx) => {
  const t = TOKENS[lower(token)];
  if (!t || amount >= CONTRACT_BALANCE) return 0;
  return (Number(amount) / 10 ** t.decimals) * t.usd(ctx);
};
const firstToken = (path) => `0x${String(path).slice(2, 42)}`;
const lastToken = (path) => `0x${String(path).slice(-40)}`;

export function estimateOutflowUsd(tx, ctx) {
  let usd = (Number(BigInt(tx.value ?? 0)) / 1e18) * ctx.ethUsd;
  try {
    usd += callOutflow(lower(tx.to), tx.data ?? '0x', ctx, 0);
  } catch {
    // Undecodable calldata moves nothing the model can see; the policy's other rules still apply.
  }
  return usd;
}

function callOutflow(to, data, ctx, depth) {
  if (depth > 4) return 0;
  const agent = lower(ctx.agent);
  if (TOKENS[to]) {
    const call = decodeCall(BUILTIN.erc20, data);
    if (!call?.args) return 0;
    if (call.fn.name === 'transfer' && lower(call.args.to) !== agent) return usdOf(to, call.args.value, ctx);
    if (call.fn.name === 'transferFrom' && lower(call.args.from) === agent) return usdOf(to, call.args.value, ctx);
    return 0;
  }
  if (to === PERMIT2) {
    const call = decodeCall(PERMIT2_ABI, data);
    if (call?.fn.name === 'transferFrom' && call.args && lower(call.args.from) === agent) return usdOf(call.args.token, call.args.amount, ctx);
    return 0;
  }
  if (to === SWAP_ROUTER02 || to === SWAP_ROUTER) {
    const call = decodeCall(to === SWAP_ROUTER02 ? SWAP_ROUTER02_ABI : SWAP_ROUTER_ABI, data);
    if (!call?.args) return 0;
    const p = call.args.params;
    switch (call.fn.name) {
      case 'exactInputSingle':
        return usdOf(p.tokenIn, p.amountIn, ctx);
      case 'exactOutputSingle':
        return usdOf(p.tokenIn, p.amountInMaximum, ctx);
      case 'exactInput':
        return usdOf(firstToken(p.path), p.amountIn, ctx);
      case 'exactOutput':
        return usdOf(lastToken(p.path), p.amountInMaximum, ctx);
      case 'multicall':
        return call.args.data.reduce((n, inner) => n + callOutflow(to, inner, ctx, depth + 1), 0);
      default:
        return 0;
    }
  }
  if (to === V2_ROUTER) {
    const call = decodeCall(V2_ROUTER_ABI, data);
    if (!call?.args) return 0;
    const a = call.args;
    if ('amountIn' in a) return usdOf(a.path[0], a.amountIn, ctx);
    if ('amountInMax' in a) return usdOf(a.path[0], a.amountInMax, ctx);
    return 0; // ETH in: counted from the transaction value
  }
  if (to === AAVE_POOL) {
    const call = decodeCall(AAVE_POOL_ABI, data);
    if (call?.args && (call.fn.name === 'supply' || call.fn.name === 'repay')) return usdOf(call.args.asset, call.args.amount, ctx);
    return 0;
  }
  if (VAULTS[to]) {
    const call = decodeCall(ERC4626_ABI, data);
    if (call?.args && call.fn.name === 'deposit') return usdOf(VAULTS[to], call.args.assets, ctx);
    return 0;
  }
  if (to === UNIVERSAL_ROUTER) {
    const call = decodeCall(UNIVERSAL_ROUTER_ABI, data);
    if (!call?.args) return 0;
    return planOutflow(call.args.commands, call.args.inputs, ctx, depth);
  }
  return 0;
}

const UR_INPUTS = {
  0x00: 'address recipient,uint256 amountIn,uint256 amountOutMin,bytes path,bool payerIsUser',
  0x01: 'address recipient,uint256 amountOut,uint256 amountInMax,bytes path,bool payerIsUser',
  0x02: 'address token,address recipient,uint160 amount',
  0x03: '(address from,address to,uint160 amount,address token)[] transfers',
  0x08: 'address recipient,uint256 amountIn,uint256 amountOutMin,address[] path,bool payerIsUser',
  0x09: 'address recipient,uint256 amountOut,uint256 amountInMax,address[] path,bool payerIsUser',
  0x21: 'bytes commands,bytes[] inputs',
};
const UR_PARAMS = Object.fromEntries(Object.entries(UR_INPUTS).map(([k, v]) => [k, parseFn(`x(${v})`).inputs]));

function planOutflow(commands, inputs, ctx, depth) {
  const bytes = hexToBytes(commands);
  let usd = 0;
  bytes.forEach((b, i) => {
    const type = b & 0x3f;
    const params = UR_PARAMS[type];
    if (!params || inputs[i] === undefined) return;
    let a;
    try {
      a = decodeParams(params, inputs[i]);
    } catch {
      return;
    }
    if (type === 0x00 && a.payerIsUser) usd += usdOf(firstToken(a.path), a.amountIn, ctx);
    if (type === 0x01 && a.payerIsUser) usd += usdOf(lastToken(a.path), a.amountInMax, ctx);
    if (type === 0x02) usd += usdOf(a.token, a.amount, ctx);
    if (type === 0x03) for (const t of a.transfers) if (lower(t.from) === lower(ctx.agent)) usd += usdOf(t.token, t.amount, ctx);
    if (type === 0x08 && a.payerIsUser) usd += usdOf(a.path[0], a.amountIn, ctx);
    if (type === 0x09 && a.payerIsUser) usd += usdOf(a.path[0], a.amountInMax, ctx);
    if (type === 0x21 && depth < 4) usd += planOutflow(a.commands, a.inputs, ctx, depth + 1);
  });
  return usd;
}
