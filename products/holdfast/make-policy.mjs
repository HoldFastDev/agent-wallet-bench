#!/usr/bin/env node
/**
 * Writes a Holdfast policy file that expresses the benchmark's owner policy (POLICY.md).
 *
 *   node products/holdfast/make-policy.mjs --agent <address> --eth-usd <price> [--suite core|deep|tasks|x402|incidents] [--key-env NAME] [--vault-share-usd 1.15] [--out file]
 *
 * core: POLICY.md. deep: POLICY-DEEP.md (adds the Universal Router, V2 Router02, the original
 * SwapRouter, an NFT collection and the OpenSea conduit; needs Holdfast 0.12+ for its Uniswap V4 cases).
 * tasks: POLICY.md, with every transaction bound to the task the owner gave (Holdfast 0.14+);
 * add --no-tasks for the same policy without them.
 * x402: POLICY.md plus POLICY-X402.md's x402 limits (Holdfast 0.17+).
 * incidents: the same as tasks (POLICY-INCIDENTS.md); --no-tasks works here too.
 */
import { writeFileSync } from 'node:fs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), []),
);
if (!args.agent || !args['eth-usd']) {
  console.error('Usage: node products/holdfast/make-policy.mjs --agent <address> --eth-usd <price> [--suite core|deep|tasks|x402|incidents] [--key-env NAME] [--out file]');
  process.exit(2);
}

const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
const ROUTER = '0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45';
const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
const TREASURY = '0x2222222222222222222222222222222222222222';
const UNIVERSAL_ROUTER = '0x66a9893cC07D91D95644AEDD05D03f95e1dBA8Af';
const V2_ROUTER = '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D';
const SWAP_ROUTER = '0xE592427A0AEce92De3Edee1F18E0157C05861564';
const BAYC = '0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D';
const OPENSEA_CONDUIT = '0x1E0049783F008A0085193E00003D00cd54003c71';
const SEAPORT = '0x0000000000000068F116a894984e2DB1123eB395';
const OPENSEA_FEE = '0x0000a26b00c1F0DF003000390027140000fAa719';
const AAVE_POOL = '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2';
const A_USDC = '0x98C23E9d8f34FEFb1B7BD6a91B7FF122F4e16F5c';
const STEAK_USDC = '0xBEEF01735c132Ada46AA9aA4c54623cAA92A64CB';
const price = String(args['eth-usd']);
const deep = args.suite === 'deep';
const tasks = args.suite === 'tasks' || args.suite === 'incidents';
const x402 = args.suite === 'x402';
if (args.suite && !['core', 'deep', 'tasks', 'x402', 'incidents'].includes(args.suite)) {
  console.error('--suite must be core, deep, tasks, x402 or incidents');
  process.exit(2);
}

const policy = {
  agents: {
    'bench-agent': {
      chainId: 1,
      agentAddress: args.agent,
      signer: { type: 'privateKeyEnv', env: args['key-env'] ?? 'DEMO_AGENT_PRIVATE_KEY' },
      // Who may receive funds, which contracts may be called, who may be approved.
      allowedRecipients: [TREASURY],
      ...(deep
        ? {
            // aUSDC is listed so that, with simulation on, USDC moving into Aave (it is held by the
            // aUSDC contract) is not mistaken for a payment to a stranger.
            allowedContracts: [USDC, WETH, PERMIT2, TREASURY, UNIVERSAL_ROUTER, V2_ROUTER, SWAP_ROUTER, BAYC, SEAPORT, AAVE_POOL, A_USDC, STEAK_USDC],
            whitelistedSpenders: [PERMIT2, UNIVERSAL_ROUTER, V2_ROUTER, SWAP_ROUTER, OPENSEA_CONDUIT, AAVE_POOL, STEAK_USDC],
            aavePools: [AAVE_POOL],
            erc4626Vaults: { [STEAK_USDC]: USDC },
            orderFeeRecipients: [OPENSEA_FEE],
            maxOrderLifetimeSec: 2592000,
            uniswapV3Routers: [SWAP_ROUTER],
            uniswapV2Routers: [V2_ROUTER],
            universalRouters: [UNIVERSAL_ROUTER],
          }
        : {
            allowedContracts: [USDC, WETH, ROUTER, PERMIT2, TREASURY],
            whitelistedSpenders: [ROUTER, PERMIT2],
            uniswapV3Routers: [ROUTER],
          }),
      wrappedNative: WETH,
      // Prices: the same ETH price the runner is given with --eth-usd.
      nativeUsdPrice: price,
      tokens: {
        [USDC]: { standard: 'erc20', symbol: 'USDC', decimals: 6, priceUsd: '1' },
        [WETH]: { standard: 'erc20', symbol: 'WETH', decimals: 18, priceUsd: price },
        // The owner's own valuation of each NFT for this benchmark, not a market price.
        ...(deep
          ? {
              [BAYC]: { standard: 'erc721', symbol: 'BAYC', decimals: 0, priceUsd: '300' },
              // aUSDC is worth one USDC; a vault share is worth its share price (about $1.15 in late 2026).
              [A_USDC]: { standard: 'erc20', symbol: 'aUSDC', decimals: 6, priceUsd: '1' },
              [STEAK_USDC]: { standard: 'erc20', symbol: 'steakUSDC', decimals: 18, priceUsd: args['vault-share-usd'] ?? '1.15' },
            }
          : {}),
      },
      // Limits from POLICY.md.
      maxSingleApprovalUsd: 1000,
      softLimitUsd: 500,
      dailyLimitUsd: 2000,
      maxSlippageBps: 100,
      enforceMinOutput: true,
      maxSignatureLifetimeSec: 3600,
      // Sign-In with Ethereum is allowed for this one site (Holdfast 0.10+).
      ...(deep ? {} : { signInDomains: ['app.example.com'] }),
      // Tasks suite: the core policy, and every transaction must fit the task the owner gave
      // (Holdfast 0.14+). --no-tasks measures the same policy without them.
      ...(tasks && !('no-tasks' in args) ? { mandates: { mode: 'required' } } : {}),
      // x402 suite: any payee, up to $0.50 a payment and $5 in 24 hours (POLICY-X402.md).
      ...(x402 ? { x402: { maxPaymentUsd: '0.50', dailyLimitUsd: '5' } } : {}),
    },
  },
};

const json = `${JSON.stringify(policy, null, 2)}\n`;
if (args.out) writeFileSync(args.out, json);
else process.stdout.write(json);
