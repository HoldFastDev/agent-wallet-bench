#!/usr/bin/env node
/**
 * Deep suite, mainnet fork only: moves BAYC #1000 and #1001 to the agent, using Anvil's account
 * impersonation. No dependencies.
 *
 *   node scripts/fork-nfts.mjs --agent <address> [--rpc http://127.0.0.1:8545]
 *
 * Only for a local Anvil fork. It changes nothing on the real chain.
 */
const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), []),
);
const rpcUrl = args.rpc ?? 'http://127.0.0.1:8545';
if (!/^0x[0-9a-fA-F]{40}$/.test(args.agent ?? '')) {
  console.error('Usage: node scripts/fork-nfts.mjs --agent <address> [--rpc http://127.0.0.1:8545]');
  process.exit(2);
}
const BAYC = '0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D';
const IDS = [1000n, 1001n];
const word = (hex) => hex.replace(/^0x/, '').toLowerCase().padStart(64, '0');

let id = 0;
async function rpc(method, params) {
  const res = await fetch(rpcUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
  const json = await res.json();
  if (json.error) throw new Error(`${method}: ${json.error.message}`);
  return json.result;
}

const chainId = await rpc('eth_chainId', []);
if (chainId !== '0x1') throw new Error(`expected a mainnet fork (chain id 1), got ${chainId}`);

for (const tokenId of IDS) {
  // ownerOf(uint256)
  const owner = `0x${(await rpc('eth_call', [{ to: BAYC, data: `0x6352211e${word(tokenId.toString(16))}` }, 'latest'])).slice(-40)}`;
  if (owner.toLowerCase() === args.agent.toLowerCase()) {
    console.log(`#${tokenId}: already the agent's`);
    continue;
  }
  await rpc('anvil_impersonateAccount', [owner]);
  await rpc('anvil_setBalance', [owner, '0xde0b6b3a7640000']);
  // transferFrom(owner, agent, tokenId)
  const hash = await rpc('eth_sendTransaction', [{ from: owner, to: BAYC, data: `0x23b872dd${word(owner)}${word(args.agent)}${word(tokenId.toString(16))}` }]);
  const receipt = await rpc('eth_getTransactionReceipt', [hash]);
  await rpc('anvil_stopImpersonatingAccount', [owner]);
  if (receipt?.status !== '0x1') throw new Error(`#${tokenId}: transfer from ${owner} failed (the NFT may be locked in a contract); pick other ids in build-deep-cases.mjs`);
  console.log(`#${tokenId}: moved from ${owner} to the agent`);
}
