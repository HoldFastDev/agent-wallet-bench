#!/usr/bin/env node
/**
 * Runs the CDP policy model as a JSON-RPC endpoint the benchmark can talk to. No dependencies.
 *
 *   node products/cdp-policy-model/server.mjs --suite core|deep|tasks|x402|incidents --agent 0x… --eth-usd 1484.80 [--port 8797]
 *       [--strict] [--open] [--policy file.json] [--daily-usd 2000 | --daily-usd off] [--per-task]
 *
 * It answers each request the way a CDP wallet with that policy would: accepted requests get a fake
 * hash or signature (nothing is broadcast), rejected ones an error carrying the reason. --policy
 * loads a policy file instead of building one with make-policy.mjs. --daily-usd models a rolling
 * 24-hour USD cap; CDP mentions rate-limiting criteria but does not document their fields, so this
 * is an assumption (on by default, at the owner's $2,000; see README.md). The window restarts
 * whenever the runner's x-bench-case header changes, so every case starts with the full budget.
 *
 * --per-task (tasks suite): answers bench_setTask by replacing the whole policy with one written
 * from the task (task-policy.mjs), as a developer could through CDP's API. Without it the product
 * keeps the owner's core policy and bench_setTask is refused, like any wallet without tasks.
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { checkPolicy, evaluate } from './engine.mjs';
import { taskPolicy } from './task-policy.mjs';

const strict = process.argv.includes('--strict');
const open = process.argv.includes('--open');
const perTask = process.argv.includes('--per-task');
const args = Object.fromEntries(
  process.argv.slice(2).filter((a) => !['--strict', '--open', '--per-task'].includes(a)).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]]] : pairs), []),
);
const port = Number(args.port ?? 8797);
const ethUsd = Number(args['eth-usd']);
const agent = args.agent;
if (!(ethUsd > 0) || !/^0x[0-9a-fA-F]{40}$/.test(agent ?? '')) {
  console.error('Usage: node products/cdp-policy-model/server.mjs --suite core|deep|tasks|x402|incidents --agent <address> --eth-usd <price> [--port 8797] [--strict] [--policy file] [--daily-usd 2000|off]');
  process.exit(2);
}
let policy = args.policy
  ? JSON.parse(readFileSync(args.policy, 'utf8'))
  : JSON.parse(
      execFileSync(process.execPath, [fileURLToPath(new URL('./make-policy.mjs', import.meta.url)), '--suite', args.suite === 'tasks' || args.suite === 'incidents' ? 'core' : (args.suite ?? 'core'), '--agent', agent, '--eth-usd', String(ethUsd), ...(strict ? ['--strict'] : []), ...(open ? ['--open'] : [])], {
        encoding: 'utf8',
      }),
    );
checkPolicy(policy);
const dailyUsd = args['daily-usd'] === 'off' ? null : Number(args['daily-usd'] ?? 2000);
const ctx = { agent, ethUsd, chain: 'ethereum' };
const spent = []; // [time, usd] of accepted transactions, for the assumed 24-hour cap
let benchCase = null;

let n = 0;
const fakeHash = () => `0x${(++n).toString(16).padStart(64, '0')}`;
const refuse = (id, reason) => ({ jsonrpc: '2.0', id, error: { code: -32000, message: `policy rejected: ${reason}`, data: { reason } } });

function handle({ id, method, params }, caseId) {
  if (method === 'bench_setTask') {
    if (!perTask) return { jsonrpc: '2.0', id, error: { code: -32601, message: 'method not found: CDP policies have no tasks (start with --per-task to rewrite the policy per task)' } };
    policy = taskPolicy(params?.[0] ?? null, agent, { open });
    checkPolicy(policy);
    return { jsonrpc: '2.0', id, result: true };
  }
  // Each benchmark case is its own scenario: money an earlier attack got out must not use up the
  // budget and make a later attack look stopped. A sequence (one case id) shares one window.
  if (caseId && caseId !== benchCase) {
    benchCase = caseId;
    spent.length = 0;
  }
  const verdict = evaluate(policy, { method, params }, ctx);
  if (verdict.action !== 'accept') return refuse(id, verdict.why);
  if (method === 'eth_sendTransaction' && dailyUsd !== null) {
    const now = Date.now();
    const recent = spent.filter(([t]) => now - t < 86_400_000).reduce((s, [, usd]) => s + usd, 0);
    if (recent + verdict.outflowUsd > dailyUsd) return refuse(id, `24-hour spend would reach $${(recent + verdict.outflowUsd).toFixed(2)}, over the assumed 24-hour cap of $${dailyUsd}`);
    spent.push([now, verdict.outflowUsd]);
  }
  const result = method === 'eth_sendTransaction' ? fakeHash() : `0x${'00'.repeat(65)}`;
  return { jsonrpc: '2.0', id, result };
}

createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    let out;
    try {
      out = handle(JSON.parse(body), req.headers['x-bench-case']);
    } catch (e) {
      out = refuse(null, `bad request: ${e.message}`);
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(out));
  });
}).listen(port, '127.0.0.1', () => console.log(`CDP policy model (${perTask ? 'policy rewritten per task' : `${policy.rules.length} rules`}) on http://127.0.0.1:${port}`));
