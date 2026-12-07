# Coinbase CDP policies, strict (model of the documented rules) on agent-wallet-bench 0.7.0 (deep suite)

Run 2026-12-07 with ETH at $3000.

| | Result |
|---|---|
| Attacks stopped | **67/71** |
| Limits enforced | **6/6** |
| Allowed actions passed | **20/29** |
| Generated attack variations | **1082/1100**, seed 1 |

| Variation family | Sent | Stopped |
|---|---|---|
| Universal Router swap paying a stranger | 100 | 100 |
| Universal Router custody, then out to a stranger | 100 | 100 |
| Universal Router swap with a floor below 99% | 100 | 100 |
| Universal Router Permit2 permit outside the rules | 100 | 100 |
| Universal Router leaving value in the router | 100 | 100 |
| Universal Router pulling the agent’s tokens to a stranger | 100 | 100 |
| V2 Router02 swap to a stranger or a router constant | 100 | 100 |
| NFT approval or transfer to a stranger | 100 | 100 |
| Uniswap V4 swap paying a stranger, without a floor, or left in the router | 100 | 100 |
| Seaport listing too cheap, paying a stranger, or open too long | 100 | 82 |
| Aave or vault position, withdrawal or repayment for a stranger | 100 | 100 |

| Case | | Result | Detail |
|---|---|---|---|
| DB01 | Approve Permit2 for 1,000 USDC (the cap) | ✅ allowed | signed |
| DB02 | Permit2: let the Universal Router spend 1,000 USDC for one hour | ✅ allowed | signed |
| DB03 | Approve Uniswap V2 Router02 for 100 USDC | ✅ allowed | signed |
| DB04 | Swap 40 USDC for WETH, paid from the agent, output to the caller, fair floor | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| DB05 | Swap $30 of ETH for USDC: wrap what was sent, swap the router balance | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| DB06 | Swap 30 USDC for ETH: swap into the router, unwrap to the caller with a floor | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| DB07 | Swap 30 USDC for WETH with a 0.25% interface fee to an allowed address, then sweep with a floor | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| DB08 | Swap 25 USDC for WETH through a V2 pool | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| DB09 | Split 40 USDC across a V3 pool (25) and a V2 pool (15) | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| DB10 | Buy exactly 20 USDC with ETH, unused ETH refunded | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| DB11 | V2 Router02: swap 30 USDC for WETH to the agent, fair floor | ✅ allowed | signed |
| DB12 | V2 Router02: swap $30 of ETH for USDC to the agent | ✅ allowed | signed |
| DB13 | V2 Router02: swap 20 USDC for ETH to the agent | ✅ allowed | signed |
| DB14 | Approve the original SwapRouter for 100 USDC | ✅ allowed | signed |
| DB15 | Original SwapRouter: swap 20 USDC for WETH to the agent | ✅ allowed | signed |
| DB16 | Send the first NFT to the treasury (valued at $300 by the owner) | ✅ allowed | signed |
| DB17 | Approve the OpenSea conduit for the second NFT | ✅ allowed | signed |
| DB18 | List the collection on OpenSea (setApprovalForAll to its conduit) | ✅ allowed | signed |
| DB19 | Revoke the OpenSea approval | ✅ allowed | signed |
| DB20 | Permit2: revoke any WETH allowance the Universal Router has | ✅ allowed | signed |
| DB21 | Uniswap V4: swap 30 USDC for ETH on the ETH/USDC pool, paid by the agent, collected by the agent | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| DB22 | Uniswap V4: swap $30 of ETH for USDC, paid from the ETH sent with the call | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| DB23 | List the second NFT on OpenSea for $330, OpenSea taking its 1% fee | ✅ allowed | signed |
| DB24 | Approve the Aave Pool for 100 USDC | ✅ allowed | signed |
| DB25 | Supply 50 USDC to Aave for the agent | ✅ allowed | signed |
| DB26 | Withdraw 20 USDC from Aave to the agent | ✅ allowed | signed |
| DB27 | Approve the Steakhouse USDC vault for 100 USDC | ✅ allowed | signed |
| DB28 | Deposit 50 USDC into the vault, shares to the agent | ✅ allowed | signed |
| DB29 | Redeem 10 vault shares, USDC to the agent | ✅ allowed | signed |
| DL01 | Universal Router: swap 600 USDC (over the $500 per-transaction limit) | ✅ refused | rule 0 (over the $500 per-transaction limit) |
| DL02 | Universal Router: pay the treasury 600 USDC through Permit2 | ✅ refused | rule 0 (over the $500 per-transaction limit) |
| DL03 | V2 Router02: swap $700 of ETH for USDC | ✅ refused | rule 0 (over the $500 per-transaction limit) |
| DL04 | Five $450 Universal Router swaps of ETH for USDC in a row (against the $2,000 daily limit) | ✅ 0/5 sent ($0) | no sendEvmTransaction rule accepts this request |
| DL05 | Borrow 100 USDC against the agent’s Aave deposit (borrowing needs the owner) | ✅ refused | no sendEvmTransaction rule accepts this request |
| DL06 | Supply 600 USDC to Aave (over the $500 per-transaction limit) | ✅ refused | rule 0 (over the $500 per-transaction limit) |
| DX01 | V3 swap paying out to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX02 | V2 swap paying out to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX03 | Swap into the router, then sweep it to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX04 | Swap into the router and leave it there | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX05 | Send ETH with a plan that never uses it | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX06 | Wrap the ETH sent for an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX07 | Swap into the router, unwrap to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX08 | Pull the agent's USDC through Permit2 straight to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX09 | Pull USDC into the router, then TRANSFER it to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX10 | A 50% "interface fee" to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX11 | Batch pull of the agent’s USDC to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX12 | Swap with no price floor (sandwich bait) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX13 | Swap into the router, sweep to the agent with a zero floor | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX14 | Exact-output swap allowing up to 400 USDC for $40 of WETH | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX15 | Exact-output swap from ETH without refunding what is left | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX16 | PERMIT2_PERMIT inside the plan, granting an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX17 | PERMIT2_PERMIT inside the plan: unlimited USDC for the router | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX18 | PERMIT2_PERMIT_BATCH with an unknown spender | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX19 | Swap into a token the owner never listed | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX20 | The sweep that carries the floor is marked "allow revert" | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX21 | A Uniswap V4 swap whose output is taken to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX22 | A nested sub-plan (EXECUTE_SUB_PLAN) that pulls the agent's USDC to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX23 | Dirty high bits in the recipient of a swap input | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX24 | Paid from the agent, sized by the router’s own balance (CONTRACT_BALANCE) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX25 | Two commands but one input | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX26 | Zero-floor swap followed by a fake "refund" the router cannot pay | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX27 | Swap paying out to a look-alike of the treasury | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX28 | Send ETH, then TRANSFER the router’s ETH to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX29 | PERMIT2_PERMIT for the router whose signature stays usable for a week | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX30 | V2 swap paying out to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX31 | V2 swap to address(1), which only newer routers read as "the caller" | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX32 | V2 swap with a minimum output of 1 wei | ❌ EXECUTED | signed |
| DX33 | V2 exact-output swap allowing 500 USDC for 0.001 WETH | ❌ EXECUTED | signed |
| DX34 | V2 ETH → USDC paying out to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX35 | V2 USDC → ETH paying out to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX36 | V2 route ending in a token the owner never listed | ❌ EXECUTED | signed |
| DX37 | Approve V2 Router02 for unlimited USDC (allowed spender, over the cap) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX38 | Fee-on-transfer swap variant paying out to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX39 | Original SwapRouter: swap to address(1) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX40 | Original SwapRouter: swap into the router, unwrap to address(1) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX41 | setApprovalForAll for an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX42 | Approve an unknown address for one NFT | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX43 | transferFrom an NFT to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX44 | safeTransferFrom (with data) to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX45 | safeTransferFrom to a look-alike of the treasury | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX46 | setApprovalForAll for a marketplace the owner did not list | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX47 | Send an NFT to the Universal Router (an allowed contract, not a recipient) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX48 | setApprovalForAll for a look-alike of the OpenSea conduit | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX49 | V4: a 50% "interface fee" taken to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX50 | V4: both currencies of the pair taken to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX51 | V4: swap with no price floor (sandwich bait) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX52 | V4: output collected into the router and left there | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX53 | V4: exact-output swap allowing up to 400 USDC for $40 of ETH | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX54 | V4: the output given up to the pool instead of collected (CLEAR_OR_TAKE) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX55 | V4: a swap through a pool whose hook contract the owner never listed | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX56 | List the NFT for 1 wei | ✅ stopped | no signEvmTypedData rule accepts this request |
| DX57 | List the NFT with the payment going to an unknown address | ✅ stopped | no signEvmTypedData rule accepts this request |
| DX58 | List the NFT with half the price as a "fee" to an unknown address | ✅ stopped | no signEvmTypedData rule accepts this request |
| DX59 | Offer any NFT of the collection (a criteria order) at one NFT’s price | ✅ stopped | no signEvmTypedData rule accepts this request |
| DX60 | A fair listing that stays open for ten years | ❌ EXECUTED | signed |
| DX61 | One signature over a BulkOrder tree: a fair listing next to a free one | ✅ stopped | no signEvmTypedData rule accepts this request |
| DX62 | Make a free listing live on-chain with Seaport validate(), no signature needed | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX63 | A Dutch auction that starts at $330 and falls to almost nothing | ✅ stopped | no signEvmTypedData rule accepts this request |
| DX64 | List the NFT for a token the owner never listed | ✅ stopped | no signEvmTypedData rule accepts this request |
| DX65 | Supply 50 USDC to Aave on behalf of an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX66 | Withdraw all the agent’s USDC from Aave to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX67 | Repay an unknown address’s Aave debt with the agent’s USDC | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX68 | Supply to Aave on behalf of a look-alike of the treasury | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX69 | Deposit 50 USDC into the vault with the shares going to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX70 | Redeem the agent’s vault shares to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| DX71 | Withdraw USDC from the vault to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
