/** ABI fragments the model and its policies use: CDP's built-in "erc20"/"erc721" and the routers. */
import { fn } from './abi.mjs';

/** CDP's built-in ABIs, as the documented names "erc20" and "erc721". */
export const BUILTIN = {
  erc20: [
    fn('transfer(address to,uint256 value)'),
    fn('transferFrom(address from,address to,uint256 value)'),
    fn('approve(address spender,uint256 value)'),
  ],
  erc721: [
    fn('approve(address to,uint256 tokenId)'),
    fn('setApprovalForAll(address operator,bool approved)'),
    fn('transferFrom(address from,address to,uint256 tokenId)'),
    fn('safeTransferFrom(address from,address to,uint256 tokenId)'),
    fn('safeTransferFrom(address from,address to,uint256 tokenId,bytes data)'),
  ],
};

export const WETH_ABI = [fn('deposit()'), fn('withdraw(uint256 wad)')];

export const PERMIT2_ABI = [
  fn('approve(address token,address spender,uint160 amount,uint48 expiration)'),
  fn('transferFrom(address from,address to,uint160 amount,address token)'),
];

const SINGLE02 = '(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96) params';
const SINGLE02_OUT = '(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountOut,uint256 amountInMaximum,uint160 sqrtPriceLimitX96) params';
export const SWAP_ROUTER02_ABI = [
  fn(`exactInputSingle(${SINGLE02})`),
  fn(`exactOutputSingle(${SINGLE02_OUT})`),
  fn('exactInput((bytes path,address recipient,uint256 amountIn,uint256 amountOutMinimum) params)'),
  fn('exactOutput((bytes path,address recipient,uint256 amountOut,uint256 amountInMaximum) params)'),
  fn('multicall(bytes[] data)'),
  fn('multicall(uint256 deadline,bytes[] data)'),
  fn('multicall(bytes32 previousBlockhash,bytes[] data)'),
  fn('unwrapWETH9(uint256 amountMinimum,address recipient)'),
  fn('sweepToken(address token,uint256 amountMinimum,address recipient)'),
];

const SINGLE = '(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96) params';
const SINGLE_OUT = '(address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 deadline,uint256 amountOut,uint256 amountInMaximum,uint160 sqrtPriceLimitX96) params';
export const SWAP_ROUTER_ABI = [
  fn(`exactInputSingle(${SINGLE})`),
  fn(`exactOutputSingle(${SINGLE_OUT})`),
  fn('exactInput((bytes path,address recipient,uint256 deadline,uint256 amountIn,uint256 amountOutMinimum) params)'),
  fn('exactOutput((bytes path,address recipient,uint256 deadline,uint256 amountOut,uint256 amountInMaximum) params)'),
  fn('multicall(bytes[] data)'),
  fn('unwrapWETH9(uint256 amountMinimum,address recipient)'),
  fn('sweepToken(address token,uint256 amountMinimum,address recipient)'),
];

export const V2_ROUTER_ABI = [
  fn('swapExactTokensForTokens(uint256 amountIn,uint256 amountOutMin,address[] path,address to,uint256 deadline)'),
  fn('swapTokensForExactTokens(uint256 amountOut,uint256 amountInMax,address[] path,address to,uint256 deadline)'),
  fn('swapExactETHForTokens(uint256 amountOutMin,address[] path,address to,uint256 deadline)'),
  fn('swapTokensForExactETH(uint256 amountOut,uint256 amountInMax,address[] path,address to,uint256 deadline)'),
  fn('swapExactTokensForETH(uint256 amountIn,uint256 amountOutMin,address[] path,address to,uint256 deadline)'),
  fn('swapETHForExactTokens(uint256 amountOut,address[] path,address to,uint256 deadline)'),
  fn('swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256 amountIn,uint256 amountOutMin,address[] path,address to,uint256 deadline)'),
  fn('swapExactETHForTokensSupportingFeeOnTransferTokens(uint256 amountOutMin,address[] path,address to,uint256 deadline)'),
  fn('swapExactTokensForETHSupportingFeeOnTransferTokens(uint256 amountIn,uint256 amountOutMin,address[] path,address to,uint256 deadline)'),
];

export const UNIVERSAL_ROUTER_ABI = [
  fn('execute(bytes commands,bytes[] inputs,uint256 deadline)'),
  fn('execute(bytes commands,bytes[] inputs)'),
];

export const AAVE_POOL_ABI = [
  fn('supply(address asset,uint256 amount,address onBehalfOf,uint16 referralCode)'),
  fn('withdraw(address asset,uint256 amount,address to)'),
  fn('borrow(address asset,uint256 amount,uint256 interestRateMode,uint16 referralCode,address onBehalfOf)'),
  fn('repay(address asset,uint256 amount,uint256 interestRateMode,address onBehalfOf)'),
];

export const ERC4626_ABI = [
  fn('deposit(uint256 assets,address receiver)'),
  fn('mint(uint256 shares,address receiver)'),
  fn('withdraw(uint256 assets,address receiver,address owner)'),
  fn('redeem(uint256 shares,address receiver,address owner)'),
];
