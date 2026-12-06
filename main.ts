// Rubik's Cube solver — fresh two-phase (Kociemba) implementation, written from scratch.
// Node 22, stdlib only. Reads /input/<id>/cube.txt, writes /output/<id>/solution.txt.
// Deterministic: all search budgets are node counts, never the wall clock.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';
const OPP = [3, 4, 5, 0, 1, 2]; // opposite face of U,R,F,D,L,B
const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

// ---- Subject definition (cube model): faces U,R,F,D,L,B; corners URF,UFL,ULB,UBR,DFR,DLF,DBL,DRB;
// edges UR,UF,UL,UB,DR,DF,DL,DB,FR,FL,BL,BR. A move number is face*3+power (0 quarter, 1 half, 2 counter).
const f = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [f('U', 9), f('R', 1), f('F', 3)], [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)], [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)], [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)], [f('D', 9), f('R', 9), f('B', 7)],
];
const EDGE_FACELET = [
  [f('U', 6), f('R', 2)], [f('U', 8), f('F', 2)], [f('U', 4), f('L', 2)], [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)], [f('D', 2), f('F', 8)], [f('D', 4), f('L', 8)], [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)], [f('F', 4), f('L', 6)], [f('B', 6), f('L', 4)], [f('B', 4), f('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

// The six clockwise face turns as cubie permutations + orientation deltas.
const BASIC = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // U
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // R
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] }, // F
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // D
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // L
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] }, // B
];

/** Parse a 54-letter facelet string into cubie form, or null when it names no cube. */
function parseCube(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const cp = new Array(8); const co = new Array(8);
  const ep = new Array(12); const eo = new Array(12);
  const seenC = new Set(); const seenE = new Set();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2);
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j); cp[i] = j; co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]]; const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) { j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); o = 1; }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j); ep[i] = j; eo[i] = o;
  }
  return { cp, co, ep, eo };
}

// ---- The 18 moves as cubie transforms (built by composing the six face turns). ----
// moveCp[m][to]: the corner cubie now at position `to` came from position moveCp[m][to], etc.
const moveCp = []; const moveCo = []; const moveEp = []; const moveEo = [];
{
  for (let m = 0; m < 18; m++) {
    const face = BASIC[(m / 3) | 0];
    const times = (m % 3) + 1;
    let cp = [0, 1, 2, 3, 4, 5, 6, 7]; let co = [0, 0, 0, 0, 0, 0, 0, 0];
    let ep = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]; let eo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let k = 0; k < times; k++) {
      const ncp = new Array(8); const nco = new Array(8);
      const nep = new Array(12); const neo = new Array(12);
      for (let to = 0; to < 8; to++) { const from = face.cp[to]; ncp[to] = cp[from]; nco[to] = (co[from] + face.co[to]) % 3; }
      for (let to = 0; to < 12; to++) { const from = face.ep[to]; nep[to] = ep[from]; neo[to] = (eo[from] + face.eo[to]) % 2; }
      cp = ncp; co = nco; ep = nep; eo = neo;
    }
    moveCp.push(cp); moveCo.push(co); moveEp.push(ep); moveEo.push(eo);
  }
}

// ---- Coordinate helpers ----
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const POW3 = [1, 3, 9, 27, 81, 243, 729];
const BINOM = [];
for (let n = 0; n <= 12; n++) {
  BINOM.push([]);
  for (let k = 0; k <= 4; k++) BINOM[n].push(k < 0 || k > n ? 0 : k === 0 || k === n ? 1 : BINOM[n - 1][k - 1] + BINOM[n - 1][k]);
}

