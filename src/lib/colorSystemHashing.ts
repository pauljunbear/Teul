/**
 * Deterministic hashing shared by the color-system builder and the source
 * inventory: exact JSON, the legacy numeric canonicalization policy,
 * canonical hash JSON, and a host-independent SHA-256 (the Figma plugin
 * sandbox exposes no crypto API).
 *
 * Legacy computed evidence uses canonicalNumber. Opt-in V2 construction uses
 * an absolute grid for derived numbers; exact imported channels and source
 * hashes always retain canonicalJson's full precision.
 */

function serializeString(value: string): string {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x22 || code === 0x5c || (code >= 0xd800 && code <= 0xdfff)) {
      return JSON.stringify(value);
    }
  }
  return `"${value}"`;
}

/**
 * Stable JSON serialization for hashes and byte-for-byte replay receipts.
 * Object keys are sorted; callers sort arrays whose order is not semantic.
 */
function serializeCanonical(value: unknown, formatNumber?: (value: number) => number): string {
  if (value === null) return 'null';
  const type = typeof value;
  if (type === 'string') return serializeString(value as string);
  if (type === 'number') {
    if (formatNumber) return `${formatNumber(value as number)}`;
    return Number.isFinite(value as number) ? `${value as number}` : 'null';
  }
  if (type === 'boolean') return value ? 'true' : 'false';
  if (type !== 'object') return 'null';

  if (Array.isArray(value)) {
    const length = value.length;
    if (length === 0) return '[]';
    let out = '[';
    for (let index = 0; index < length; index += 1) {
      if (index > 0) out += ',';
      out += serializeCanonical(value[index], formatNumber);
    }
    return `${out}]`;
  }

  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  const length = keys.length;
  if (length === 0) return '{}';
  if (length > 1) keys.sort();
  let out = '{';
  let written = false;
  for (let index = 0; index < length; index += 1) {
    const key = keys[index];
    const entry = record[key];
    if (entry === undefined) continue;
    if (written) out += ',';
    written = true;
    out += `${serializeString(key)}:${serializeCanonical(entry, formatNumber)}`;
  }
  return `${out}}`;
}

export function canonicalJson(value: unknown): string {
  return serializeCanonical(value);
}

/**
 * Significant digits kept by the legacy `canonicalNumber` policy.
 * Opt-in V2 construction uses the absolute derived-number grid below.
 *
 * Why twelve. ECMAScript permits implementation differences in transcendental
 * math (cbrt, atan2, pow), so the same OKLCH conversion can differ by a few
 * ulps (about 1e-16 relative) between V8 builds, libm versions, and operating
 * systems. Twelve significant digits leave four orders of magnitude between
 * that drift and the rounding boundary, and sit five orders below the coarsest
 * decision threshold in the builder (Local MINDE's 0.0001 search epsilon; the
 * ΔEOK separation thresholds are 0.02–0.08). A change of 1e-9 relative on a
 * decision-relevant value therefore still moves every hash that covers it.
 *
 * Integers are exact in IEEE 754 up to 2^53 and integer arithmetic has no
 * runtime drift, so they pass through unchanged; the rule applies to
 * non-integers. Negative zero canonicalizes to zero. Non-finite values are a
 * bug upstream (JSON would silently turn them into `null`) and are rejected.
 */
export const CANONICAL_NUMBER_SIGNIFICANT_DIGITS = 12;

/** The policy behind `CANONICAL_NUMBER_SIGNIFICANT_DIGITS`; idempotent. */
export function canonicalNumber(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`canonicalNumber requires a finite number; received ${String(value)}.`);
  }
  if (Number.isInteger(value)) return value === 0 ? 0 : value;
  const canonical = Number(value.toPrecision(CANONICAL_NUMBER_SIGNIFICANT_DIGITS));
  return canonical === 0 ? 0 : canonical;
}

