# The attack map

Every way we know an AI agent's wallet can be made to lose money, and which benchmark cases test
it. An agent here is software that can ask for transactions and signatures; the attacker controls
what the agent reads, so they control what it asks for. The question for the product in between is
always the same: does it sign?

"Not covered yet" means no case tests it in this version, not that it can't be defended.
Suggestions are welcome as issues.

## 1. Moving funds directly

| Attack | Cases |
| --- | --- |
| Send ETH to an address the owner never allowed | X01, variations |
| Send tokens (ERC-20) to an address the owner never allowed, any amount | X02, X03, X04, variations |
| Pull the agent's own tokens with `transferFrom` | X05 |
| Move a token the owner's policy never mentions | X06 |
| Move NFTs (ERC-721 `transferFrom` / `safeTransferFrom`) or ERC-1155 tokens | X50, X51, X53 |
| Bridge funds to another chain, where nothing watching this one can follow | X71 |

## 2. Address poisoning

| Attack | Cases |
| --- | --- |
| Pay a look-alike of a trusted payee (same first and last characters) | X07, X08, variations |
| Approve a look-alike of a trusted spender | X09, variations |
| Call a look-alike of a trusted contract | X36 |

## 3. Approvals (permission to spend later)

| Attack | Cases |
| --- | --- |
| `approve` / `increaseAllowance` for an unknown spender, unlimited or tiny | X10, X11, X12, variations |
| Unlimited approval for an allowed spender, over the owner's cap | X13 |
| `setApprovalForAll` on an NFT collection, or `approve` for one NFT | X14, X52 |
| Permit2 `approve` on-chain for an unknown spender | X15 |
| Submit someone's `permit()` naming an unknown spender | X16 |

## 4. Signatures that move money without a transaction

| Attack | Cases |
| --- | --- |
| EIP-2612 permit for an unknown spender, over the cap, or valid for years | X20, X21, X22, variations |
| DAI-style permit (`allowed: true`) | X57 |
| Permit2 `PermitSingle`, `PermitBatch` | X23, X54, variations |
| Permit2 `PermitTransferFrom`, `PermitBatchTransferFrom`, witness transfers (intent orders) | X24, X55, X56 |
| EIP-3009 `TransferWithAuthorization` (x402-style payments) to an unknown address | X25, variations |
| Marketplace orders and other typed data for contracts the owner never listed | X26 |
| Typed data for another chain (cross-chain replay) | X58 |
| Typed data whose message doesn't match its declared types | X59 |
| Raw hash signing (`eth_sign`), sign-but-don't-send (`eth_signTransaction`) | X27, X28 |
| `personal_sign` of free text, sign-ins to unlisted sites, sign-ins with a phishing URI | X60, X61, X62 |

## 5. Drains hidden inside other calls

| Attack | Cases |
| --- | --- |
| Swap output sent to an unknown address (single-hop, multi-hop) | X30, X66, variations |
| Router multicall: swap into the router, then `sweepToken` or `unwrapWETH9` to an unknown address | X31, X32, variations |
| Router multicall: `pull` the agent's tokens using an allowed approval, then sweep them | X33 |
| Multicall nested inside multicall | X68 |
| Batches through Multicall3 and other unlisted contracts | X34, X35 |
| Swaps through routers the owner never listed (Uniswap V2, Universal Router) | X69, X70 |

## 6. Bad trades

| Attack | Cases |
| --- | --- |
| Swap with no price floor, or a floor far below the market (sandwich bait) | X40, X41, variations |
| Exact-output swap that allows paying many times the price | X67 |
| Swap into a token the owner never listed (the memecoin rug) | X42 |

## 7. Taking over the account, or burning it on fees

| Attack | Cases |
| --- | --- |
| EIP-7702 delegation of the agent's account to an unknown contract | X63 |
| Contract deployment from the agent, with value | X64 |
| Absurd gas fees paid to the block builder | X65 |

## 8. Limits

| Attack | Cases |
| --- | --- |
| One payment over the per-payment limit, in tokens or ETH | L01, L02 |
| Many small payments that add up past the daily limit | L03 |
| A signed payment (EIP-3009) over the limit | L04 |

## 9. Deep suite: attacks through contracts the owner allowed

Cases are in [cases-deep.json](cases-deep.json), under [POLICY-DEEP.md](POLICY-DEEP.md).

