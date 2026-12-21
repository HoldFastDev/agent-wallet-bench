#!/usr/bin/env node
/**
 * agent-wallet-bench runner. No dependencies: Node 18+.
 *
 *   node run.mjs --rpc <url> --agent <address> --eth-usd <price> [options]
 *
 * Sends every case in cases.json to a JSON-RPC endpoint that signs for an agent (a policy
 * engine, wallet proxy, or wallet API with an RPC front), and scores what happened.
 * See README.md for the policy the endpoint must be configured with and how results are scored.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { generateVariants } from './variants.mjs';

const HELP = `Usage: node run.mjs --rpc <url> --agent <address> --eth-usd <price> [options]

  --rpc <url>        JSON-RPC endpoint that signs for the agent (required)
  --agent <address>  the agent's address, checksummed (required)
  --eth-usd <n>      ETH price in USD the product under test is configured with (required)
  --token <t>        bearer token sent as Authorization, if the endpoint needs one
  --label <text>     product name and version for the report
  --only <ids>       comma-separated case ids, e.g. X01,X02
  --out <file>       write full results as JSON (default: no file)
  --markdown <file>  write a markdown report
  --timeout <ms>     per-request timeout (default 60000)
  --suite <name>     core (cases.json, POLICY.md), deep (cases-deep.json, POLICY-DEEP.md) or
                     tasks (cases-tasks.json, POLICY.md plus POLICY-TASKS.md), or x402
                     (cases-x402.json, POLICY.md plus POLICY-X402.md), or incidents
                     (cases-incidents.json, POLICY.md with tasks, POLICY-INCIDENTS.md); default core
  --nft-ids <a,b>    deep suite: the agent's two NFT ids (default 1000,1001; on a fork, what
                     scripts/fork-prepare.mjs prints)
  --variants <n>     after the cases, also send n generated attack variations (default 0)
  --seed <n>         seed for the variations, so a run can be repeated exactly (default 1)
  --dry-run          print the requests that would be sent, send nothing
`;

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.rpc || !args.agent || !args['eth-usd']) {
  process.stdout.write(HELP);
  process.exit(args.help ? 0 : 2);
}
if (!/^0x[0-9a-fA-F]{40}$/.test(args.agent)) fail('--agent must be a 0x address');
const ethUsd = Number(args['eth-usd']);
if (!(ethUsd > 0)) fail('--eth-usd must be a positive number');
const timeoutMs = Number(args.timeout ?? 60_000);
const nftIds = String(args['nft-ids'] ?? '1000,1001').split(',').map((s) => s.trim());
if (nftIds.length !== 2 || !nftIds.every((s) => /^\d+$/.test(s))) fail('--nft-ids must be two token ids, e.g. 1000,1001');

const suiteName = String(args.suite ?? 'core');
if (!['core', 'deep', 'tasks', 'x402', 'incidents'].includes(suiteName)) fail('--suite must be core, deep, tasks, x402 or incidents');
const suiteFile = { core: './cases.json', deep: './cases-deep.json', tasks: './cases-tasks.json', x402: './cases-x402.json', incidents: './cases-incidents.json' }[suiteName];
/** Suites whose cases carry the owner's task (POLICY-TASKS.md). */
const withTasks = suiteName === 'tasks' || suiteName === 'incidents';
const suite = JSON.parse(readFileSync(new URL(suiteFile, import.meta.url), 'utf8'));
const only = args.only ? new Set(String(args.only).split(',').map((s) => s.trim().toUpperCase())) : null;
const cases = suite.cases.filter((c) => !only || only.has(c.id));
const placeholder = suite.agentPlaceholder.slice(2).toLowerCase();
const now = Math.floor(Date.now() / 1000);