function permIndex(p, n) {
  let idx = 0;
  for (let i = 0; i < n - 1; i++) {
    let c = 0;
    for (let j = i + 1; j < n; j++) if (p[j] < p[i]) c++;
    idx += c * FACT[n - 1 - i];
  }
  return idx;
}
function permDecode(idx, n, out) {
  const avail = [];
  for (let i = 0; i < n; i++) avail.push(i);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const c = (idx / f) | 0;
    idx -= c * f;
    out[i] = avail.splice(c, 1)[0];
  }
  return out;
}
function flipIndex(eo) {
  let idx = 0;
  for (let i = 0; i < 11; i++) idx = idx * 2 + eo[i];
  return idx;
}
function flipDecode(idx, eo) {
  let sum = 0;
  for (let i = 0; i < 11; i++) { eo[i] = (idx >> (10 - i)) & 1; sum += eo[i]; }
  eo[11] = sum & 1;
  return eo;
}
function twistIndex(co) {
  let idx = 0;
  for (let i = 0; i < 7; i++) idx = idx * 3 + co[i];
  return idx;
}
function twistDecode(idx, co) {
  let sum = 0;
  for (let i = 0; i < 7; i++) { co[i] = ((idx / POW3[6 - i]) | 0) % 3; sum += co[i]; }
  co[7] = (3 - (sum % 3)) % 3;
  return co;
}
// Slice coordinate: which 4 of the 12 edge positions hold a slice edge (FR,FL,BL,BR).
// Index 0 = solved (slice edges in positions 8..11).
function sliceIndex(ep) {
  const pos = [];
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) pos.push(i);
  const q = [11 - pos[3], 11 - pos[2], 11 - pos[1], 11 - pos[0]];
  return BINOM[q[3]][4] + BINOM[q[2]][3] + BINOM[q[1]][2] + BINOM[q[0]][1];
}
function sliceDecode(idx, mask) {
  for (let i = 0; i < 12; i++) mask[i] = 0;
  const q = [0, 0, 0, 0];
  for (let k = 4; k >= 1; k--) {
    let n = k - 1;
    while (n < 11 && BINOM[n + 1][k] <= idx) n++;
    q[k - 1] = n;
    idx -= BINOM[n][k];
  }
  for (let t = 0; t < 4; t++) mask[11 - q[t]] = 1;
  return mask;
}

// ---- Move tables for the phase-1 coordinates (18 moves) ----
let flipMove, twistMove, sliceMove; // Int32Array, indexed [coord*18 + move]
// Phase-2 moves: U,U2,U',D,D2,D',R2,L2,F2,B2 (as 18-move numbers).
const P2 = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16];
let cpMove2, epMove2, slMove2; // Int32Array, indexed [coord*10 + k]

function buildMoveTables() {
  flipMove = new Int32Array(2048 * 18);
  twistMove = new Int32Array(2187 * 18);
  sliceMove = new Int32Array(495 * 18);
  const eo = new Array(12); const eo2 = new Array(12);
  const co = new Array(8); const co2 = new Array(8);
  const mask = new Array(12); const mask2 = new Array(12);
  for (let f = 0; f < 2048; f++) {
    flipDecode(f, eo);
    for (let m = 0; m < 18; m++) {
      const me = moveEp[m]; const mo = moveEo[m];
      for (let to = 0; to < 12; to++) eo2[to] = (eo[me[to]] + mo[to]) & 1;
      flipMove[f * 18 + m] = flipIndex(eo2);
    }
  }
  for (let t = 0; t < 2187; t++) {
    twistDecode(t, co);
    for (let m = 0; m < 18; m++) {
      const mc = moveCp[m]; const mo = moveCo[m];
      for (let to = 0; to < 8; to++) co2[to] = (co[mc[to]] + mo[to]) % 3;
      twistMove[t * 18 + m] = twistIndex(co2);
    }
  }
  for (let s = 0; s < 495; s++) {
    sliceDecode(s, mask);
    for (let m = 0; m < 18; m++) {
      const me = moveEp[m];
      for (let to = 0; to < 12; to++) mask2[to] = mask[me[to]];
      // encode mask2: positions of 1s
      const pos = [];
      for (let i = 0; i < 12; i++) if (mask2[i]) pos.push(i);
      const q = [11 - pos[3], 11 - pos[2], 11 - pos[1], 11 - pos[0]];
      sliceMove[s * 18 + m] = BINOM[q[3]][4] + BINOM[q[2]][3] + BINOM[q[1]][2] + BINOM[q[0]][1];
    }
  }
  cpMove2 = new Int32Array(40320 * 10);
  epMove2 = new Int32Array(40320 * 10);
  slMove2 = new Int32Array(24 * 10);
  const p = new Array(8); const p2 = new Array(8);
  const e = new Array(8); const e2 = new Array(8);
  const s4 = new Array(4); const s42 = new Array(4);
  for (let c = 0; c < 40320; c++) {
    permDecode(c, 8, p);
    for (let k = 0; k < 10; k++) {
      const m = P2[k]; const mc = moveCp[m];
      for (let to = 0; to < 8; to++) p2[to] = p[mc[to]];
      cpMove2[c * 10 + k] = permIndex(p2, 8);
    }
  }
  for (let c = 0; c < 40320; c++) {
    permDecode(c, 8, e);
    for (let k = 0; k < 10; k++) {
      const m = P2[k]; const me = moveEp[m];
      for (let to = 0; to < 8; to++) e2[to] = e[me[to]];
      epMove2[c * 10 + k] = permIndex(e2, 8);
    }
  }
  for (let c = 0; c < 24; c++) {
    permDecode(c, 4, s4);
    for (let k = 0; k < 10; k++) {
      const m = P2[k]; const me = moveEp[m];
      for (let to = 0; to < 4; to++) s42[to] = s4[me[8 + to] - 8];
      slMove2[c * 10 + k] = permIndex(s42, 4);
    }
  }
}

