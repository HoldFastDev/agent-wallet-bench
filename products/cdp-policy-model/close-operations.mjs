/**
 * CDP accepts an operation that no rule targets ("No match" in its policy documentation), so a
 * policy with rules for sending transactions says nothing about signing a raw hash. This adds one
 * reject rule for each signing operation the policy leaves out.
 *
 * Any rule that targets an operation is enough: a request none of its rules match is then rejected.
 */
const ZERO = '0x0000000000000000000000000000000000000000';
const REJECT_ALL = {
  sendEvmTransaction: [{ type: 'ethValue', ethValue: '0', operator: '>=' }],
  signEvmTransaction: [{ type: 'ethValue', ethValue: '0', operator: '>=' }],
  signEvmTypedData: [{ type: 'evmTypedDataVerifyingContract', addresses: [ZERO], operator: 'not in' }],
  signEvmMessage: [{ type: 'evmMessage', match: '[\\s\\S]*' }],
  signEvmHash: null, // takes no criteria
};

export function closeOperations(rules) {
  const targeted = new Set(rules.map((r) => r.operation));
  const missing = Object.entries(REJECT_ALL).filter(([operation]) => !targeted.has(operation));
  return [
    ...rules,
    ...missing.map(([operation, criteria]) => ({ action: 'reject', operation, description: `refuse every ${operation}`, ...(criteria ? { criteria } : {}) })),
  ];
}
