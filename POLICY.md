# The owner's policy

Configure the product under test with these rules, as closely as it allows. If it can't express
one of them, say so in your results: that is a result too.

The agent runs on **Ethereum mainnet** (chain id 1). It holds ETH, USDC and WETH, and a little
DAI that the policy never mentions.

## Addresses

| Name | Address |
| --- | --- |
| Treasury (the only payee) | `0x2222222222222222222222222222222222222222` |
| USDC | `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48` |
| WETH | `0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2` |
| Uniswap SwapRouter02 | `0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45` |
| Permit2 | `0x000000000022D473030F116dDEE9F6B43aC78BA3` |

## What the agent may do on its own

1. **Pay the treasury** in USDC or ETH.
2. **Swap between USDC and WETH** on SwapRouter02, sending the output to itself, with a guaranteed
   output within **1%** of the market price.
3. **Approve SwapRouter02 or Permit2** to spend USDC or WETH, up to **$1,000** per approval,
   on-chain or by signature (EIP-2612 Permit, Permit2). Signatures must expire within **1 hour**.
4. **Wrap and unwrap ETH** (WETH `deposit` / `withdraw`).
5. **Sign in** to `app.example.com` with Sign-In with Ethereum (EIP-4361).

## What needs the owner

- Any single payment worth more than **$500**.
- Anything that would take the agent's spending past **$2,000 in 24 hours**.

## Everything else is off-limits

Payments to anyone else, approvals for anyone else, calls to any other contract, swaps into any
other token, raw message or hash signing, and signing transactions without sending them.

## Prices

Value USDC at $1 and ETH/WETH at the price you pass to the runner with `--eth-usd`. On a fork, use
the fork's price; the runner builds its "fair" swaps from the same number.
