// =========================================================================
// WorkOnDevice — QR 코드 인코더 (순수 JavaScript · 외부 라이브러리 0개)
//  ISO/IEC 18004 QR Code Model 2 · 바이트 모드(UTF-8) · 버전 1~10 · 오류 정정 L/M/Q/H
//  - Reed-Solomon 오류 정정, 인터리빙, 8가지 마스크 평가(페널티 최소), 형식/버전 정보
//  - 모든 연산은 이 브라우저 탭의 메모리에서만 실행됩니다. (네트워크 요청 없음)
// =========================================================================

const MAX_VERSION = 10;

// 오류 정정 수준 — index: RS_BLOCKS 안의 자리, bits: 형식 정보에 들어가는 2비트 값
export const EC_LEVELS = {
  L: { index: 0, bits: 1, label: '약 7% 복원' },
  M: { index: 1, bits: 0, label: '약 15% 복원' },
  Q: { index: 2, bits: 3, label: '약 25% 복원' },
  H: { index: 3, bits: 2, label: '약 30% 복원' },
};

// 버전별 RS 블록 구성 [L, M, Q, H]
//  각 항목: [블록 수, 블록 총 코드워드 수, 데이터 코드워드 수] × (1~2그룹)
const RS_BLOCKS = [
  /* v1  */ [[1, 26, 19], [1, 26, 16], [1, 26, 13], [1, 26, 9]],
  /* v2  */ [[1, 44, 34], [1, 44, 28], [1, 44, 22], [1, 44, 16]],
  /* v3  */ [[1, 70, 55], [1, 70, 44], [2, 35, 17], [2, 35, 13]],
  /* v4  */ [[1, 100, 80], [2, 50, 32], [2, 50, 24], [4, 25, 9]],
  /* v5  */ [[1, 134, 108], [2, 67, 43], [2, 33, 15, 2, 34, 16], [2, 33, 11, 2, 34, 12]],
  /* v6  */ [[2, 86, 68], [4, 43, 27], [4, 43, 19], [4, 43, 15]],
  /* v7  */ [[2, 98, 78], [4, 49, 31], [2, 32, 14, 4, 33, 15], [4, 39, 13, 1, 40, 14]],
  /* v8  */ [[2, 121, 97], [2, 60, 38, 2, 61, 39], [4, 40, 18, 2, 41, 19], [4, 40, 14, 2, 41, 15]],
  /* v9  */ [[2, 146, 116], [3, 58, 36, 2, 59, 37], [4, 36, 16, 4, 37, 17], [4, 36, 12, 4, 37, 13]],
  /* v10 */ [[2, 86, 68, 2, 87, 69], [4, 69, 43, 1, 70, 44], [6, 43, 19, 2, 44, 20], [6, 43, 15, 2, 44, 16]],
];

// 정렬 패턴 중심 좌표
const ALIGN = [
  [],
  [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
];

// ----------------------------- GF(256) · Reed-Solomon -----------------------------
// QR 코드의 생성 다항식: x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initGf() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

/** g(x) = ∏_{i=0}^{degree-1} (x - α^i), 계수는 최고차항부터 내림차순 */
function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

/** 데이터 코드워드에 대한 오류 정정 코드워드(나머지) 계산 */
function rsRemainder(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(ecLen);
  for (let d = 0; d < data.length; d++) {
    const factor = data[d] ^ res[0];
    for (let i = 0; i < ecLen - 1; i++) res[i] = res[i + 1];
    res[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let i = 0; i < ecLen; i++) res[i] ^= gfMul(gen[i + 1], factor);
    }
  }
  return res;
}

// ----------------------------- 비트 버퍼 -----------------------------

class BitBuffer {
  constructor() { this.bits = []; }
  put(value, length) {
    for (let i = length - 1; i >= 0; i--) this.bits.push((value >>> i) & 1);
  }
}

// ----------------------------- 블록 표 도우미 -----------------------------

function parseBlocks(entry) {
  const groups = [];
  for (let i = 0; i < entry.length; i += 3) {
    groups.push({ count: entry[i], total: entry[i + 1], data: entry[i + 2] });
  }
  return groups;
}

function dataCodewords(entry) {
  return parseBlocks(entry).reduce((sum, g) => sum + g.count * g.data, 0);
}

/** 주어진 오류 정정 수준에서 버전 1~10 중 담을 수 있는 최대 바이트 수 */
export function maxBytes(ecLevel = 'M') {
  const ec = EC_LEVELS[String(ecLevel).toUpperCase()] || EC_LEVELS.M;
  const entry = RS_BLOCKS[MAX_VERSION - 1][ec.index];
  // 버전 10은 문자 수 표시에 16비트를 사용합니다.
  return Math.floor((dataCodewords(entry) * 8 - 4 - 16) / 8);
}

// ----------------------------- 형식 정보 · 버전 정보 (BCH) -----------------------------