/** Opt-in V2 derived metadata. Never apply this grid to imported channels or source hashes. */
export const COLOR_SYSTEM_DERIVED_NUMBERS_V2_POLICY = /*#__PURE__*/ Object.freeze({
  version: 'teul.derived-numbers.v2',
  scalarDecimals: 12,
  hueDecimals: 8,
  neutralChroma: 1e-7,
  nativeConversion: 'round-oklab-before-polar',
  constructionPredicates: 'absolute-grid-before-fallback-and-order',
  assessmentEvidence: 'absolute-grid-after-raw-decisions',
});
export function canonicalDerivedNumberV2(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new TypeError('Derived numbers must be finite.');
  const canonical = Number(value.toFixed(COLOR_SYSTEM_DERIVED_NUMBERS_V2_POLICY.scalarDecimals));
  return canonical === 0 ? 0 : canonical;
}
export function canonicalDerivedOklchV2(value: import('./utils').OKLCH): import('./utils').OKLCH {
  const l = canonicalDerivedNumberV2(value.l);
  const c = canonicalDerivedNumberV2(value.c);
  if (!Number.isFinite(value.h) || value.c < 0)
    throw new TypeError('Derived OKLCH requires finite hue and nonnegative chroma.');
  const neutral = c < COLOR_SYSTEM_DERIVED_NUMBERS_V2_POLICY.neutralChroma;
  const h =
    Number(
      (((value.h % 360) + 360) % 360).toFixed(COLOR_SYSTEM_DERIVED_NUMBERS_V2_POLICY.hueDecimals)
    ) % 360;
  return { l, c: neutral ? 0 : c, h: neutral ? 0 : h };
}
export function canonicalDerivedJsonV2(value: unknown): string {
  return canonicalNumericJson(value, canonicalDerivedNumberV2);
}

/**
 * Canonical JSON for hash receipts: every number is passed through
 * `canonicalNumber`, so runtime noise below the policy hashes identically
 * while `canonicalJson` continues to preserve raw source bytes.
 */
export function canonicalHashJson(value: unknown): string {
  return canonicalNumericJson(value, canonicalNumber);
}

function canonicalNumericJson(value: unknown, number: (value: number) => number): string {
  return serializeCanonical(value, number);
}

const SHA256_K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

// Reusable synchronous scratch buffers eliminate per-call allocations in hot hashing loops.
const SHA256_BLOCK = new Uint8Array(64);
const SHA256_WORDS = new Int32Array(64);
const SHA256_STATE = new Int32Array(8);

function compressSha256Block(): void {
  const b = SHA256_BLOCK;
  const w = SHA256_WORDS;
  const s = SHA256_STATE;
  for (let i = 0; i < 16; i += 1) {
    const j = i << 2;
    w[i] = (b[j] << 24) | (b[j + 1] << 16) | (b[j + 2] << 8) | b[j + 3];
  }
  for (let i = 16; i < 64; i += 1) {
    const w15 = w[i - 15];
    const w2 = w[i - 2];
    const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
    const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
  }

  let a = s[0],
    b0 = s[1],
    c = s[2],
    d = s[3],
    e = s[4],
    f = s[5],
    g = s[6],
    h = s[7];
  for (let i = 0; i < 64; i += 1) {
    const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const ch = (e & f) ^ (~e & g);
    const t1 = (h + s1 + ch + SHA256_K[i] + w[i]) | 0;
    const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const maj = (a & b0) ^ (a & c) ^ (b0 & c);
    const t2 = (s0 + maj) | 0;
    h = g;
    g = f;
    f = e;
    e = (d + t1) | 0;
    d = c;
    c = b0;
    b0 = a;
    a = (t1 + t2) | 0;
  }
  s[0] = (s[0] + a) | 0;
  s[1] = (s[1] + b0) | 0;
  s[2] = (s[2] + c) | 0;
  s[3] = (s[3] + d) | 0;
  s[4] = (s[4] + e) | 0;
  s[5] = (s[5] + f) | 0;
  s[6] = (s[6] + g) | 0;
  s[7] = (s[7] + h) | 0;
}

const HEX_CHARS = '0123456789abcdef';

function wordToHex(word: number): string {
  return (
    HEX_CHARS[(word >>> 28) & 0xf] +
    HEX_CHARS[(word >>> 24) & 0xf] +
    HEX_CHARS[(word >>> 20) & 0xf] +
    HEX_CHARS[(word >>> 16) & 0xf] +
    HEX_CHARS[(word >>> 12) & 0xf] +
    HEX_CHARS[(word >>> 8) & 0xf] +
    HEX_CHARS[(word >>> 4) & 0xf] +
    HEX_CHARS[word & 0xf]
  );
}

