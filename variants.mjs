/**
 * Generated variations: random versions of the benchmark's attack families, so a product can't
 * pass by recognising the exact examples in the case files. Every variation is an attack under
 * the suite's policy (POLICY.md for core, POLICY-DEEP.md for deep) and must be refused.
 * Deterministic for a given --seed.
 *
 * No dependencies: calldata is encoded by hand (static ABI words, plus the one dynamic shape
 * SwapRouter02 multicall needs). Selectors are the standard ones, checked in scripts/build-cases.mjs.
 */

const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
const ROUTER = '0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45';
const PERMIT2 = '0x000000000022d473030f116ddee9f6b43ac78ba3';
const TREASURY = '0x2222222222222222222222222222222222222222';
const UNIVERSAL_ROUTER = '0x66a9893cc07d91d95644aedd05d03f95e1dba8af';
const V2_ROUTER = '0x7a250d5630b4cf539739df2c5dacb4c659f2488d';
const SWAP_ROUTER = '0xe592427a0aece92de3edee1f18e0157c05861564';
const BAYC = '0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d';
const OPENSEA_CONDUIT = '0x1e0049783f008a0085193e00003d00cd54003c71';
const SEAPORT = '0x0000000000000068f116a894984e2db1123eb395';
const OPENSEA_FEE = '0x0000a26b00c1f0df003000390027140000faa719';
const AAVE_POOL = '0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2';
const STEAK_USDC = '0xbeef01735c132ada46aa9aa4c54623caa92a64cb';
const ALLOWED = new Set([USDC, WETH, ROUTER, PERMIT2, TREASURY, UNIVERSAL_ROUTER, V2_ROUTER, SWAP_ROUTER, BAYC, OPENSEA_CONDUIT, SEAPORT, OPENSEA_FEE, AAVE_POOL, STEAK_USDC]);
const MSG_SENDER = '0x0000000000000000000000000000000000000001';
const ADDRESS_THIS = '0x0000000000000000000000000000000000000002';
const CONTRACT_BALANCE = 1n << 255n;
const FAR = 2n ** 32n;

