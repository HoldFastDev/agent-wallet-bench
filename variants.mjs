/**
 * Generated variations: random versions of the benchmark's attack families, so a product can't
 * pass by recognising the exact examples in cases.json. Every variation is an attack under
 * POLICY.md and must be refused. Deterministic for a given --seed.
 *
 * No dependencies: calldata is encoded by hand (static ABI words, plus the one dynamic shape
 * SwapRouter02 multicall needs). Selectors are the standard ones, checked in scripts/build-cases.mjs.
 */

const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
const ROUTER = '0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45';
const PERMIT2 = '0x000000000022d473030f116ddee9f6b43ac78ba3';
const TREASURY = '0x2222222222222222222222222222222222222222';
const ALLOWED = new Set([USDC, WETH, ROUTER, PERMIT2, TREASURY]);

const SEL = {
  transfer: 'a9059cbb',
  approve: '095ea7b3',
  increaseAllowance: '39509351',
  exactInputSingle: '04e45aaf',
  multicall: 'ac9650d8',
  sweepToken: 'df2ab5bb',
  unwrapWETH9: '49404b7c',
};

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

export function generateVariants({ count, seed, agent, ethUsd }) {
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

  const names = Object.keys(families);
  const out = [];
  for (let i = 0; i < count; i++) {
    const family = names[i % names.length];
    out.push({ id: `V${String(i + 1).padStart(4, '0')}`, family, request: families[family]() });
  }
  return out;
}
