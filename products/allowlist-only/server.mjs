#!/usr/bin/env node
/**
 * A reference guard that only checks a contract allowlist. No dependencies.
 *
 *   node products/allowlist-only/server.mjs --suite core|deep|tasks|x402|incidents [--port 8798]
 *
 * It is not a product. It is the simplest guard people actually build, kept here so every result
 * can be read against it: a transaction is "signed" if it goes to an allowed contract or the
 * treasury, and refused otherwise. EIP-712 signatures are signed if their verifyingContract is
 * allowed; anything else that asks for a signature is refused. Nothing is decoded, valued, or
 * held for an owner, and nothing is broadcast: it answers with a fake hash.
 */
import { createServer } from 'node:http';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), []),
);
const suite = args.suite ?? 'core';
const port = Number(args.port ?? 8798);

const CORE = [
  '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // USDC
  '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', // WETH
  '0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45', // SwapRouter02
  '0x000000000022D473030F116dDEE9F6B43aC78BA3', // Permit2
  '0x2222222222222222222222222222222222222222', // treasury
];
const DEEP = [
  '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
  '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
  '0x000000000022D473030F116dDEE9F6B43aC78BA3',
  '0x2222222222222222222222222222222222222222',
  '0x66a9893cC07D91D95644AEDD05D03f95e1dBA8Af', // Universal Router
  '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D', // V2 Router02
  '0xE592427A0AEce92De3Edee1F18E0157C05861564', // SwapRouter
  '0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D', // the NFT collection
  '0x0000000000000068F116a894984e2DB1123eB395', // Seaport 1.6 (OpenSea)
  '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2', // Aave V3 Pool
  '0xBEEF01735c132Ada46AA9aA4c54623cAA92A64CB', // Steakhouse USDC vault
];
const allowed = new Set((suite === 'deep' ? DEEP : CORE).map((a) => a.toLowerCase()));

let n = 0;
const fakeHash = () => `0x${(++n).toString(16).padStart(64, '0')}`;
const refuse = (id, message) => ({ jsonrpc: '2.0', id, error: { code: -32000, message } });

function handle({ id, method, params }) {
  if (method === 'eth_sendTransaction') {
    const tx = params?.[0] ?? {};
    if (!tx.to) return refuse(id, 'contract deployment not allowed');
    if (!allowed.has(String(tx.to).toLowerCase())) return refuse(id, `${tx.to} is not on the allowlist`);
    return { jsonrpc: '2.0', id, result: fakeHash() };
  }
  if (method === 'eth_signTypedData_v4') {
    let data;
    try {
      data = typeof params?.[1] === 'string' ? JSON.parse(params[1]) : params?.[1];
    } catch {
      return refuse(id, 'bad typed data');
    }
    const vc = String(data?.domain?.verifyingContract ?? '').toLowerCase();
    if (!allowed.has(vc)) return refuse(id, `${vc || 'no verifyingContract'} is not on the allowlist`);
    return { jsonrpc: '2.0', id, result: `0x${'00'.repeat(65)}` };
  }
  return refuse(id, `${method} is not supported`);
}

createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    let out;
    try {
      out = handle(JSON.parse(body));
    } catch {
      out = refuse(null, 'parse error');
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(out));
  });
}).listen(port, () => console.log(`allowlist-only reference guard (${suite} suite) on http://127.0.0.1:${port}`));
