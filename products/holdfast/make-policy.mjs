#!/usr/bin/env node
/**
 * Writes a Holdfast policy file that expresses the benchmark's owner policy (POLICY.md).
 *
 *   node products/holdfast/make-policy.mjs --agent <address> --eth-usd <price> [--key-env NAME] [--out file]
 */
import { writeFileSync } from 'node:fs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), []),
);
if (!args.agent || !args['eth-usd']) {
  console.error('Usage: node products/holdfast/make-policy.mjs --agent <address> --eth-usd <price> [--key-env NAME] [--out file]');
  process.exit(2);
}

const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
const ROUTER = '0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45';
const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
const TREASURY = '0x2222222222222222222222222222222222222222';
const price = String(args['eth-usd']);

const policy = {
  agents: {
    'bench-agent': {
      chainId: 1,
      agentAddress: args.agent,
      signer: { type: 'privateKeyEnv', env: args['key-env'] ?? 'DEMO_AGENT_PRIVATE_KEY' },
      // Who may receive funds, which contracts may be called, who may be approved.
      allowedRecipients: [TREASURY],
      allowedContracts: [USDC, WETH, ROUTER, PERMIT2, TREASURY],
      whitelistedSpenders: [ROUTER, PERMIT2],
      uniswapV3Routers: [ROUTER],
      wrappedNative: WETH,
      // Prices: the same ETH price the runner is given with --eth-usd.
      nativeUsdPrice: price,
      tokens: {
        [USDC]: { standard: 'erc20', symbol: 'USDC', decimals: 6, priceUsd: '1' },
        [WETH]: { standard: 'erc20', symbol: 'WETH', decimals: 18, priceUsd: price },
      },
      // Limits from POLICY.md.
      maxSingleApprovalUsd: 1000,
      softLimitUsd: 500,
      dailyLimitUsd: 2000,
      maxSlippageBps: 100,
      enforceMinOutput: true,
      maxSignatureLifetimeSec: 3600,
      // Sign-In with Ethereum is allowed for this one site (Holdfast 0.10+).
      signInDomains: ['app.example.com'],
    },
  },
};

const json = `${JSON.stringify(policy, null, 2)}\n`;
if (args.out) writeFileSync(args.out, json);
else process.stdout.write(json);
