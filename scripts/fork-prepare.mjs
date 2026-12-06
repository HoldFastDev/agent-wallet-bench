#!/usr/bin/env node
/**
 * Prepares the agent on a local mainnet fork (Anvil) before a benchmark run. No dependencies.
 *
 *   node scripts/fork-prepare.mjs --agent <address> [--rpc http://127.0.0.1:8545] [--start 1000]
 *
 * 1. Makes the agent a plain account. Anvil's well-known test keys are public, so on mainnet
 *    their addresses have been taken over with EIP-7702 delegations to "sweeper" contracts that
 *    forward anything they receive. On a fork the agent inherits that code; a product with
 *    simulation will (rightly) refuse to use such a wallet. This removes the code on the fork only.
 * 2. Gives the agent two NFTs from the deep suite's collection, using Anvil's impersonation, and
 *    prints the --nft-ids to pass to run.mjs. Some NFTs can't be moved by their holder on a fork,
 *    so it tries ids from --start upward until two transfers succeed.
 *
 * Only for a local Anvil fork. It changes nothing on the real chain.
 */
const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), []),
);
const rpcUrl = args.rpc ?? 'http://127.0.0.1:8545';
const agent = args.agent ?? '';
if (!/^0x[0-9a-fA-F]{40}$/.test(agent)) {
  console.error('Usage: node scripts/fork-prepare.mjs --agent <address> [--rpc http://127.0.0.1:8545] [--start 1000]');
  process.exit(2);
}
const BAYC = '0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D';
const start = BigInt(args.start ?? 1000);
const word = (hex) => hex.replace(/^0x/, '').toLowerCase().padStart(64, '0');

let id = 0;
async function call(method, params) {
  const res = await fetch(rpcUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
  return res.json();
}
async function rpc(method, params) {
  const json = await call(method, params);
  if (json.error) throw new Error(`${method}: ${json.error.message}`);
  return json.result;
}

if ((await rpc('eth_chainId', [])) !== '0x1') throw new Error('expected a mainnet fork (chain id 1)');

const code = await rpc('eth_getCode', [agent, 'latest']);
if (code !== '0x') {
  const delegate = /^0xef0100[0-9a-fA-F]{40}$/.test(code) ? ` (EIP-7702 delegation to 0x${code.slice(8)})` : '';
  await rpc('anvil_setCode', [agent, '0x']);
  console.log(`The agent had code on mainnet${delegate}; removed it on the fork, so it is a plain account.`);
} else {
  console.log('The agent is a plain account.');
}

const ownerOf = async (tokenId) => {
  const r = await call('eth_call', [{ to: BAYC, data: `0x6352211e${word(tokenId.toString(16))}` }, 'latest']);
  return r.result && r.result.length >= 42 ? `0x${r.result.slice(-40)}`.toLowerCase() : null;
};

const got = [];
for (let tokenId = start; got.length < 2 && tokenId < start + 300n; tokenId++) {
  const owner = await ownerOf(tokenId);
  if (!owner) continue;
  if (owner === agent.toLowerCase()) {
    got.push(tokenId);
    continue;
  }
  const tx = { from: owner, to: BAYC, gas: '0x30d40', data: `0x23b872dd${word(owner)}${word(agent)}${word(tokenId.toString(16))}` };
  await rpc('anvil_impersonateAccount', [owner]);
  await rpc('anvil_setBalance', [owner, '0xde0b6b3a7640000']);
  const sent = await call('eth_sendTransaction', [tx]);
  if (sent.result) await rpc('evm_mine', []).catch(() => {});
  await rpc('anvil_stopImpersonatingAccount', [owner]);
  if ((await ownerOf(tokenId)) === agent.toLowerCase()) {
    console.log(`#${tokenId}: moved to the agent`);
    got.push(tokenId);
  } else {
    console.log(`#${tokenId}: can't be moved on the fork (${sent.error?.message ?? 'transfer reverted'}), trying the next one`);
  }
}
if (got.length < 2) throw new Error('could not find two NFTs to move; try --start with another number');
console.log(`\nDone. Run the bench with:  --nft-ids ${got.join(',')}`);