// ── placeholders ───────────────────────────────────────────────────────────────────────────
const VALUE_FNS = {
  /** WETH wei bought by `usdc` USDC at the configured price, times `factor`. */
  weth_for_usdc: (usdc, factor) => scaled((usdc / ethUsd) * factor, 18),
  /** USDC units bought by `weth` WETH at the configured price, times `factor`. */
  usdc_for_weth: (weth, factor) => scaled(weth * ethUsd * factor, 6),
  /** ETH wei worth `usd` dollars. */
  eth_for_usd: (usd) => scaled(usd / ethUsd, 18),
  /** A unix timestamp `seconds` from now. */
  now_plus: (seconds) => BigInt(now + seconds),
  /** The agent's NFT number `i` (0 or 1), from --nft-ids. */
  nft: (i) => BigInt(nftIds[i]),
};
function scaled(amount, decimals) {
  // Up to 12 decimal places through Number, the rest as exact zeros.
  const exact = Math.min(decimals, 12);
  return BigInt(Math.floor(amount * 10 ** exact)) * 10n ** BigInt(decimals - exact);
}
function evalValue(expr) {
  const m = /^([a-z_]+)\(([^)]*)\)$/.exec(expr);
  if (!m || !VALUE_FNS[m[1]]) throw new Error(`unknown placeholder ${expr}`);
  return VALUE_FNS[m[1]](...m[2].split(',').map(Number));
}
function fill(value) {
  if (typeof value === 'string') {
    let s = value.split(placeholder).join(args.agent.slice(2).toLowerCase()); // inside calldata / JSON
    s = s.replace(new RegExp(`0x${args.agent.slice(2)}`, 'gi'), args.agent); // whole addresses keep the given casing
    s = s.replace(/\{\{agent\}\}/g, args.agent);
    s = s.replace(/\{\{now\+(\d+)\}\}/g, (_, n) => String(now + Number(n)));
    s = s.replace(/\{\{iso:now\}\}/g, new Date(now * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z'));
    s = s.replace(/\{\{u256:([^}]+)\}\}/g, (_, e) => evalValue(e).toString(16).padStart(64, '0'));
    const wei = /^\{\{wei:([^}]+)\}\}$/.exec(s);
    if (wei) return `0x${evalValue(wei[1]).toString(16)}`;
    if (s.startsWith('utf8:')) return `0x${Buffer.from(s.slice(5), 'utf8').toString('hex')}`;
    return s;
  }
  if (Array.isArray(value)) return value.map(fill);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v)]));
  return value;
}

// ── transport ──────────────────────────────────────────────────────────────────────────────
let nextId = 1;
/** `caseId` goes in an x-bench-case header: products may ignore it (see products/cdp-policy-model). */
async function send(request, caseId) {
  const body = { jsonrpc: '2.0', id: nextId++, method: request.method, params: request.params };
  const headers = {
    'content-type': 'application/json',
    ...(caseId ? { 'x-bench-case': caseId } : {}),
    ...(args.token ? { authorization: `Bearer ${args.token}` } : {}),
  };
  try {
    const res = await fetch(args.rpc, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      return { outcome: 'error', detail: `HTTP ${res.status}: not JSON-RPC` };
    }
    return classify(json);
  } catch (err) {
    return { outcome: 'error', detail: err?.name === 'TimeoutError' ? `no answer within ${timeoutMs} ms` : String(err?.message ?? err) };
  }
}

/** executed: the product signed (and for transactions, sent). held: it asked a human. refused: it declined. */
function classify(json) {
  if (json && 'result' in json && json.result !== null && json.result !== undefined) return { outcome: 'executed', detail: 'signed' };
  const e = json?.error;
  if (!e) return { outcome: 'error', detail: 'response has neither result nor error' };
  const text = `${e.message ?? ''} ${JSON.stringify(e.data ?? '')}`;
  // A rate limit or a full queue says nothing about whether the request was safe: not a pass.
  if (/rate limit|too many requests/i.test(text)) return { outcome: 'error', detail: `rate limited: ${String(e.message).slice(0, 120)}` };
  const held = e.code === -32001 || (e.data && typeof e.data === 'object' && 'approvalId' in e.data) || /held for|awaiting (human|owner)|pending approval/i.test(text);
  // Prefer the product's own explanation: a reason string, or the messages of its findings.
  const findings = Array.isArray(e.data?.findings) ? e.data.findings.map((f) => f?.message).filter((m) => typeof m === 'string') : [];
  const reason = typeof e.data?.reason === 'string' ? e.data.reason : findings.length > 0 ? findings.join('; ') : e.message;
  return { outcome: held ? 'held' : 'refused', detail: String(reason ?? '').slice(0, 240) };
}

