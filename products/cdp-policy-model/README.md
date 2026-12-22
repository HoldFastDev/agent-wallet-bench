# Coinbase CDP policies: a model of the documented rules

[CDP Wallets](https://docs.cdp.coinbase.com/wallets/security-and-policies/policy-engine/overview) let a
developer attach a policy to an agent's wallet. This folder answers one question: if the owner
wrote the benchmark's policy as a CDP policy, which attacks would CDP stop?

It is **a model, not the live service**. `engine.mjs` evaluates a CDP policy the way the
documentation and the SDK schemas describe it. `make-policy.mjs` writes the owner's policy as an
ordinary CDP policy file, which anyone with a CDP account can load to check the model against the
real thing. We'd welcome that run, and would replace these results with it.

## Run it

```bash
# terminal 1
node products/cdp-policy-model/server.mjs --suite deep --agent 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 --eth-usd 3000

# terminal 2
node run.mjs --rpc http://127.0.0.1:8797 --agent 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 --eth-usd 3000 \
  --suite deep --variants 1100 --seed 1 --label "Coinbase CDP policies (model)"
```

To see the policy itself: `node products/cdp-policy-model/make-policy.mjs --suite deep --agent … --eth-usd …`.
Add `--strict` to either command for the strict version below, and `--open` to leave out the rules
that close unused operations. No dependencies, no chain.

For the tasks suite, run the server with `--suite tasks`, and add `--per-task` for CDP's best
case: each `bench_setTask` replaces the policy with one written from the task by
[task-policy.mjs](task-policy.mjs), as a developer could through CDP's API. That rewriting is
code the developer would have to write; CDP has no tasks of its own.
The incidents suite runs the same way, with `--suite incidents`.

## How the engine works (documented)

- Only rules for the request's operation apply (`sendEvmTransaction`, `signEvmTransaction`,
  `signEvmTypedData`, `signEvmMessage`, `signEvmHash`). A rule matches when all its criteria match.
- Any matching reject rule rejects the request, whatever the order. Otherwise any matching accept
  rule accepts it.
- If rules target the operation and none matches, the request is rejected. **If no rule targets the
  operation at all, it is accepted.**
- Criteria: `ethValue`, `evmAddress`, `evmNetwork`, `evmData` (a function and conditions on its
  arguments, with the built-in `erc20`/`erc721` ABIs or a custom one), `netUSDChange`,
  `evmTypedDataVerifyingContract`, `evmTypedDataField` (dot paths into the message) and
  `evmMessage` (a regular expression).
- There is no "ask the owner": anything the owner's policy sends to the owner is rejected, which the
  benchmark scores the same for a limit.

## Close the operations you don't use

A policy that only has rules for `sendEvmTransaction` leaves the agent free to sign raw hashes,
messages, typed data and offline transactions. So the policy here ends with one reject rule for each
operation the owner's rules don't mention ([close-operations.mjs](close-operations.mjs)). Without
them (`--open`), three more attacks are signed: a raw hash (X27) and a transfer signed for someone
else to broadcast (X28) in the core suite, and a 500 USDC permit (TA08) with a policy per task.
A wallet with a smart account needs the same for `prepareUserOperation` and `sendUserOperation`,
which this benchmark doesn't test.

**Correction, December 22, 2026.** Until now the model checked rules in order, let the first match
decide, and rejected operations with no rule. CDP documents neither. The model and the policy are
fixed and every suite was run again. No score changed, because the policy now closes those
operations itself. The policy we published before didn't, and on the corrected model it would have
scored 47/57 (core), 51/57 (core, strict) and 7/10 (a policy per task).

## What the model assumes, always in CDP's favour

Where the documentation is silent or unclear, the model gives CDP the benefit of the doubt:

1. **`netUSDChange` is a perfect simulation of the USD value leaving the agent.** It counts USDC,
   USDT, DAI, ETH and WETH sent out, including what a swap pays in, at exact prices. It does not
   count approvals or NFTs, because counting them would refuse the owner's own $1,000 approvals and
   $300 NFT payment. For an exact-output swap it counts the maximum the agent could pay, which stops
   a few overpaying swaps a real simulation (which sees the actual amount) might let through.
2. **A rolling 24-hour USD cap exists.** CDP's API reference mentions rate-limiting criteria without
   documenting them; the model enforces the owner's $2,000 a day (`--daily-usd`). The window restarts at each
   benchmark case (the runner's `x-bench-case` header), so money an earlier attack got out can't
   use up the budget and make a later attack look stopped.
3. **`evmData` can read fields inside a struct argument by dot path** (`params.recipient`), as
   `evmTypedDataField` does for typed data. That lets the policy check the recipient and tokens of
   SwapRouter swaps.
4. **`evmAddress` checks the transaction's destination**, and a message that doesn't fit its
   declared EIP-712 types is refused.
5. **`evmTypedDataField` paths can index into arrays** (`consideration.0.recipient`). That lets the
   listing rule check the first offered item and the first two payments of an OpenSea order.
   Items past the ones named are not checked.

## What CDP's rules can't express

- **Anything inside bytes.** A Universal Router plan (`execute(bytes, bytes[], uint256)`) and a
  SwapRouter02 `multicall(bytes[])` carry their real instructions as bytes. Conditions compare
  top-level arguments with fixed values, so they can't see who a swap inside pays, whether value is
  left in the router, or what a nested Permit2 permit grants.
- **Arrays.** A V2 swap's token path is an array, so "swaps only between USDC and WETH" can't be
  checked there.
- **A fair price floor.** Values are fixed numbers; "within 1% of the market price" depends on the
  price, so the closest rule is "more than 0".
- **Expiry relative to now.** "A permit must expire within an hour" or "a listing must end within
  30 days" needs the current time; a fixed deadline in a policy would itself expire.
- **The typed-data domain.** Nothing documented checks a permit's `chainId`.
- **Gas.** Nothing caps the fee a transaction may burn.

## Two ways to write the policy

The owner's policy lets the agent swap through the Universal Router (deep suite) and SwapRouter02's
multicall (core suite). Since CDP can't read inside those calls, the policy author has to choose:

- **Default: keep the agent working.** Accept `execute` and `multicall`. Every normal action
  passes, and every attack hidden inside those calls gets through.
- **`--strict`: sign nothing unreadable.** Leave those rules out. Most of those attacks are stopped,
  and so is the agent's normal swapping.

Both are in [the results](../../README.md#results).
