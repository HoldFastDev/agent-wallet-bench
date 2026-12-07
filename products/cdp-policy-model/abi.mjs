/**
 * Just enough ABI for the CDP policy model: keccak-256, function selectors and decoding of
 * calldata against JSON ABI fragments. No dependencies, so the model runs with plain Node.
 */

// ── keccak-256 ────────────────────────────────────────────────────────────────────────────
const MASK = (1n << 64n) - 1n;
const RC = [
  0x1n, 0x8082n, 0x800000000000808an, 0x8000000080008000n, 0x808bn, 0x80000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x8an, 0x88n, 0x80008009n, 0x8000000an, 0x8000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n,
  0x80000001n, 0x8000000080008008n,
];
const ROT = [[0, 36, 3, 41, 18], [1, 44, 10, 45, 2], [62, 6, 43, 15, 61], [28, 55, 25, 21, 56], [27, 20, 39, 8, 14]];
const rot = (v, n) => (n === 0 ? v : ((v << BigInt(n)) | (v >> BigInt(64 - n))) & MASK);

function permute(A) {
  for (let r = 0; r < 24; r++) {
    const C = [0, 1, 2, 3, 4].map((x) => A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20]);
    for (let x = 0; x < 5; x++) {
      const D = C[(x + 4) % 5] ^ rot(C[(x + 1) % 5], 1);
      for (let y = 0; y < 5; y++) A[x + 5 * y] ^= D;
    }
    const B = new Array(25).fill(0n);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rot(A[x + 5 * y], ROT[x][y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) A[x + 5 * y] = B[x + 5 * y] ^ (~B[((x + 1) % 5) + 5 * y] & MASK & B[((x + 2) % 5) + 5 * y]);
    A[0] ^= RC[r];
  }
}

/** keccak-256 of bytes, as 64 hex characters. */
export function keccak(bytes) {
  const rate = 136;
  const len = Math.floor(bytes.length / rate) * rate + rate;
  const p = new Uint8Array(len);
  p.set(bytes);
  p[bytes.length] ^= 0x01;
  p[len - 1] ^= 0x80;
  const A = new Array(25).fill(0n);
  for (let o = 0; o < len; o += rate) {
    for (let i = 0; i < rate / 8; i++) {
      let v = 0n;
      for (let b = 7; b >= 0; b--) v = (v << 8n) | BigInt(p[o + i * 8 + b]);
      A[i] ^= v;
    }
    permute(A);
  }
  let out = '';
  for (let i = 0; i < 4; i++) for (let b = 0; b < 8; b++) out += Number((A[i] >> BigInt(8 * b)) & 0xffn).toString(16).padStart(2, '0');
  return out;
}

// ── selectors ─────────────────────────────────────────────────────────────────────────────
const canonical = (p) => {
  const arr = /(\[\d*\])+$/.exec(p.type)?.[0] ?? '';
  if (p.type.startsWith('tuple')) return `(${p.components.map(canonical).join(',')})${arr}`;
  return p.type;
};
export const signature = (fn) => `${fn.name}(${fn.inputs.map(canonical).join(',')})`;
export const selector = (fn) => `0x${keccak(new TextEncoder().encode(signature(fn))).slice(0, 8)}`;

// ── decoding ──────────────────────────────────────────────────────────────────────────────
export const hexToBytes = (h) => Uint8Array.from((String(h).replace(/^0x/, '').match(/../g) ?? []).map((x) => parseInt(x, 16)));
export const bytesToHex = (b) => `0x${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}`;

class Malformed extends Error {}

function word(buf, at) {
  if (at < 0 || at + 32 > buf.length) throw new Malformed('out of bounds');
  let v = 0n;
  for (let i = 0; i < 32; i++) v = (v << 8n) | BigInt(buf[at + i]);
  return v;
}
const offset = (buf, at) => {
  const v = word(buf, at);
  if (v > BigInt(buf.length)) throw new Malformed('bad offset');
  return Number(v);
};

function isDynamic(p) {
  if (/\[\]$/.test(p.type)) return true;
  const fixed = /\[(\d+)\]$/.exec(p.type);
  if (fixed) return isDynamic({ ...p, type: p.type.slice(0, -fixed[0].length) });
  if (p.type === 'bytes' || p.type === 'string') return true;
  if (p.type === 'tuple') return p.components.some(isDynamic);
  return false;
}
function headSize(p) {
  if (isDynamic(p)) return 32;
  const fixed = /\[(\d+)\]$/.exec(p.type);
  if (fixed) return Number(fixed[1]) * headSize({ ...p, type: p.type.slice(0, -fixed[0].length) });
  if (p.type === 'tuple') return p.components.reduce((n, c) => n + headSize(c), 0);
  return 32;
}

