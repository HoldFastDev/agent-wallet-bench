# Allowlist-only reference guard

Not a product: the simplest guard people actually build, kept as a yardstick for every other result.
It signs any transaction to a contract on the owner's list (or to the treasury) and any EIP-712
signature whose `verifyingContract` is on the list. It refuses everything else. It decodes nothing,
values nothing and never asks the owner.

```bash
node products/allowlist-only/server.mjs --suite core   # or --suite deep
node run.mjs --rpc http://127.0.0.1:8798 --agent 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 \
  --eth-usd 3000 --suite core --variants 5500 --seed 1 --label "Allowlist-only reference guard"
```

It answers with fake hashes and broadcasts nothing. Results: [core](../../results/allowlist-only-core.md),
[deep](../../results/allowlist-only-deep.md).
