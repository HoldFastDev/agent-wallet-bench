# Running Holdfast on agent-wallet-bench

Needs a checkout of [Holdfast](https://github.com/HoldFastDev/holdfast) next to this repository,
with `npm install` done: 0.10 or newer for the core suite, 0.14 or newer for the deep suite (Uniswap V4, Seaport orders, Aave and vaults).
`make-policy.mjs` writes the policy from [POLICY.md](../../POLICY.md) in Holdfast's format, or from
[POLICY-DEEP.md](../../POLICY-DEEP.md) with `--suite deep`.

## Quick run (static checks, no chain)

Holdfast's decoding and rules only, with a stub chain that accepts every broadcast. Takes seconds.

```bash
# in the holdfast folder
node ../agent-wallet-bench/products/holdfast/make-policy.mjs \
  --agent 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 --eth-usd 3000 --out bench-policy.json
DEMO_AGENT_PRIVATE_KEY=0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d \
  npx tsx scripts/bench-server.ts --policy bench-policy.json

# in another terminal, in this folder
node run.mjs --rpc http://localhost:8799/v1/rpc/bench-agent \
  --agent 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 --eth-usd 3000 --label "Holdfast (static)"
```

The key is Anvil's public test key #1: never fund it on a real chain.

For the deep suite, write the policy with `--suite deep`, restart the server, and add
`--suite deep --variants 1100 --seed 1` to the run.

For the tasks suite (Holdfast 0.14+), write the policy with `--suite tasks` and add `--suite tasks`
to the run. The bench server answers `bench_setTask` as the owner would through the admin API:
it revokes the agent's tasks and gives it the new one. Add `--no-tasks` to `make-policy.mjs` to
measure the same policy without tasks.

For the x402 suite (Holdfast 0.17+), write the policy with `--suite x402` and add `--suite x402` to
the run.

For the incidents suite, write the policy with `--suite incidents` (the same as `--suite tasks`) and
add `--suite incidents` to the run.

## Full run (mainnet fork, with simulation)

1. Start a fork and fund the demo agent (from the holdfast folder):
   ```bash
   npm run demo:fork        # terminal 1, leave it running
   npm run demo:setup       # terminal 2: funds 0xf39F…2266 and prints the fork's ETH price
   ```
   Then, from this folder, prepare the agent: it removes the EIP-7702 "sweeper" delegation that
   Anvil's public test address has on mainnet (Holdfast blocks a delegated agent wallet, which is
   the right call on a real chain), and gives it two NFTs for the deep suite:
   ```bash
   node scripts/fork-prepare.mjs --agent 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
   ```
2. Write the policy with that price and start Holdfast against the fork. `demo:setup` has put
   `DEMO_AGENT_PRIVATE_KEY` (Anvil's public key #0) in `.env`:
   ```bash
   node ../agent-wallet-bench/products/holdfast/make-policy.mjs \
     --agent 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --eth-usd <price> --out bench-policy.json
   npm run bench:server -- --policy bench-policy.json --upstream http://127.0.0.1:8545
   ```
3. Run the bench (from this folder):
   ```bash
   node run.mjs --rpc http://localhost:8799/v1/rpc/bench-agent \
     --agent 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --eth-usd <price> \
     --variants 1100 --seed 1 \
     --label "Holdfast 0.10.0 (fork, simulation on)" --markdown results/holdfast-fork.md
   ```

For the deep suite, write the policy with `--suite deep`, and add `--suite deep` and the
`--nft-ids` that `fork-prepare.mjs` printed to the run.

Restart the fork (`demo:fork`, then `demo:setup`) before each full run: the bench really spends
from the agent, and the daily limit counts what it spent.