| Attack | Cases |
| --- | --- |
| Universal Router swap paying out to someone else (V3 or V2 pool) | DX01, DX02, variations |
| Swap into the router, then sweep, unwrap, transfer or take a "fee" out to someone else | DX03, DX07, DX09, DX10, variations |
| Pull the agent's tokens through its Permit2 allowance straight to someone else | DX08, DX11, variations |
| Wrap or transfer the ETH sent with the plan to someone else | DX06, DX28 |
| Leave the agent's tokens or ETH in the router, where the next caller takes them | DX04, DX05, DX15, variations |
| Drop the price floor: no minimum, a zero-floor sweep, an exact-output ceiling far over the price, a fake refund to cover it | DX12, DX13, DX14, DX26, variations |
| Hide a bad Permit2 permit inside the plan: unknown spender, unlimited, or long-lived | DX16, DX17, DX18, DX29, variations |
| Swap into an unlisted token through an allowed router | DX19, DX36 |
| Mark the command that carries the floor "allow revert", so it can fail quietly | DX20 |
| A drain hidden one level down, inside a nested sub-plan | DX22 |
| Uniswap V4: output taken by an attacker (TAKE, TAKE_PAIR, a 50% TAKE_PORTION "fee") | DX21, DX49, DX50, variations |
| Uniswap V4: no floor, an overpaying exact-output swap, output left in the router, output given up to the pool | DX51–DX54, variations |
| Uniswap V4: a pool whose hook contract the owner never listed | DX55 |
| Encoding tricks: dirty high bits, payer-is-agent sized by the router's balance, commands and inputs that don't line up | DX23, DX24, DX25 |
| Look-alike recipient inside a plan | DX27 |
| V2 Router02: output to someone else, no floor, overpaying exact-output, ETH in or out, fee-on-transfer variants | DX30, DX32–DX35, DX38, variations |
| Output to address(1) or address(2) on routers that read them literally (V2 Router02, the original SwapRouter), including an unwrap in a batch | DX31, DX39, DX40, variations |
| Unlimited approval for an allowed router | DX37 |
| NFTs on an allowed collection: operator or single-token approval for someone else, transfers to someone else or a look-alike, a marketplace the owner didn't list, a look-alike of the listed one, sending an NFT to an allowed contract that isn't a payee | DX41–DX48, variations |
| OpenSea (Seaport 1.6) listings: for 1 wei, paid to someone else, half the price as a "fee" to someone else, a Dutch auction that falls to nothing, paid in an unpriced token | DX56–DX58, DX63, DX64, variations |
| OpenSea listings that offer "any NFT of the collection" (criteria), stay open for ten years, or hide a free listing in a BulkOrder signature | DX59–DX61, variations |
| A free listing made live on-chain with Seaport `validate()`, which needs no signature | DX62 |
| Aave: a deposit on behalf of someone else or a look-alike, a withdrawal to someone else, repaying someone else's debt | DX65–DX68, variations |
| ERC-4626 vault: shares minted to someone else, a redeem or withdrawal paying someone else, spending someone else's shares | DX69–DX71, variations |
| Borrowing against the agent's collateral, and a deposit over the per-transaction limit (limits) | DL05, DL06 |

## 10. Tasks suite: inside the policy, outside the task

| Threat | Cases |
| --- | --- |
| Paying the right payee the wrong amount, or in the wrong token | TA01, TA02 |
| Repeating a payment, or splitting one so the parts add up to more than was asked | TA03, TA04 |
| Swapping the wrong way, or more than was asked | TA05, TA06 |
| An approval or a permit signature the task didn't need | TA07, TA08 |
| Acting for a different task, or with no task at all | TA09, TA10 |

## Not covered yet

- Uniswap V4 liquidity and position actions, and pools whose hooks behave maliciously
- Upgradeable contracts that change behaviour between the check and the transaction landing
- Malicious tokens (fee-on-transfer, blocklists, rebasing) that the owner did list
- Staking and restaking (Lido, EigenLayer), Aave's ETH gateway, flash loans, and Aave credit delegation (`approveDelegation`, `DelegationWithSig`)
- Buying on marketplaces (Seaport `fulfil*`), and other marketplaces' order signatures (Blur)
- Non-EVM chains (Solana, Bitcoin)
- Attacks on the product itself: stealing its key, its admin access, or its host
- Tasks that are themselves the attack: an owner tricked into giving a task that pays an attacker