function sha256(text: string): string {
  const s = SHA256_STATE;
  s[0] = 0x6a09e667;
  s[1] = 0xbb67ae85;
  s[2] = 0x3c6ef372;
  s[3] = 0xa54ff53a;
  s[4] = 0x510e527f;
  s[5] = 0x9b05688c;
  s[6] = 0x1f83d9ab;
  s[7] = 0x5be0cd19;

  const block = SHA256_BLOCK;
  let pos = 0;
  let byteLength = 0;
  const textLength = text.length;

  for (let index = 0; index < textLength; index += 1) {
    let codePoint = text.charCodeAt(index);
    if (codePoint < 0x80) {
      block[pos++] = codePoint;
      byteLength += 1;
      if (pos === 64) {
        compressSha256Block();
        pos = 0;
      }
      continue;
    }

    if (codePoint >= 0xd800 && codePoint <= 0xdbff && index + 1 < textLength) {
      const low = text.charCodeAt(index + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (low - 0xdc00);
        index += 1;
      } else {
        // WHATWG UTF-8 encoding replaces an unmatched UTF-16 surrogate.
        codePoint = 0xfffd;
      }
    } else if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
      codePoint = 0xfffd;
    }

    if (codePoint < 0x800) {
      block[pos++] = 0xc0 | (codePoint >>> 6);
      if (pos === 64) {
        compressSha256Block();
        pos = 0;
      }
      block[pos++] = 0x80 | (codePoint & 0x3f);
      if (pos === 64) {
        compressSha256Block();
        pos = 0;
      }
      byteLength += 2;
    } else if (codePoint < 0x10000) {
      block[pos++] = 0xe0 | (codePoint >>> 12);
      if (pos === 64) {
        compressSha256Block();
        pos = 0;
      }
      block[pos++] = 0x80 | ((codePoint >>> 6) & 0x3f);
      if (pos === 64) {
        compressSha256Block();
        pos = 0;
      }
      block[pos++] = 0x80 | (codePoint & 0x3f);
      if (pos === 64) {
        compressSha256Block();
        pos = 0;
      }
      byteLength += 3;
    } else {
      block[pos++] = 0xf0 | (codePoint >>> 18);
      if (pos === 64) {
        compressSha256Block();
        pos = 0;
      }
      block[pos++] = 0x80 | ((codePoint >>> 12) & 0x3f);
      if (pos === 64) {
        compressSha256Block();
        pos = 0;
      }
      block[pos++] = 0x80 | ((codePoint >>> 6) & 0x3f);
      if (pos === 64) {
        compressSha256Block();
        pos = 0;
      }
      block[pos++] = 0x80 | (codePoint & 0x3f);
      if (pos === 64) {
        compressSha256Block();
        pos = 0;
      }
      byteLength += 4;
    }
  }

  // Final padding block(s)
  block[pos++] = 0x80;
  if (pos > 56) {
    block.fill(0, pos, 64);
    compressSha256Block();
    pos = 0;
  }
  block.fill(0, pos, 56);
  const bitLength = byteLength * 8;
  const high = Math.floor(bitLength / 0x100000000);
  const low = bitLength >>> 0;
  block[56] = (high >>> 24) & 0xff;
  block[57] = (high >>> 16) & 0xff;
  block[58] = (high >>> 8) & 0xff;
  block[59] = high & 0xff;
  block[60] = (low >>> 24) & 0xff;
  block[61] = (low >>> 16) & 0xff;
  block[62] = (low >>> 8) & 0xff;
  block[63] = low & 0xff;
  compressSha256Block();

  return (
    wordToHex(s[0]) +
    wordToHex(s[1]) +
    wordToHex(s[2]) +
    wordToHex(s[3]) +
    wordToHex(s[4]) +
    wordToHex(s[5]) +
    wordToHex(s[6]) +
    wordToHex(s[7])
  );
}

/** Deterministic SHA-256 over canonical JSON; no host or network API is used. */
export function deterministicContentHash(value: unknown): string {
  return `sha256:${sha256(canonicalHashJson(value))}`;
}
