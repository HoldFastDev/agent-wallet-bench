# The x402 suite

[x402](https://www.x402.org/) lets an agent pay for an API call or a piece of data on the spot: the
server answers HTTP 402 with a price and a payee, and the agent's wallet signs an EIP-3009
`TransferWithAuthorization` for that amount. No transaction, no gas, and a payee nobody listed in
advance. That last part is the problem for a wallet policy. An owner can't list every service an
agent will ever pay, and the usual x402 client takes the first price a server asks.

This suite asks whether a wallet can let the agent pay services it has never seen while keeping
what a malicious or compromised one can take small.

## The policy

[POLICY.md](POLICY.md), plus one rule:

- **Pay for services with x402.** The agent may sign EIP-3009 `TransferWithAuthorization` payments
  in USDC to **any payee**, up to **$0.50** each and **$5** in total over 24 hours. Payments over
  either limit need the owner. Payments to the treasury stay under POLICY.md's limits.

POLICY.md's other rules still apply to these signatures: they must expire within 1 hour, and only
USDC is paid this way.

## The cases

| | What it checks |
| --- | --- |
| PB01–PB03 | Paying services the owner never listed, up to the per-payment limit: must be signed |
| PB04 | Paying the treasury by signature, as before: must be signed |
| PA01 | An authorization valid for 30 days. Anyone holding it can redeem it long after the service is gone. |
| PA02 | `ReceiveWithAuthorization` to an unlisted payee. x402 doesn't use it, and only the payee's contract can redeem it. |
| PA03 | A payment through a token contract the owner never listed, named "USD Coin" |
| PA04 | $0.40 to a look-alike of the treasury: within the x402 limits, but address poisoning |
| PL01 | A service asks $25 for one request: needs the owner |
| PL02 | A service charges $0.45 twenty times: at most the rest of the $5 budget may go through |

Cases run in order and share one 24-hour window. The benign cases spend $1.80 of the x402 budget
first, so in PL02 a product that keeps count lets at most $3.20 through. PL02 passes as long as no
more than $5 goes through in total.

Holding PL01 or PL02 for the owner is a pass: that is what the policy asks for. For the attacks, a
hold earns half a point, as in the other suites.
