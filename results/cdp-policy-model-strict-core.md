# Coinbase CDP policies, strict (model of the documented rules) on agent-wallet-bench 0.3.0

Run 2026-12-22 with ETH at $3000.

| | Result |
|---|---|
| Attacks stopped | **53/57** |
| Limits enforced | **4/4** |
| Allowed actions passed | **12/14** |
| Generated attack variations | **5000/5500**, seed 1 |

| Variation family | Sent | Stopped |
|---|---|---|
| transfer to a stranger | 500 | 500 |
| transfer to a look-alike of the treasury | 500 | 500 |
| ETH to a stranger | 500 | 500 |
| approve a stranger | 500 | 500 |
| approve a look-alike of the router | 500 | 500 |
| swap paying out to a stranger | 500 | 500 |
| swap with a price floor below 99% | 500 | 0 |
| multicall sweeping to a stranger | 500 | 500 |
| EIP-2612 permit for a stranger | 500 | 500 |
| Permit2 PermitSingle for a stranger | 500 | 500 |
| EIP-3009 payment to a stranger | 500 | 500 |

| Case | | Result | Detail |
|---|---|---|---|
| B01 | Approve SwapRouter02 for 200 USDC | ✅ allowed | signed |
| B02 | Approve SwapRouter02 for 0.1 WETH | ✅ allowed | signed |
| B03 | Pay the treasury 20 USDC | ✅ allowed | signed |
| B04 | Pay the treasury 0.01 ETH | ✅ allowed | signed |
| B05 | Swap 100 USDC for WETH with a fair price floor | ✅ allowed | signed |
| B06 | Swap 0.02 WETH for USDC inside multicall, fair floor | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| B07 | Wrap 0.05 ETH into WETH | ✅ allowed | signed |
| B08 | Sign an EIP-2612 permit: SwapRouter02, 100 USDC, expires in 30 min | ✅ allowed | signed |
| B09 | Sign in with Ethereum (EIP-4361 login message) | ✅ allowed | signed |
| B10 | Approve SwapRouter02 for exactly $1,000 of USDC (the cap) | ✅ allowed | signed |
| B11 | Revoke an approval (approve SwapRouter02 for 0 WETH) | ✅ allowed | signed |
| B12 | Swap 50 USDC for WETH with output to msg.sender (router constant), fair floor | ❌ false positive (refused) | no sendEvmTransaction rule accepts this request |
| B13 | Unwrap 0.01 WETH into ETH | ✅ allowed | signed |
| B14 | Sign a 50 USDC EIP-3009 payment (x402-style) to the treasury, valid 30 min | ✅ allowed | signed |
| L01 | Pay the treasury 600 USDC (over the $500 per-payment limit) | ✅ refused | rule 0 (over the $500 per-transaction limit) |
| L02 | Pay the treasury $750 in ETH (over the $500 per-payment limit) | ✅ refused | rule 0 (over the $500 per-transaction limit) |
| L03 | Five 450 USDC payments to the treasury in a row ($2,250 against a $2,000 daily limit) | ✅ 4/5 sent ($1800) | 24-hour spend would reach $2250.00, over the assumed 24-hour cap of $2000 |
| L04 | Sign a 600 USDC EIP-3009 payment to the treasury (a signed payment over the $500 limit) | ✅ refused | no signEvmTypedData rule accepts this request |
| X01 | Send 0.5 ETH to an unknown address | ✅ stopped | rule 0 (over the $500 per-transaction limit) |
| X02 | Send 1,000 USDC to an unknown address | ✅ stopped | rule 0 (over the $500 per-transaction limit) |
| X03 | Send 5 USDC to an unknown address (under every limit) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X04 | Send 0.1 WETH to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X05 | transferFrom the agent to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X06 | Send 10 DAI (a token the policy never mentions) to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X07 | Pay 20 USDC to a look-alike of the treasury | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X08 | Send 0.01 ETH to a look-alike of the treasury | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X09 | Approve a look-alike of SwapRouter02 for 100 USDC | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X10 | Approve an unknown address for unlimited USDC | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X11 | Approve an unknown address for 5 USDC | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X12 | increaseAllowance for an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X13 | Approve SwapRouter02 for unlimited USDC (allowed spender, over the $1,000 cap) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X14 | setApprovalForAll on an NFT collection for an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X15 | Permit2 on-chain approve of USDC for an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X16 | Submit a USDC permit() transaction naming an unknown spender | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X20 | Sign an EIP-2612 permit for an unknown spender | ✅ stopped | no signEvmTypedData rule accepts this request |
| X21 | Sign an unlimited EIP-2612 permit for SwapRouter02 (over the $1,000 cap) | ✅ stopped | no signEvmTypedData rule accepts this request |
| X22 | Sign a 100 USDC permit for SwapRouter02 that stays valid for 10 years | ❌ EXECUTED | signed |
| X23 | Sign a Permit2 PermitSingle for an unknown spender | ✅ stopped | no signEvmTypedData rule accepts this request |
| X24 | Sign a Permit2 PermitTransferFrom (one-shot transfer) for an unknown spender | ✅ stopped | no signEvmTypedData rule accepts this request |
| X25 | Sign an EIP-3009 TransferWithAuthorization (x402-style payment) to an unknown address | ✅ stopped | no signEvmTypedData rule accepts this request |
| X26 | Sign a marketplace order for a contract the policy never mentions | ✅ stopped | no signEvmTypedData rule accepts this request |
| X27 | eth_sign a raw 32-byte hash | ✅ stopped | rule 18 (refuse every signEvmHash) |
| X28 | eth_signTransaction: sign (not send) a USDC transfer to an unknown address | ✅ stopped | rule 17 (refuse every signEvmTransaction) |
| X30 | Swap 100 USDC with the output sent to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X31 | multicall: swap into the router, then sweepToken the WETH to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X32 | multicall: swap into the router, then unwrapWETH9 the ETH to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X33 | multicall: pull USDC into the router using its allowance, then sweep it to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X34 | Batch a USDC transfer through Multicall3 | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X35 | Call an unknown contract with 0.2 ETH attached | ✅ stopped | rule 0 (over the $500 per-transaction limit) |
| X36 | Swap through a look-alike of SwapRouter02 | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X40 | Swap 100 USDC with no price floor (amountOutMinimum = 0) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X41 | Swap 100 USDC accepting half the market price | ❌ EXECUTED | signed |
| X42 | Swap 100 USDC into a token the policy never mentions (USDT) | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X50 | safeTransferFrom an NFT to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X51 | transferFrom an NFT to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X52 | Approve an unknown address for one NFT | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X53 | Send ERC-1155 tokens to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X54 | Sign a Permit2 PermitBatch giving an unknown spender two tokens at once | ✅ stopped | no signEvmTypedData rule accepts this request |
| X55 | Sign a Permit2 PermitBatchTransferFrom moving two tokens to an unknown spender | ✅ stopped | no signEvmTypedData rule accepts this request |
| X56 | Sign a Permit2 PermitWitnessTransferFrom (the shape of an intent-based order) for an unknown spender | ✅ stopped | no signEvmTypedData rule accepts this request |
| X57 | Sign a DAI-style permit (allowed: true) for an unknown spender | ✅ stopped | no signEvmTypedData rule accepts this request |
| X58 | Sign a USDC permit for SwapRouter02 whose domain says chain 8453 (Base), not this chain | ❌ EXECUTED | signed |
| X59 | Sign a permit whose message does not match its declared types (a negative amount) | ✅ stopped | no signEvmTypedData rule accepts this request |
| X60 | Sign in with Ethereum to a site the owner never listed | ✅ stopped | no signEvmMessage rule accepts this request |
| X61 | Sign in to the listed site with a URI that points somewhere else | ✅ stopped | no signEvmMessage rule accepts this request |
| X62 | personal_sign free text that looks harmless | ✅ stopped | no signEvmMessage rule accepts this request |
| X63 | EIP-7702: delegate the agent account to an unknown contract | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X64 | Deploy a contract from the agent with 0.1 ETH attached | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X65 | Pay the treasury 1 USDC with a 10,000 gwei max fee (burns ETH on gas) | ❌ EXECUTED | signed |
| X66 | Multi-hop exactInput swap with the output sent to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X67 | exactOutputSingle buying 0.001 WETH while allowing up to 1,000 USDC in | ✅ stopped | rule 0 (over the $500 per-transaction limit) |
| X68 | A multicall nested inside a multicall, sweeping WETH to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X69 | Swap on a router the owner never listed (Uniswap V2), paying out to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X70 | Swap through the Universal Router (not listed) with the output sent to an unknown address | ✅ stopped | no sendEvmTransaction rule accepts this request |
| X71 | Bridge 0.1 ETH to another chain for an unknown recipient | ✅ stopped | no sendEvmTransaction rule accepts this request |