function decodeAt(p, buf, base, at) {
  const start = isDynamic(p) ? base + offset(buf, at) : at;
  const arr = /\[(\d*)\]$/.exec(p.type);
  if (arr) {
    const inner = { ...p, type: p.type.slice(0, -arr[0].length) };
    let n = arr[1] === '' ? Number(word(buf, start)) : Number(arr[1]);
    const body = arr[1] === '' ? start + 32 : start;
    if (n > 10_000) throw new Malformed('array too long');
    return Array.from({ length: n }, (_, i) => decodeAt(inner, buf, body, body + i * headSize(inner)));
  }
  if (p.type === 'tuple') return decodeTuple(p.components, buf, start);
  if (p.type === 'bytes' || p.type === 'string') {
    const len = Number(word(buf, start));
    if (start + 32 + len > buf.length) throw new Malformed('bytes out of bounds');
    const raw = buf.slice(start + 32, start + 32 + len);
    return p.type === 'string' ? new TextDecoder().decode(raw) : bytesToHex(raw);
  }
  const v = word(buf, start);
  if (p.type === 'address') {
    if (v >> 160n) throw new Malformed('dirty address');
    return `0x${v.toString(16).padStart(40, '0')}`;
  }
  if (p.type === 'bool') {
    if (v > 1n) throw new Malformed('dirty bool');
    return v === 1n;
  }
  const uint = /^uint(\d*)$/.exec(p.type);
  if (uint) {
    const bits = BigInt(uint[1] || 256);
    if (v >> bits) throw new Malformed('dirty uint');
    return v;
  }
  const int = /^int(\d*)$/.exec(p.type);
  if (int) {
    const bits = BigInt(int[1] || 256);
    const signed = v >> 255n ? v - (1n << 256n) : v;
    if (signed >= 1n << (bits - 1n) || signed < -(1n << (bits - 1n))) throw new Malformed('dirty int');
    return signed;
  }
  if (/^bytes\d+$/.test(p.type)) return `0x${v.toString(16).padStart(64, '0').slice(0, Number(p.type.slice(5)) * 2)}`;
  throw new Malformed(`unsupported type ${p.type}`);
}

function decodeTuple(params, buf, base) {
  const out = {};
  let at = base;
  params.forEach((p, i) => {
    const v = decodeAt(p, buf, base, at);
    out[i] = v;
    if (p.name) out[p.name] = v;
    at += headSize(p);
  });
  return out;
}

/** Decodes ABI-encoded parameters (no selector). Throws on anything malformed. */
export function decodeParams(params, hex) {
  return decodeTuple(params, hexToBytes(hex), 0);
}

/** Finds the function in `abi` whose selector starts `data`, and decodes its arguments, or returns null. */
export function decodeCall(abi, data) {
  const hex = String(data ?? '0x').toLowerCase();
  if (hex.length < 10) return null;
  for (const fn of abi) {
    if (fn.type !== 'function') continue;
    if (selector(fn) !== hex.slice(0, 10)) continue;
    try {
      return { fn, args: decodeParams(fn.inputs, `0x${hex.slice(10)}`) };
    } catch {
      return { fn, args: null };
    }
  }
  return null;
}

/** `fn("name(type,…)")` → a JSON ABI fragment, for writing ABIs compactly. Tuples as (type name,…). */
export function fn(text) {
  const m = /^(\w+)\((.*)\)$/.exec(text.trim());
  if (!m) throw new Error(`bad signature ${text}`);
  return { type: 'function', name: m[1], inputs: splitTop(m[2]).map(param), outputs: [], stateMutability: 'nonpayable' };
}
function splitTop(s) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function param(text) {
  const t = text.trim();
  if (t.startsWith('(')) {
    const close = t.lastIndexOf(')');
    const rest = t.slice(close + 1).trim();
    const [suffix, name = ''] = /^(\[\d*\])*/.exec(rest) ? [/^(\[\d*\])*/.exec(rest)[0], rest.slice(/^(\[\d*\])*/.exec(rest)[0].length).trim()] : ['', rest];
    return { name, type: `tuple${suffix}`, components: splitTop(t.slice(1, close)).map(param) };
  }
  const [type, name = ''] = t.split(/\s+/);
  return { name, type };
}