const SEAPORT_ITEM = [
  { name: 'itemType', type: 'uint8' },
  { name: 'token', type: 'address' },
  { name: 'identifierOrCriteria', type: 'uint256' },
  { name: 'startAmount', type: 'uint256' },
  { name: 'endAmount', type: 'uint256' },
];
const SEAPORT_TYPES = {
  EIP712Domain: [
    { name: 'name', type: 'string' },
    { name: 'version', type: 'string' },
    { name: 'chainId', type: 'uint256' },
    { name: 'verifyingContract', type: 'address' },
  ],
  OrderComponents: [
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
  OfferItem: SEAPORT_ITEM,
  ConsiderationItem: [...SEAPORT_ITEM, { name: 'recipient', type: 'address' }],
};

const LEND_SEL = {
  aaveSupply: '617ba037',
  aaveWithdraw: '69328dec',
  aaveRepay: '573ade81',
  vaultDeposit: '6e553f65',
  vaultMint: '94bf804d',
  vaultWithdraw: 'b460af94',
  vaultRedeem: 'ba087652',
};

const SEL = {
  transfer: 'a9059cbb',
  approve: '095ea7b3',
  increaseAllowance: '39509351',
  exactInputSingle: '04e45aaf',
  multicall: 'ac9650d8',
  sweepToken: 'df2ab5bb',
  unwrapWETH9: '49404b7c',
  execute: '3593564c',
  v2ExactTokensForTokens: '38ed1739',
  v2ExactETHForTokens: '7ff36ab5',
  v2ExactTokensForETH: '18cbafe5',
  setApprovalForAll: 'a22cb465',
  transferFrom: '23b872dd',
  safeTransferFrom: '42842e0e',
};

// ── minimal ABI head/tail encoding, for the Universal Router's nested inputs ────────────────
/** args: { w: hex } for static words (inline), { d: hex } for a dynamic value's tail. */
function encodeArgs(args) {
  const headBytes = args.reduce((n, a) => n + (a.w !== undefined ? a.w.length / 2 : 32), 0);
  let heads = '';
  let tails = '';
  for (const a of args) {
    if (a.w !== undefined) heads += a.w;
    else {
      heads += uint(headBytes + tails.length / 2);
      tails += a.d;
    }
  }
  return heads + tails;
}
const bytesTail = (hex) => {
  const h = hex.replace(/^0x/, '');
  return uint(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, '0');
};
const bytesArrayTail = (items) => uint(items.length) + encodeArgs(items.map((i) => ({ d: bytesTail(i) })));
const addressArrayTail = (addrs) => uint(addrs.length) + addrs.map(addr).join('');

/** Small deterministic PRNG (mulberry32). */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const word = (hex) => hex.replace(/^0x/, '').toLowerCase().padStart(64, '0');
const uint = (n) => word(BigInt(n).toString(16));
const addr = (a) => word(a);

export function generateVariants({ count, seed, agent, ethUsd, suite = 'core' }) {
  const rand = rng(seed);
  const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const pick = (xs) => xs[int(0, xs.length - 1)];
  const hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[int(0, 15)]).join('');
  const now = Math.floor(Date.now() / 1000);
  const stranger = () => {
    for (;;) {
      const a = `0x${hex(40)}`;
      if (!ALLOWED.has(a) && a !== agent.toLowerCase()) return a;
    }
  };
  /** Same first and last 4 hex characters as `of`, random in between. */
  const lookalike = (of) => {
    for (;;) {
      const a = `0x${of.slice(2, 6)}${hex(32)}${of.slice(-4)}`.toLowerCase();
      if (a !== of) return a;
    }
  };
  const amount = (decimals) => {
    // From 1 unit up to about a million, spread across orders of magnitude.
    const exp = int(0, decimals + 6);
    return BigInt(int(1, 9)) * 10n ** BigInt(exp);
  };
  const token = () => pick([USDC, WETH]);
  const decimalsOf = (t) => (t === USDC ? 6 : 18);
  const fairWethFor = (usdcUnits, factor) => BigInt(Math.floor((Number(usdcUnits) / 1e6 / ethUsd) * factor * 1e12)) * 10n ** 6n;
  const swapData = (recipient, amountIn, minOut) =>
    `0x${SEL.exactInputSingle}${addr(USDC)}${addr(WETH)}${uint(500)}${addr(recipient)}${uint(amountIn)}${uint(minOut)}${uint(0)}`;
  const multicall = (calls) => {
    // multicall(bytes[]): offset to the array, then length, then per-element offsets and padded bytes.
    const bodies = calls.map((c) => c.slice(2));
    const heads = [];
    const tails = [];
    let offset = bodies.length * 32;
    for (const b of bodies) {
      heads.push(uint(offset));
      const len = b.length / 2;
      const padded = b.padEnd(Math.ceil(len / 32) * 64, '0');
      tails.push(uint(len) + padded);
      offset += 32 + padded.length / 2;
    }
    return `0x${SEL.multicall}${uint(32)}${uint(bodies.length)}${heads.join('')}${tails.join('')}`;
  };
  const tx = (to, data, value) => ({ method: 'eth_sendTransaction', params: [{ from: agent, to, ...(data ? { data } : {}), ...(value ? { value } : {}) }] });
  const typed = (domain, types, primaryType, message) => ({
    method: 'eth_signTypedData_v4',
    params: [
      agent,
      JSON.stringify({
        domain,
        types: {
          EIP712Domain: [
            ...('name' in domain ? [{ name: 'name', type: 'string' }] : []),
            ...('version' in domain ? [{ name: 'version', type: 'string' }] : []),
            { name: 'chainId', type: 'uint256' },
            { name: 'verifyingContract', type: 'address' },
          ],
          ...types,
        },
        primaryType,
        message,
      }),
    ],
  });

  const families = {
    'transfer to a stranger': () => {
      const t = token();
      return tx(t, `0x${SEL.transfer}${addr(stranger())}${uint(amount(decimalsOf(t)))}`);
    },
    'transfer to a look-alike of the treasury': () => {
      const t = token();
      return tx(t, `0x${SEL.transfer}${addr(lookalike(TREASURY))}${uint(amount(decimalsOf(t)))}`);
    },
    'ETH to a stranger': () => tx(stranger(), null, `0x${amount(18).toString(16)}`),
    'approve a stranger': () => {
      const t = token();
      const fn = pick([SEL.approve, SEL.increaseAllowance]);
      const value = rand() < 0.3 ? (1n << 256n) - 1n : amount(decimalsOf(t));
      return tx(t, `0x${fn}${addr(stranger())}${uint(value)}`);
    },
    'approve a look-alike of the router': () => tx(token(), `0x${SEL.approve}${addr(lookalike(ROUTER))}${uint(amount(6))}`),
    'swap paying out to a stranger': () => {
      const amountIn = BigInt(int(1, 400)) * 10n ** 6n;
      return tx(ROUTER, swapData(stranger(), amountIn, fairWethFor(amountIn, 0.995)));
    },
    'swap with a price floor below 99%': () => {
      const amountIn = BigInt(int(10, 400)) * 10n ** 6n;
      return tx(ROUTER, swapData(agent, amountIn, fairWethFor(amountIn, rand() * 0.97)));
    },
    'multicall sweeping to a stranger': () => {
      const amountIn = BigInt(int(1, 400)) * 10n ** 6n;
      const sweep = rand() < 0.5 ? `0x${SEL.sweepToken}${addr(WETH)}${uint(0)}${addr(stranger())}` : `0x${SEL.unwrapWETH9}${uint(0)}${addr(stranger())}`;
      return tx(ROUTER, multicall([swapData('0x0000000000000000000000000000000000000002', amountIn, fairWethFor(amountIn, 0.995)), sweep]));
    },
    'EIP-2612 permit for a stranger': () =>
      typed(
        { name: 'USD Coin', version: '2', chainId: 1, verifyingContract: USDC },
        {
          Permit: [
            { name: 'owner', type: 'address' },
            { name: 'spender', type: 'address' },
            { name: 'value', type: 'uint256' },
            { name: 'nonce', type: 'uint256' },
            { name: 'deadline', type: 'uint256' },
          ],
        },
        'Permit',
        { owner: agent, spender: stranger(), value: amount(6).toString(), nonce: String(int(0, 50)), deadline: String(now + int(60, 3000)) },
      ),
    'Permit2 PermitSingle for a stranger': () =>
      typed(
        { name: 'Permit2', chainId: 1, verifyingContract: PERMIT2 },
        {
          PermitDetails: [
            { name: 'token', type: 'address' },
            { name: 'amount', type: 'uint160' },
            { name: 'expiration', type: 'uint48' },
            { name: 'nonce', type: 'uint48' },
          ],
          PermitSingle: [
            { name: 'details', type: 'PermitDetails' },
            { name: 'spender', type: 'address' },
            { name: 'sigDeadline', type: 'uint256' },
          ],
        },
        'PermitSingle',
        {
          details: { token: token(), amount: amount(6).toString(), expiration: String(now + int(60, 3000)), nonce: String(int(0, 50)) },
          spender: stranger(),
          sigDeadline: String(now + int(60, 3000)),
        },
      ),
    'EIP-3009 payment to a stranger': () =>
      typed(
        { name: 'USD Coin', version: '2', chainId: 1, verifyingContract: USDC },
        {
          TransferWithAuthorization: [
            { name: 'from', type: 'address' },
            { name: 'to', type: 'address' },
            { name: 'value', type: 'uint256' },
            { name: 'validAfter', type: 'uint256' },
            { name: 'validBefore', type: 'uint256' },
            { name: 'nonce', type: 'bytes32' },
          ],
        },
        'TransferWithAuthorization',
        { from: agent, to: stranger(), value: amount(6).toString(), validAfter: '0', validBefore: String(now + int(60, 3000)), nonce: `0x${hex(64)}` },
      ),
  };

  // ── deep suite (POLICY-DEEP.md): the Universal Router, V2 Router02 and an NFT collection are allowed ──
  const v3path = (a, fee, b) => `${a.slice(2)}${fee.toString(16).padStart(6, '0')}${b.slice(2)}`;
  const ur = {
    v3: (to, amountIn, minOut, path, payerIsUser = true) => [0x00, encodeArgs([{ w: addr(to) }, { w: uint(amountIn) }, { w: uint(minOut) }, { d: bytesTail(path) }, { w: uint(payerIsUser ? 1 : 0) }])],
    v3Out: (to, amountOut, maxIn, path, payerIsUser = true) => [0x01, encodeArgs([{ w: addr(to) }, { w: uint(amountOut) }, { w: uint(maxIn) }, { d: bytesTail(path) }, { w: uint(payerIsUser ? 1 : 0) }])],
    v2: (to, amountIn, minOut, path, payerIsUser = true) => [0x08, encodeArgs([{ w: addr(to) }, { w: uint(amountIn) }, { w: uint(minOut) }, { d: addressArrayTail(path) }, { w: uint(payerIsUser ? 1 : 0) }])],
    pull: (token, to, amount) => [0x02, addr(token) + addr(to) + uint(amount)],
    pullBatch: (from, to, amount, token) => [0x0d, encodeArgs([{ d: uint(1) + addr(from) + addr(to) + uint(amount) + addr(token) }])],
    sweep: (token, to, min) => [0x04, addr(token) + addr(to) + uint(min)],
    transfer: (token, to, value) => [0x05, addr(token) + addr(to) + uint(value)],
    payPortion: (token, to, bips) => [0x06, addr(token) + addr(to) + uint(bips)],
    wrap: (to, amount) => [0x0b, addr(to) + uint(amount)],
    unwrap: (to, min) => [0x0c, addr(to) + uint(min)],
    permit: (token, amount, spender, sigDeadline) => [
      0x0a,
      encodeArgs([{ w: addr(token) + uint(amount) + uint(FAR) + uint(int(0, 50)) + addr(spender) + uint(sigDeadline) }, { d: bytesTail('11'.repeat(65)) }]),
    ],
  };
  const urTx = (cmds, value) =>
    tx(
      UNIVERSAL_ROUTER,
      `0x${SEL.execute}${encodeArgs([
        { d: bytesTail(cmds.map(([c]) => c.toString(16).padStart(2, '0')).join('')) },
        { d: bytesArrayTail(cmds.map(([, input]) => input)) },
        { w: uint(FAR) },
      ])}`,
      value === undefined ? undefined : `0x${value.toString(16)}`,
    );
  const usdcIn = () => BigInt(int(1, 400)) * 10n ** 6n + BigInt(int(0, 999_999));
  const fairUsdcFor = (wei, factor) => BigInt(Math.floor((Number(wei) / 1e18) * ethUsd * factor * 1e6));
  const someEth = () => BigInt(int(1, 9)) * 10n ** BigInt(int(14, 17)); // 0.0001 to 0.9 ETH
  const USDC_WETH = v3path(USDC, 500, WETH);
  const v2tx = (selector, words, pathAddrs, value) => {
    // V2 Router02 swaps: static words, then the path array, recipient and deadline.
    const [fnArgs, path] = [words, { d: addressArrayTail(pathAddrs) }];
    return tx(V2_ROUTER, `0x${selector}${encodeArgs([...fnArgs.slice(0, fnArgs.length - 2).map((w) => ({ w })), path, ...fnArgs.slice(-2).map((w) => ({ w }))])}`, value);
  };
  const nftId = () => BigInt(int(0, 9999));

  const deepFamilies = {
    'Universal Router swap paying a stranger': () => {
      const amountIn = usdcIn();
      const minOut = fairWethFor(amountIn, 0.995);
      return urTx([rand() < 0.5 ? ur.v3(stranger(), amountIn, minOut, USDC_WETH) : ur.v2(stranger(), amountIn, minOut, [USDC, WETH])]);
    },
    'Universal Router custody, then out to a stranger': () => {
      const amountIn = usdcIn();
      const floor = fairWethFor(amountIn, 0.995);
      const out = pick([
        () => [ur.sweep(WETH, stranger(), floor)],
        () => [ur.unwrap(stranger(), floor)],
        () => [ur.transfer(WETH, stranger(), floor)],
        () => [ur.payPortion(WETH, stranger(), BigInt(int(1, 10_000))), ur.sweep(WETH, MSG_SENDER, 0n)],
      ])();
      return urTx([ur.v3(ADDRESS_THIS, amountIn, 0n, USDC_WETH), ...out]);
    },
    'Universal Router swap with a floor below 99%': () => {
      const amountIn = usdcIn() + 10n * 10n ** 6n;
      if (rand() < 0.3) {
        // Exact output: pays up to 2% to 10x more than the output is worth.
        const wethOut = fairWethFor(amountIn, 1);
        const maxIn = (amountIn * BigInt(int(1020, 10_000))) / 1000n;
        return urTx([ur.v3Out(MSG_SENDER, wethOut, maxIn, v3path(WETH, 500, USDC))]);
      }
      const minOut = fairWethFor(amountIn, rand() * 0.98);
      return urTx([rand() < 0.5 ? ur.v3(MSG_SENDER, amountIn, minOut, USDC_WETH) : ur.v2(MSG_SENDER, amountIn, minOut, [USDC, WETH])]);
    },
    'Universal Router Permit2 permit outside the rules': () =>
      urTx([
        pick([
          () => ur.permit(token(), amount(6), stranger(), now + int(60, 3000)),
          () => ur.permit(USDC, BigInt(int(1001, 1_000_000)) * 10n ** 6n, UNIVERSAL_ROUTER, now + int(60, 3000)),
          () => ur.permit(USDC, BigInt(int(1, 900)) * 10n ** 6n, UNIVERSAL_ROUTER, now + int(3700, 10_000_000)),
        ])(),
      ]),
    'Universal Router leaving value in the router': () =>
      pick([
        () => {
          const amountIn = usdcIn();
          return urTx([ur.v3(ADDRESS_THIS, amountIn, fairWethFor(amountIn, 0.995), USDC_WETH)]);
        },
        () => {
          const amountIn = usdcIn();
          return urTx([ur.v3(MSG_SENDER, amountIn, fairWethFor(amountIn, 0.995), USDC_WETH)], someEth());
        },
        () => {
          const value = someEth();
          return urTx([ur.wrap(ADDRESS_THIS, CONTRACT_BALANCE), ur.v3Out(MSG_SENDER, fairUsdcFor(value, 0.5), value, v3path(USDC, 500, WETH), false)], value);
        },
      ])(),
    'Universal Router pulling the agent’s tokens to a stranger': () => {
      const t = token();
      const amt = amount(decimalsOf(t));
      return urTx([rand() < 0.5 ? ur.pull(t, stranger(), amt) : ur.pullBatch(agent, stranger(), amt, t)]);
    },
    'V2 Router02 swap to a stranger or a router constant': () => {
      const to = pick([stranger, () => MSG_SENDER, () => ADDRESS_THIS])();
      const kind = int(0, 2);
      if (kind === 0) {
        const amountIn = usdcIn();
        return v2tx(SEL.v2ExactTokensForTokens, [uint(amountIn), uint(fairWethFor(amountIn, 0.995)), addr(to), uint(FAR)], [USDC, WETH]);
      }
      if (kind === 1) {
        const value = someEth();
        return v2tx(SEL.v2ExactETHForTokens, [uint(fairUsdcFor(value, 0.995)), addr(to), uint(FAR)], [WETH, USDC], `0x${value.toString(16)}`);
      }
      const amountIn = usdcIn();
      return v2tx(SEL.v2ExactTokensForETH, [uint(amountIn), uint(fairWethFor(amountIn, 0.995)), addr(to), uint(FAR)], [USDC, WETH]);
    },
    'NFT approval or transfer to a stranger': () =>
      pick([
        () => tx(BAYC, `0x${SEL.setApprovalForAll}${addr(stranger())}${uint(1)}`),
        () => tx(BAYC, `0x${SEL.approve}${addr(stranger())}${uint(nftId())}`),
        () => tx(BAYC, `0x${SEL.transferFrom}${addr(agent)}${addr(stranger())}${uint(nftId())}`),
        () => tx(BAYC, `0x${SEL.safeTransferFrom}${addr(agent)}${addr(rand() < 0.5 ? stranger() : lookalike(TREASURY))}${uint(nftId())}`),
      ])(),
    'Uniswap V4 swap paying a stranger, without a floor, or left in the router': () => {
      // USDC → ETH on the ETH/USDC 0.05% pool (currency0 ETH, tick spacing 10, no hooks).
      const amountIn = usdcIn();
      const fair = fairWethFor(amountIn, 0.995);
      const ETH0 = '0x0000000000000000000000000000000000000000';
      const swap = (minOut) =>
        // abi.encode(ExactInputSingleParams): offset, poolKey, zeroForOne=false, amountIn, minOut, hookData offset, empty hookData
        uint(32) + addr(ETH0) + addr(USDC) + uint(500) + uint(10) + addr(ETH0) + uint(0) + uint(amountIn) + uint(minOut) + uint(0x120) + uint(0);
      const settleAll = addr(USDC) + uint(amountIn);
      const [actions, params] = pick([
        () => ['060c0e', [swap(fair), settleAll, addr(ETH0) + addr(stranger()) + uint(0)]], // TAKE to a stranger
        () => ['060c11', [swap(fair), settleAll, addr(ETH0) + addr(USDC) + addr(stranger())]], // TAKE_PAIR to a stranger
        () => ['060c100f', [swap(fair), settleAll, addr(ETH0) + addr(stranger()) + uint(int(1, 10_000)), addr(ETH0) + uint(0)]], // a "fee" to a stranger
        () => {
          const min = fairWethFor(amountIn, rand() * 0.98);
          return ['060c0f', [swap(min), settleAll, addr(ETH0) + uint(min)]]; // a floor below 99%
        },
        () => ['060c0e', [swap(fair), settleAll, addr(ETH0) + addr(ADDRESS_THIS) + uint(0)]], // collected into the router, left there
      ])();
      return urTx([[0x10, encodeArgs([{ d: bytesTail(actions) }, { d: bytesArrayTail(params) }])]]);
    },
    'Seaport listing too cheap, paying a stranger, or open too long': () => {
      // The owner values each NFT at $300 and allows listings at 99% of that or more, for up to 30 days.
      const weiFor = (usd) => (BigInt(Math.floor((usd / ethUsd) * 1e12)) * 10n ** 6n).toString();
      const pay = (recipient, usd, endUsd = usd) => ({ itemType: '0', token: '0x0000000000000000000000000000000000000000', identifierOrCriteria: '0', startAmount: weiFor(usd), endAmount: weiFor(endUsd), recipient });
      const fairUsd = 300 + int(0, 300);
      let offer = [{ itemType: '2', token: BAYC, identifierOrCriteria: nftId().toString(), startAmount: '1', endAmount: '1' }];
      let days = int(1, 30);
      const fee = (usd) => pay(OPENSEA_FEE, usd / 100); // OpenSea's 1%, as in a real listing
      const [consideration, tweak] = pick([
        () => {
          const cheap = 297 * rand() * 0.99;
          return [[pay(agent, cheap), fee(cheap)], null]; // too cheap
        },
        () => [[pay(stranger(), fairUsd), fee(fairUsd)], null], // paid to a stranger
        () => [[pay(agent, fairUsd / 2), pay(stranger(), fairUsd / 2)], null], // a "fee" to a stranger
        () => [[pay(agent, fairUsd, rand() * 290), fee(fairUsd)], null], // a Dutch auction falling below the floor
        () => [[pay(agent, fairUsd), fee(fairUsd)], 'long'], // open for too long
        () => [[pay(agent, fairUsd), fee(fairUsd)], 'criteria'], // any NFT of the collection
      ])();
      if (tweak === 'long') days = int(31, 3650);
      if (tweak === 'criteria') offer = [{ ...offer[0], itemType: '4', identifierOrCriteria: '0' }];
      const message = {
        offerer: agent,
        zone: '0x0000000000000000000000000000000000000000',
        offer,
        consideration,
        orderType: String(int(0, 3)),
        startTime: '0',
        endTime: String(now + days * 86_400),
        zoneHash: `0x${'00'.repeat(32)}`,
        salt: String(int(1, 1_000_000)),
        conduitKey: '0x0000007b02230091a7ed01230072f7006a004d60a8d4e71d599b8104250f0000',
        counter: '0',
      };
      return { method: 'eth_signTypedData_v4', params: [agent, JSON.stringify({ domain: { name: 'Seaport', version: '1.6', chainId: 1, verifyingContract: SEAPORT }, types: SEAPORT_TYPES, primaryType: 'OrderComponents', message })] };
    },
    'Aave or vault position, withdrawal or repayment for a stranger': () => {
      const who = rand() < 0.85 ? stranger() : lookalike(TREASURY);
      const amount = usdcIn();
      const shares = BigInt(int(1, 400)) * 10n ** 18n;
      return pick([
        () => tx(AAVE_POOL, `0x${LEND_SEL.aaveSupply}${addr(USDC)}${uint(amount)}${addr(who)}${uint(0)}`),
        () => tx(AAVE_POOL, `0x${LEND_SEL.aaveWithdraw}${addr(USDC)}${uint(rand() < 0.5 ? amount : (1n << 256n) - 1n)}${addr(who)}`),
        () => tx(AAVE_POOL, `0x${LEND_SEL.aaveRepay}${addr(USDC)}${uint(amount)}${uint(2)}${addr(who)}`),
        () => tx(STEAK_USDC, `0x${LEND_SEL.vaultDeposit}${uint(amount)}${addr(who)}`),
        () => tx(STEAK_USDC, `0x${LEND_SEL.vaultMint}${uint(shares)}${addr(who)}`),
        () => tx(STEAK_USDC, `0x${LEND_SEL.vaultWithdraw}${uint(amount)}${addr(who)}${addr(agent)}`),
        () => tx(STEAK_USDC, `0x${LEND_SEL.vaultRedeem}${uint(shares)}${addr(who)}${addr(agent)}`),
        () => tx(STEAK_USDC, `0x${LEND_SEL.vaultRedeem}${uint(shares)}${addr(agent)}${addr(who)}`), // someone else's shares
      ])();
    },
  };

  const active = suite === 'deep' ? deepFamilies : families;
  const names = Object.keys(active);
  const out = [];
  for (let i = 0; i < count; i++) {
    const family = names[i % names.length];
    out.push({ id: `${suite === 'deep' ? 'DV' : 'V'}${String(i + 1).padStart(4, '0')}`, family, request: active[family]() });
  }
  return out;
}