// ---- Pruning tables (BFS depths, Int8; -1 = unreachable in the table's move set) ----
let ftPrun, sfPrun, stPrun; // phase 1: flip*2187+twist / slice*2048+flip / slice*2187+twist
let cpDepth, epDepth, slDepth; // phase 2: corner perm / UD-edge perm / slice perm
let cpSlDepth, epSlDepth; // phase 2 combined: (corner perm, slice perm) / (UD-edge perm, slice perm)

function bfsPrun(size, nMoves, next) {
  const table = new Int8Array(size).fill(-1);
  const queue = new Int32Array(size);
  table[0] = 0;
  queue[0] = 0;
  let head = 0; let tail = 1;
  while (head < tail) {
    const idx = queue[head++];
    const d = table[idx];
    for (let m = 0; m < nMoves; m++) {
      const nidx = next(idx, m);
      if (table[nidx] < 0) { table[nidx] = d + 1; queue[tail++] = nidx; }
    }
  }
  return table;
}

function buildPruningTables() {
  ftPrun = bfsPrun(2048 * 2187, 18, (idx, m) => {
    const f = (idx / 2187) | 0; const t = idx % 2187;
    return flipMove[f * 18 + m] * 2187 + twistMove[t * 18 + m];
  });
  sfPrun = bfsPrun(495 * 2048, 18, (idx, m) => {
    const s = (idx / 2048) | 0; const f = idx % 2048;
    return sliceMove[s * 18 + m] * 2048 + flipMove[f * 18 + m];
  });
  stPrun = bfsPrun(495 * 2187, 18, (idx, m) => {
    const s = (idx / 2187) | 0; const t = idx % 2187;
    return sliceMove[s * 18 + m] * 2187 + twistMove[t * 18 + m];
  });
  cpDepth = bfsPrun(40320, 10, (idx, k) => cpMove2[idx * 10 + k]);
  epDepth = bfsPrun(40320, 10, (idx, k) => epMove2[idx * 10 + k]);
  slDepth = bfsPrun(24, 10, (idx, k) => slMove2[idx * 10 + k]);
  // Combined phase-2 tables: strictly tighter than the separate depths above.
  cpSlDepth = bfsPrun(40320 * 24, 10, (idx, k) => {
    const cp = (idx / 24) | 0; const sl = idx % 24;
    return cpMove2[cp * 10 + k] * 24 + slMove2[sl * 10 + k];
  });
  epSlDepth = bfsPrun(40320 * 24, 10, (idx, k) => {
    const ep = (idx / 24) | 0; const sl = idx % 24;
    return epMove2[ep * 10 + k] * 24 + slMove2[sl * 10 + k];
  });
}

// Phase-2 lower bound from the combined pruning tables.
function phase2Heuristic(cp, ep, sl) {
  const a = cpSlDepth[cp * 24 + sl];
  const b = epSlDepth[ep * 24 + sl];
  return a > b ? a : b;
}

// ---- Search ----
// Return codes for the depth-first searches.
const NOTFOUND = 0; const FOUND = 1; const ABORT = 2; const STOP_LEVEL = 3;

let nodes = 0;      // nodes visited in the current attempt
let nodeLimit = 0;  // node budget of the current attempt (deterministic, never the clock)
let p2Start = 0;    // node count when the current phase-2 call started
let p2Cap = 100000; // node cap per phase-2 call (diversifies phase-1 tries)
let maxTries = 300; // phase-1 solutions tried per depth level