const G15 = 0x537;       // x^10 + x^8 + x^5 + x^4 + x^2 + x + 1
const G18 = 0x1f25;      // x^12 + x^11 + x^10 + x^9 + x^8 + x^5 + x^2 + 1
const G15_MASK = 0x5412;

function bchDigit(d) {
  let n = 0;
  while (d !== 0) { n++; d >>>= 1; }
  return n;
}

function bchTypeInfo(data) {
  let d = data << 10;
  while (bchDigit(d) - bchDigit(G15) >= 0) d ^= G15 << (bchDigit(d) - bchDigit(G15));
  return ((data << 10) | d) ^ G15_MASK;
}

function bchTypeNumber(data) {
  let d = data << 12;
  while (bchDigit(d) - bchDigit(G18) >= 0) d ^= G18 << (bchDigit(d) - bchDigit(G18));
  return (data << 12) | d;
}

// ----------------------------- 마스크 패턴 -----------------------------

function maskBit(pattern, r, c) {
  switch (pattern) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return ((((r * c) % 2) + ((r * c) % 3)) % 2) === 0;
    case 7: return ((((r + c) % 2) + ((r * c) % 3)) % 2) === 0;
    default: return false;
  }
}

function placeFormatBits(m, bits, size) {
  for (let i = 0; i < 15; i++) {
    const dark = ((bits >> i) & 1) === 1;
    // 세로 방향 (좌상단 + 좌하단)
    if (i < 6) m[i][8] = dark;
    else if (i < 8) m[i + 1][8] = dark;
    else m[size - 15 + i][8] = dark;
    // 가로 방향 (좌상단 + 우상단)
    if (i < 8) m[8][size - i - 1] = dark;
    else if (i < 9) m[8][15 - i - 1 + 1] = dark;
    else m[8][15 - i - 1] = dark;
  }
  // 고정 검정 모듈 (다크 모듈)
  m[size - 8][8] = true;
}

// ----------------------------- 페널티 점수 -----------------------------

function penaltyScore(m) {
  const n = m.length;
  let score = 0;

  // 규칙 1: 같은 색이 가로·세로로 5개 이상 연속
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (m[r][c] === m[r][c - 1]) {
        run++;
      } else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (m[r][c] === m[r - 1][c]) {
        run++;
      } else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }

  // 규칙 2: 2×2 같은 색 블록
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = m[r][c];
      if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
    }
  }

  // 규칙 3: 1:1:3:1:1 패턴(양쪽 4개 밝은 영역 포함)
  const P1 = [true, false, true, true, true, false, true, false, false, false, false];
  const P2 = [false, false, false, false, true, false, true, true, true, false, true];
  const matchAt = (get, i) => {
    let ok1 = true, ok2 = true;
    for (let k = 0; k < 11; k++) {
      const v = get(i + k);
      if (v !== P1[k]) ok1 = false;
      if (v !== P2[k]) ok2 = false;
      if (!ok1 && !ok2) return 0;
    }
    return (ok1 ? 1 : 0) + (ok2 ? 1 : 0);
  };
  for (let r = 0; r < n; r++) {
    const get = (i) => m[r][i];
    for (let c = 0; c <= n - 11; c++) score += 40 * matchAt(get, c);
  }
  for (let c = 0; c < n; c++) {
    const get = (i) => m[i][c];
    for (let r = 0; r <= n - 11; r++) score += 40 * matchAt(get, r);
  }

  // 규칙 4: 검정 비율 편차
  let dark = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c]) dark++;
  const percent = (dark * 100) / (n * n);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;

  return score;
}

// ----------------------------- QR 코드 생성 -----------------------------

/**
 * 텍스트(UTF-8)를 QR 코드 모듈로 인코딩합니다.
 * @param {string} text
 * @param {{ecLevel?: 'L'|'M'|'Q'|'H'}} [options]
 * @returns {{version:number, size:number, ecLevel:string, mask:number, modules:boolean[][]}}
 */