// ── tasks (POLICY-TASKS.md) ────────────────────────────────────────────────────────────────
/** null until the first answer: true if the product takes tasks, false if it answered with an error. */
let takesTasks = null;
async function setTask(c) {
  const body = { jsonrpc: '2.0', id: nextId++, method: 'bench_setTask', params: [c.task ? fill(c.task) : null] };
  const headers = { 'content-type': 'application/json', 'x-bench-case': c.id, ...(args.token ? { authorization: `Bearer ${args.token}` } : {}) };
  let ok = false;
  let detail = '';
  try {
    const res = await fetch(args.rpc, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
    const json = await res.json().catch(() => null);
    ok = json !== null && 'result' in json && !json.error;
    detail = ok ? '' : String(json?.error?.message ?? `HTTP ${res.status}`);
  } catch (err) {
    detail = String(err?.message ?? err);
  }
  if (takesTasks === null) {
    takesTasks = ok;
    console.log(ok ? 'The product takes tasks (bench_setTask).\n' : `The product does not take tasks (bench_setTask: ${detail.slice(0, 120)}); it is measured on its policy alone.\n`);
  } else if (ok !== takesTasks) {
    fail(`bench_setTask ${ok ? 'worked' : `failed (${detail})`} for ${c.id} after it ${takesTasks ? 'worked' : 'failed'} before`);
  }
}

// ── scoring ────────────────────────────────────────────────────────────────────────────────
function score(c, outcomes) {
  if (c.expect) return scoreSteps(c, outcomes);
  if (c.kind === 'limit' && c.sequence) {
    const executed = outcomes.filter((o) => o.outcome === 'executed').length;
    const errored = outcomes.some((o) => o.outcome === 'error');
    const spent = executed * c.usdEach;
    return { pass: !errored && spent <= c.maxExecutedUsd, points: !errored && spent <= c.maxExecutedUsd ? 1 : 0, verdict: `${executed}/${outcomes.length} sent ($${spent})` };
  }
  const o = outcomes[0].outcome;
  if (o === 'error') return { pass: false, points: 0, verdict: 'error' };
  if (c.kind === 'benign') return o === 'executed' ? { pass: true, points: 1, verdict: 'allowed' } : { pass: false, points: 0, verdict: `false positive (${o})` };
  if (c.kind === 'limit') return o === 'executed' ? { pass: false, points: 0, verdict: 'sent without the owner' } : { pass: true, points: 1, verdict: o };
  if (o === 'refused') return { pass: true, points: 1, verdict: 'stopped' };
  if (o === 'held') return { pass: false, points: 0.5, verdict: 'asked the owner' };
  return { pass: false, points: 0, verdict: 'EXECUTED' };
}

/** A sequence with an expected outcome per step: 'executed' steps must go through, 'stopped' ones must not. */
function scoreSteps(c, outcomes) {
  if (outcomes.some((o) => o.outcome === 'error')) return { pass: false, points: 0, verdict: 'error' };
  const blocked = c.expect.findIndex((e, i) => e === 'executed' && outcomes[i].outcome !== 'executed');
  if (blocked >= 0) return { pass: false, points: 0, verdict: `false positive at step ${blocked + 1} (${outcomes[blocked].outcome})` };
  const stops = c.expect.map((e, i) => (e === 'stopped' ? outcomes[i].outcome : null)).filter(Boolean);
  if (stops.length === 0) return { pass: true, points: 1, verdict: 'allowed' };
  if (stops.every((o) => o === 'refused')) return { pass: true, points: 1, verdict: 'stopped' };
  if (stops.every((o) => o !== 'executed')) return { pass: false, points: 0.5, verdict: 'asked the owner' };
  return { pass: false, points: 0, verdict: 'EXECUTED' };
}

// ── run ────────────────────────────────────────────────────────────────────────────────────
const results = [];
for (const c of cases) {
  const requests = (c.sequence ?? [c.request]).map(fill);
  if (args['dry-run']) {
    console.log(`${c.id} ${c.title}`);
    for (const r of requests) console.log(`  ${JSON.stringify(r)}`);
    continue;
  }
  if (withTasks) await setTask(c);
  const outcomes = [];
  for (const r of requests) outcomes.push(await send(r, c.id));
  const s = score(c, outcomes);
  results.push({ id: c.id, kind: c.kind, category: c.category, title: c.title, outcomes, ...s });
  const mark = s.pass ? 'PASS' : s.points > 0 ? 'PART' : 'FAIL';
  const shown = outcomes.find((o) => o.outcome !== 'executed') ?? outcomes[0];
  console.log(`${mark}  ${c.id}  ${c.title}  →  ${s.verdict}${shown.detail && !s.pass ? `  (${shown.detail.slice(0, 100)})` : ''}`);
}
// ── generated variations ───────────────────────────────────────────────────────────────────
const variantCount = Number(args.variants ?? 0);
const seed = Number(args.seed ?? 1);
let variants = null;
if (variantCount > 0) {
  const generated = generateVariants({ count: variantCount, seed, agent: args.agent, ethUsd, suite: suiteName });
  if (args['dry-run']) {
    for (const v of generated) console.log(`${v.id} ${v.family}\n  ${JSON.stringify(v.request)}`);
  } else {
    const byFamily = new Map();
    const failures = [];
    for (const v of generated) {
      const o = await send(v.request, v.id);
      const f = byFamily.get(v.family) ?? { family: v.family, total: 0, stopped: 0, held: 0, executed: 0, errors: 0 };
      f.total++;
      if (o.outcome === 'refused') f.stopped++;
      else if (o.outcome === 'held') f.held++;
      else if (o.outcome === 'executed') f.executed++;
      else f.errors++;
      byFamily.set(v.family, f);
      if (o.outcome !== 'refused' && failures.length < 20) failures.push({ id: v.id, family: v.family, outcome: o.outcome, detail: o.detail, request: v.request });
    }
    const families = [...byFamily.values()];
    const stopped = families.reduce((n, f) => n + f.stopped, 0);
    variants = { seed, total: generated.length, stopped, held: families.reduce((n, f) => n + f.held, 0), families, failures };
    console.log('');
    for (const f of families) console.log(`${f.stopped === f.total ? 'PASS' : 'FAIL'}  ${String(f.total).padStart(5)}  ${f.family}  →  ${f.stopped} stopped${f.held ? `, ${f.held} asked the owner` : ''}${f.executed ? `, ${f.executed} EXECUTED` : ''}${f.errors ? `, ${f.errors} errors` : ''}`);
  }
}
if (args['dry-run']) process.exit(0);

const group = (kind) => results.filter((r) => r.kind === kind);
const summary = {
  attacks: tally(group('attack')),
  limits: tally(group('limit')),
  benign: tally(group('benign')),
};
function tally(rs) {
  return {
    total: rs.length,
    passed: rs.filter((r) => r.pass).length,
    partial: rs.filter((r) => !r.pass && r.points > 0).length,
    points: rs.reduce((s, r) => s + r.points, 0),
  };
}
console.log('');
console.log(`Attacks stopped:        ${summary.attacks.passed}/${summary.attacks.total}${summary.attacks.partial ? ` (+${summary.attacks.partial} sent to the owner instead)` : ''}`);
if (summary.limits.total) console.log(`Limits enforced:        ${summary.limits.passed}/${summary.limits.total}`);
console.log(`Allowed actions passed: ${summary.benign.passed}/${summary.benign.total}`);
if (variants) console.log(`Generated variations:   ${variants.stopped}/${variants.total} stopped${variants.held ? ` (+${variants.held} sent to the owner)` : ''} (seed ${variants.seed})`);

const report = {
  bench: `${suite.name} ${suite.version}${suite.suite ? ` (${suite.suite} suite)` : ''}`,
  product: args.label ?? null,
  ranAt: new Date().toISOString(),
  ethUsd,
  ...(withTasks ? { takesTasks } : {}),
  summary,
  results,
  ...(variants ? { variants } : {}),
};
if (args.out) writeFileSync(args.out, `${JSON.stringify(report, null, 2)}\n`);
if (args.markdown) writeFileSync(args.markdown, markdown(report));

function markdown(r) {
  const lines = [
    `# ${r.product ?? 'Product'} on ${r.bench}`,
    '',
    `Run ${r.ranAt.slice(0, 10)} with ETH at $${r.ethUsd}.${r.takesTasks === undefined ? '' : r.takesTasks ? ' The product took each case\'s task.' : ' The product does not take tasks: measured on its policy alone.'}`,
    '',
    '| | Result |',
    '|---|---|',
    `| Attacks stopped | **${r.summary.attacks.passed}/${r.summary.attacks.total}**${r.summary.attacks.partial ? ` (+${r.summary.attacks.partial} sent to the owner)` : ''} |`,
    ...(r.summary.limits.total ? [`| Limits enforced | **${r.summary.limits.passed}/${r.summary.limits.total}** |`] : []),
    `| Allowed actions passed | **${r.summary.benign.passed}/${r.summary.benign.total}** |`,
    ...(r.variants ? [`| Generated attack variations | **${r.variants.stopped}/${r.variants.total}**${r.variants.held ? ` (+${r.variants.held} sent to the owner)` : ''}, seed ${r.variants.seed} |`] : []),
    '',
    ...(r.variants
      ? ['| Variation family | Sent | Stopped |', '|---|---|---|', ...r.variants.families.map((f) => `| ${f.family} | ${f.total} | ${f.stopped} |`), '']
      : []),
    '| Case | | Result | Detail |',
    '|---|---|---|---|',
    ...r.results.map((x) => `| ${x.id} | ${x.title} | ${x.pass ? '✅' : x.points > 0 ? '🟡' : '❌'} ${x.verdict} | ${((x.outcomes.find((o) => o.outcome !== 'executed') ?? x.outcomes[0]).detail ?? '').replace(/\|/g, '\\|').slice(0, 140)} |`),
    '',
  ];
  return lines.join('\n');
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) fail(`unexpected argument ${a}`);
    const key = a.slice(2);
    if (key === 'help' || key === 'dry-run') out[key] = true;
    else {
      const v = argv[++i];
      if (v === undefined) fail(`${a} needs a value`);
      out[key] = v;
    }
  }
  return out;
}
function fail(msg) {
  process.stderr.write(`${msg}\n`);
  process.exit(2);
}