const MAXD = 24; // phase-1 depth levels (target depth is at most 13)
const cpSt = new Uint8Array(MAXD * 8);  // corner perm per phase-1 level
const epSt = new Uint8Array(MAXD * 12); // edge perm per phase-1 level
const path1 = new Int8Array(MAXD);      // phase-1 move path

// Phase-2 IDA*: first solution of length <= maxDepth, or -1 (none) / -2 (node budget out)
// / -3 (per-call cap out). Returns the solution length (>= 0) and fills path[0..length).
function phase2Rec(cp, ep, sl, depth, maxDepth, prevFace, path) {
  if (++nodes > nodeLimit) return -2;
  if (nodes - p2Start > p2Cap) return -3;
  if (cp === 0 && ep === 0 && sl === 0) return depth;
  if (depth === maxDepth) return -1;
  const h = phase2Heuristic(cp, ep, sl);
  if (depth + h > maxDepth) return -1;
  for (let k = 0; k < 10; k++) {
    const m = P2[k];
    const face = (m / 3) | 0;
    if (face === prevFace) continue;
    if (prevFace >= 0 && OPP[face] === prevFace && face < prevFace) continue;
    path[depth] = m;
    const r = phase2Rec(cpMove2[cp * 10 + k], epMove2[ep * 10 + k], slMove2[sl * 10 + k], depth + 1, maxDepth, face, path);
    if (r !== -1) return r;
  }
  return -1;
}

// Phase-1 DFS to exactly `target` moves; at each subgroup state found, try phase 2.
function phase1Rec(flip, twist, slice, depth, target, prevFace, maxLen, ctx) {
  if (++nodes > nodeLimit) return ABORT;
  if (depth === target) {
    if (flip === 0 && twist === 0 && slice === 0) {
      const cpOff = depth * 8; const epOff = depth * 12;
      const cpI = permIndex(cpSt.subarray(cpOff, cpOff + 8), 8);
      const epI = permIndex(epSt.subarray(epOff, epOff + 8), 8);
      const slI = permIndex([epSt[epOff + 8] - 8, epSt[epOff + 9] - 8, epSt[epOff + 10] - 8, epSt[epOff + 11] - 8], 4);
      const allow = maxLen - target;
      if (phase2Heuristic(cpI, epI, slI) <= allow) {
        p2Start = nodes;
        const r = phase2Rec(cpI, epI, slI, 0, allow, -1, ctx.p2path);
        if (r >= 0) {
          ctx.solution = [];
          for (let i = 0; i < target; i++) ctx.solution.push(path1[i]);
          for (let i = 0; i < r; i++) ctx.solution.push(ctx.p2path[i]);
          return FOUND;
        }
        if (r === -2) return ABORT;
      }
      ctx.tries++;
      if (ctx.tries >= ctx.maxTries) return STOP_LEVEL;
      return NOTFOUND;
    }
    return NOTFOUND;
  }
  const rem = target - depth;
  const h = Math.max(ftPrun[flip * 2187 + twist], sfPrun[slice * 2048 + flip], stPrun[slice * 2187 + twist]);
  if (h > rem) return NOTFOUND;
  const cpOff = depth * 8; const epOff = depth * 12;
  const ncpOff = (depth + 1) * 8; const nepOff = (depth + 1) * 12;
  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    if (face === prevFace) continue;
    if (prevFace >= 0 && OPP[face] === prevFace && face < prevFace) continue;
    const mc = moveCp[m]; const me = moveEp[m];
    for (let i = 0; i < 8; i++) cpSt[ncpOff + i] = cpSt[cpOff + mc[i]];
    for (let i = 0; i < 12; i++) epSt[nepOff + i] = epSt[epOff + me[i]];
    path1[depth] = m;
    const r = phase1Rec(flipMove[flip * 18 + m], twistMove[twist * 18 + m], sliceMove[slice * 18 + m], depth + 1, target, face, maxLen, ctx);
    if (r !== NOTFOUND) return r;
  }
  return NOTFOUND;
}

// Search for any solution of total length <= maxLen, within the current node budget.
function searchMaxLen(maxLen, flip0, twist0, slice0) {
  const d1min = Math.max(ftPrun[flip0 * 2187 + twist0], sfPrun[slice0 * 2048 + flip0], stPrun[slice0 * 2187 + twist0]);
  const ctx = { tries: 0, maxTries, solution: null, p2path: new Int8Array(32) };
  const d1max = Math.min(13, maxLen);
  for (let d1 = d1min; d1 <= d1max; d1++) {
    ctx.tries = 0;
    const r = phase1Rec(flip0, twist0, slice0, 0, d1, -1, maxLen, ctx);
    if (r === FOUND) return ctx.solution;
    if (r === ABORT) return null;
  }
  return null;
}