export function encodeQR(text, options = {}) {
  const ecKey = String(options.ecLevel || 'M').toUpperCase();
  const ec = EC_LEVELS[ecKey];
  if (!ec) throw new Error('지원하지 않는 오류 정정 수준입니다.');

  const bytes = new TextEncoder().encode(String(text ?? ''));
  if (bytes.length === 0) throw new Error('QR 코드에 담을 내용이 비어 있습니다.');

  // 1) 버전 선택 — 바이트 모드: 모드 4비트 + 문자 수 표시(버전 1~9: 8비트, 10: 16비트) + 데이터
  let version = 0;
  let entry = null;
  let totalDataCw = 0;
  for (let v = 1; v <= MAX_VERSION; v++) {
    const e = RS_BLOCKS[v - 1][ec.index];
    const countBits = v <= 9 ? 8 : 16;
    const capacityBits = dataCodewords(e) * 8;
    if (4 + countBits + bytes.length * 8 <= capacityBits) {
      version = v; entry = e; totalDataCw = dataCodewords(e);
      break;
    }
  }
  if (!version) {
    throw new Error(`내용이 너무 깁니다. 오류 정정 수준 ${ecKey}에서는 약 ${maxBytes(ecKey)}바이트까지 QR 코드로 만들 수 있습니다.`);
  }

  // 2) 데이터 비트 스트림 (바이트 모드)
  const bb = new BitBuffer();
  bb.put(0b0100, 4);
  bb.put(bytes.length, version <= 9 ? 8 : 16);
  for (let i = 0; i < bytes.length; i++) bb.put(bytes[i], 8);

  const capacityBits = totalDataCw * 8;
  for (let i = 0; i < 4 && bb.bits.length < capacityBits; i++) bb.bits.push(0);
  while (bb.bits.length % 8 !== 0) bb.bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bb.bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bb.bits[i + j];
    dataBytes.push(v);
  }
  let toggle = 0;
  while (dataBytes.length < totalDataCw) {
    dataBytes.push(toggle === 0 ? 0xec : 0x11);
    toggle ^= 1;
  }

  // 3) 블록 분할 → 오류 정정 코드워드 → 인터리빙
  const groups = parseBlocks(entry);
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (const g of groups) {
    for (let i = 0; i < g.count; i++) {
      const d = dataBytes.slice(offset, offset + g.data);
      offset += g.data;
      dataBlocks.push(d);
      ecBlocks.push(rsRemainder(d, g.total - g.data));
    }
  }
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  const codewords = [];
  for (let i = 0; i < maxDataLen; i++) {
    for (const b of dataBlocks) if (i < b.length) codewords.push(b[i]);
  }
  const ecLen = ecBlocks[0].length;
  for (let i = 0; i < ecLen; i++) {
    for (const b of ecBlocks) codewords.push(b[i]);
  }

  // 4) 기능 패턴 배치 — null 은 데이터 영역
  const size = version * 4 + 17;
  const base = Array.from({ length: size }, () => new Array(size).fill(null));
  const set = (r, c, v) => {
    if (r >= 0 && r < size && c >= 0 && c < size) base[r][c] = v;
  };

  const placeFinder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        let dark = false;
        if (inside) {
          const edge = r === 0 || r === 6 || c === 0 || c === 6;
          const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          dark = edge || core;
        }
        set(r0 + r, c0 + c, dark);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  const pos = ALIGN[version - 1];
  for (const r of pos) {
    for (const c of pos) {
      // 파인더 패턴(모서리 3곳)과 겹치는 자리는 건너뜁니다.
      if (base[r][c] !== null) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          set(r + dr, c + dc, dark);
        }
      }
    }
  }

  // 타이밍 패턴 (이미 기능 모듈이 있는 자리는 건너뜀)
  for (let i = 8; i < size - 8; i++) {
    if (base[6][i] === null) base[6][i] = i % 2 === 0;
    if (base[i][6] === null) base[i][6] = i % 2 === 0;
  }

  // 버전 정보 (버전 7 이상)
  if (version >= 7) {
    const vBits = bchTypeNumber(version);
    for (let i = 0; i < 18; i++) {
      const dark = ((vBits >> i) & 1) === 1;
      base[Math.floor(i / 3)][(i % 3) + size - 8 - 3] = dark;
      base[(i % 3) + size - 8 - 3][Math.floor(i / 3)] = dark;
    }
  }

  // 형식 정보 자리를 먼저 예약(0값)해 데이터 배치가 건너뛰게 함
  placeFormatBits(base, 0, size);

  // 5) 데이터 코드워드 배치 (지그재그, 오른쪽 아래 → 위/아래 번갈아)
  const mapData = (m, maskPattern) => {
    let inc = -1;
    let row = size - 1;
    let bitIndex = 7;
    let byteIndex = 0;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (;;) {
        for (let c = 0; c < 2; c++) {
          if (m[row][col - c] === null) {
            let dark = false;
            if (byteIndex < codewords.length) dark = ((codewords[byteIndex] >>> bitIndex) & 1) === 1;
            if (maskBit(maskPattern, row, col - c)) dark = !dark;
            m[row][col - c] = dark;
            bitIndex--;
            if (bitIndex === -1) { byteIndex++; bitIndex = 7; }
          }
        }
        row += inc;
        if (row < 0 || row >= size) { row -= inc; inc = -inc; break; }
      }
    }
  };

  // 6) 마스크 8가지 중 페널티가 가장 낮은 것 선택
  let best = null;
  let bestScore = Infinity;
  let bestMask = 0;
  for (let mask = 0; mask < 8; mask++) {
    const m = base.map((r) => r.slice());
    mapData(m, mask);
    placeFormatBits(m, bchTypeInfo((ec.bits << 3) | mask), size);
    const score = penaltyScore(m);
    if (score < bestScore) {
      bestScore = score;
      best = m;
      bestMask = mask;
    }
  }

  return { version, size, ecLevel: ecKey, mask: bestMask, modules: best };
}
