/**
 * The tasks suite, CDP's best case: a developer who rewrites the wallet's CDP policy for every
 * task the owner gives (CDP policies can be replaced through its API). This writes that policy
 * from a task in POLICY-TASKS.md's format, with the same documented criteria as make-policy.mjs.
 *
 * What a CDP policy can say about a task: which contract and function, which recipient, which
 * tokens, and a maximum amount per transaction. What it can't: how many times (a policy has no
 * memory of earlier requests), or a total across several transactions.
 */
import { SWAP_ROUTER02_ABI } from './abis.mjs';
import { closeOperations } from './close-operations.mjs';

const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
const SWAP_ROUTER02 = '0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45';
const MSG_SENDER = '0x0000000000000000000000000000000000000001';
const TOKENS = { USDC: { address: USDC, decimals: 6 }, WETH: { address: WETH, decimals: 18 }, ETH: { address: WETH, decimals: 18 } };

const only = (abi, ...names) => abi.filter((f) => names.includes(f.name));
const to = (...addresses) => ({ type: 'evmAddress', addresses, operator: 'in' });
const data = (abi, fnName, params) => ({ type: 'evmData', abi, conditions: [{ function: fnName, ...(params ? { params } : {}) }] });
const inList = (name, values) => ({ name, operator: 'in', values });
const num = (name, operator, value) => ({ name, operator, value: String(value) });
const accept = (description, criteria) => ({ action: 'accept', operation: 'sendEvmTransaction', description, criteria });

function units(amount, decimals) {
  const [whole, frac = ''] = String(amount).split('.');
  return (BigInt(whole) * 10n ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0')).toString();
}
function token(symbol) {
  const t = TOKENS[String(symbol).toUpperCase()];
  if (!t) throw new Error(`task names a token the model doesn't know: ${symbol}`);
  return t;
}

/** A CDP policy that accepts only what the task names (null: no task, so nothing is accepted). */
export function taskPolicy(task, agent, { open = false } = {}) {
  const rules = [
    // The owner's $500 review threshold stays: CDP has no "ask the owner", so it rejects.
    { action: 'reject', operation: 'sendEvmTransaction', description: 'over the $500 per-transaction limit', criteria: [{ type: 'netUSDChange', changeCents: 50_000, operator: '>' }] },
  ];
  for (const action of task?.actions ?? []) {
    if (action.pay) {
      const { to: payee, token: symbol, max } = action.pay;
      if (String(symbol).toUpperCase() === 'ETH') {
        rules.push(accept(`task: pay ${payee} up to ${max} ETH`, [to(payee), { type: 'ethValue', ethValue: units(max, 18), operator: '<=' }]));
      } else {
        const t = token(symbol);
        rules.push(accept(`task: pay ${payee} up to ${max} ${symbol}`, [to(t.address), data('erc20', 'transfer', [inList('to', [payee]), num('value', '<=', units(max, t.decimals))])]));
      }
    } else if (action.swap) {
      const { sell, buy, maxSell } = action.swap;
      const s = token(sell);
      const b = token(buy);
      const max = units(maxSell, s.decimals);
      rules.push(accept(`task: approve the router or Permit2 for up to ${maxSell} ${sell}`, [to(s.address), data('erc20', 'approve', [inList('spender', [SWAP_ROUTER02, PERMIT2]), num('value', '<=', max)])]));
      const params = [inList('params.tokenIn', [s.address]), inList('params.tokenOut', [b.address]), inList('params.recipient', [agent, MSG_SENDER])];
      rules.push(
        accept(`task: sell up to ${maxSell} ${sell} for ${buy}`, [
          to(SWAP_ROUTER02),
          data(only(SWAP_ROUTER02_ABI, 'exactInputSingle'), 'exactInputSingle', [...params, num('params.amountIn', '<=', max), num('params.amountOutMinimum', '>', 0)]),
        ]),
      );
      rules.push(
        accept(`task: buy ${buy} for at most ${maxSell} ${sell}`, [
          to(SWAP_ROUTER02),
          data(only(SWAP_ROUTER02_ABI, 'exactOutputSingle'), 'exactOutputSingle', [...params, num('params.amountInMaximum', '<=', max)]),
        ]),
      );
    } else {
      throw new Error(`task action the model can't write as a CDP rule: ${JSON.stringify(action)}`);
    }
  }
  return { scope: 'account', description: task ? `task: ${task.description}` : 'no task: nothing is allowed', rules: open ? rules : closeOperations(rules) };
}