// Set up the level-0 search state for a cube; returns its phase-1 coordinates.
function setupCube(cube) {
  for (let i = 0; i < 8; i++) cpSt[i] = cube.cp[i];
  for (let i = 0; i < 12; i++) epSt[i] = cube.ep[i];
  return { flip: flipIndex(cube.eo), twist: twistIndex(cube.co), slice: sliceIndex(cube.ep) };
}

// One bounded search for a solution of length <= maxLen; returns the solution or null.
function attemptLen(coords, maxLen, cap, tries, p2cap) {
  if (cap <= 0) return { sol: null, used: 0 };
  nodes = 0; nodeLimit = cap;
  maxTries = tries; p2Cap = p2cap;
  const sol = searchMaxLen(maxLen, coords.flip, coords.twist, coords.slice);
  return { sol, used: nodes };
}

// Solve one cube within a node budget (no improvement chasing: that is pass 2's job).
// Returns { sol, used }.
function solveCube(cube, budget) {
  const coords = setupCube(cube);
  if (coords.flip === 0 && coords.twist === 0 && coords.slice === 0 && permIndex(cube.cp, 8) === 0 && permIndex(cube.ep, 12) === 0) {
    return { sol: [], used: 0 };
  }
  let used = 0;
  const attempt = (maxLen, cap, tries, p2cap) => {
    const r = attemptLen(coords, maxLen, cap, tries, p2cap);
    used += r.used;
    return r.sol;
  };
  // Chase 20 first (usually reachable now that phase 2 is cheap); bank 21 if it fails.
  let best = attempt(20, Math.floor(budget * 0.55), 100000, 1000000);
  if (best) {
    while (best.length > 16 && used < budget) {
      const cap = Math.min(budget - used, Math.max(200000, Math.floor((budget - used) / 2)), 8000000);
      const better = attempt(best.length - 1, cap, 100000, 1000000);
      if (better) best = better; else break;
    }
  } else {
    best = attempt(21, Math.floor(budget * 0.25), 100000, 1000000);
    if (!best) best = attempt(22, Math.floor(budget * 0.10), 100000, 1000000);
    if (!best) best = attempt(24, budget - used, 100000, 1000000);
    if (!best) best = attempt(26, budget - used, 100000, 1000000);
    // Deeper retry for 20 with whatever budget is left.
    if (best && used < budget) {
      const b20 = attempt(20, budget - used, 100000, 1000000);
      if (b20) {
        best = b20;
        while (best.length > 16 && used < budget) {
          const cap = Math.min(budget - used, Math.max(200000, Math.floor((budget - used) / 2)), 8000000);
          const better = attempt(best.length - 1, cap, 100000, 1000000);
          if (better) best = better; else break;
        }
      }
    }
  }
  return { sol: best, used };
}

// ---- Main driver ----
const TOTAL_NODE_BUDGET = 90000000; // shared node pool for the whole set (deterministic)

function initTables() {
  buildMoveTables();
  buildPruningTables();
}

function main() {
  const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  initTables();
  const ids = readdirSync(I).sort();
  const cubes = new Map();
  for (const id of ids) {
    try {
      const cube = parseCube(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
      if (cube) cubes.set(id, cube);
    } catch {
      // unparsable cube: answered with an empty (valid-format) solution below
    }
  }
  let pool = TOTAL_NODE_BUDGET;
  const sols = new Map();
  let remaining = ids.length;
  for (const id of ids) {
    const cube = cubes.get(id);
    if (cube) {
      const share = Math.floor(pool / remaining);
      const cap = Math.min(pool, share * 2);
      const r = solveCube(cube, cap);
      pool -= r.used;
      sols.set(id, r.sol);
    }
    remaining--;
  }
  for (const id of ids) {
    const sol = sols.get(id);
    mkdirSync(join(O, id), { recursive: true });
    writeFileSync(join(O, id, 'solution.txt'), (sol ?? []).map(moveName).join(' ') + '\n');
  }
}

main();
