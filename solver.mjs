// Kociemba two-phase Rubik's cube solver, implemented from the published
// algorithm (own code). Puzzle move definitions follow the competition kit's
// published spec (generator/subject/cube.mjs): faces U R F D L B, move number
// m = face*3 + power (0 quarter, 1 half, 2 counter-quarter).
const FACES = 'URFDLB';

// The six basic quarter turns as cubie permutations + orientation deltas.
// cp/co over corners URF UFL ULB UBR DFR DLF DBL DRB (0..7);
// ep/eo over edges UR UF UL UB DR DF DL DB FR FL BL BR (0..11).
const BASIC = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // U
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // R
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] }, // F
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // D
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // L
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] }, // B
];

// Compose: apply move A then move B (cubie arrays). Returns new {cp,co,ep,eo}.
function composeMove(A, B) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let to = 0; to < 8; to++) { const f = B.cp[to]; cp[to] = A.cp[f]; co[to] = (A.co[f] + B.co[to]) % 3; }
  for (let to = 0; to < 12; to++) { const f = B.ep[to]; ep[to] = A.ep[f]; eo[to] = (A.eo[f] + B.eo[to]) % 2; }
  return { cp, co, ep, eo };
}
const IDMOVE = { cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
// The 18 moves: m = face*3 + power, power 0/1/2 = quarter/half/counter.
const MOVE18 = [];
for (let f = 0; f < 6; f++) for (let p = 0; p < 3; p++) {
  let m = IDMOVE;
  for (let k = 0; k <= p; k++) m = composeMove(m, BASIC[f]);
  MOVE18.push(m);
}
// Apply move m to cubie arrays in place.
function applyMove(cp, co, ep, eo, m) {
  const M = MOVE18[m];
  const ncp = new Array(8), nco = new Array(8), nep = new Array(12), neo = new Array(12);
  for (let to = 0; to < 8; to++) { const f = M.cp[to]; ncp[to] = cp[f]; nco[to] = (co[f] + M.co[to]) % 3; }
  for (let to = 0; to < 12; to++) { const f = M.ep[to]; nep[to] = ep[f]; neo[to] = (eo[f] + M.eo[to]) % 2; }
  for (let i = 0; i < 8; i++) { cp[i] = ncp[i]; co[i] = nco[i]; }
  for (let i = 0; i < 12; i++) { ep[i] = nep[i]; eo[i] = neo[i]; }
}

// ---- small combinatorics ----
const CNK = [];
for (let n = 0; n <= 12; n++) {
  CNK.push(new Array(13).fill(0));
  for (let k = 0; k <= n && k <= 12; k++) CNK[n][k] = k === 0 || k === n ? 1 : CNK[n - 1][k - 1] + CNK[n - 1][k];
}
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

// ---- coordinates ----
function twistOf(co) { let t = 0; for (let i = 6; i >= 0; i--) t = t * 3 + co[i]; return t; }
function coFromTwist(t) {
  const co = new Array(8).fill(0); let s = 0;
  for (let i = 0; i < 7; i++) { co[i] = t % 3; s += co[i]; t = (t / 3) | 0; }
  co[7] = (3 - (s % 3)) % 3; return co;
}
function flipOf(eo) { let f = 0; for (let i = 10; i >= 0; i--) f = f * 2 + eo[i]; return f; }
function eoFromFlip(f) {
  const eo = new Array(12).fill(0); let s = 0;
  for (let i = 0; i < 11; i++) { eo[i] = f % 2; s += eo[i]; f = (f / 2) | 0; }
  eo[11] = s % 2; return eo;
}
// Slice: positions of the 4 slice edges (ep values 8..11) among 12 slots.
// Rank = C(p3,4)+C(p2,3)+C(p1,2)+C(p0,1) for sorted positions p0<p1<p2<p3.
// Solved cube has slice edges at positions 8,9,10,11 -> rank 494.
const SLICE_SOLVED = 494;
function sliceOf(ep) {
  const pos = [];
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) pos.push(i);
  return CNK[pos[3]][4] + CNK[pos[2]][3] + CNK[pos[1]][2] + CNK[pos[0]][1];
}
function epFromSlice(s) {
  const pos = [];
  for (let k = 4; k >= 1; k--) {
    let n = k - 1;
    while (n + 1 <= 12 && CNK[n + 1][k] <= s) n++;
    pos.push(n); s -= CNK[n][k];
  }
  pos.sort((a, b) => a - b);
  const ep = new Array(12); let si = 0, oi = 0;
  for (let i = 0; i < 12; i++) ep[i] = pos.includes(i) ? 8 + si++ : oi++;
  return ep;
}
// Factorial number system (Lehmer code) for permutations.
function permIndex(p) {
  let idx = 0;
  for (let i = 0; i < p.length; i++) {
    let c = 0; for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) c++;
    idx += c * FACT[p.length - 1 - i];
  }
  return idx;
}
function permFromIndex(idx, n) {
  const avail = []; for (let i = 0; i < n; i++) avail.push(i);
  const p = new Array(n);
  for (let i = 0; i < n; i++) { const f = FACT[n - 1 - i]; const q = (idx / f) | 0; p[i] = avail.splice(q, 1)[0]; idx -= q * f; }
  return p;
}
function cpIndex(cp) { return permIndex(cp); }
function ep8Index(ep) { return permIndex(ep.slice(0, 8)); } // U/D edges only
function spIndex(ep) { return permIndex(ep.slice(8).map((v) => v - 8)); } // slice edges only

// ---- facelet string -> cubie cube (Kociemba order, spec layout) ----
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
function cubeFromFacelets(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  const seenC = new Set(), seenE = new Set();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]], col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2);
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j); cp[i] = j; co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]], b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b); let o = 0;
    if (j < 0) { j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); o = 1; }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j); ep[i] = j; eo[i] = o;
  }
  return { cp, co, ep, eo };
}
function isSolved(cp, co, ep, eo) {
  for (let i = 0; i < 8; i++) if (cp[i] !== i || co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (ep[i] !== i || eo[i] !== 0) return false;
  return true;
}
const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

// ---- move tables (built from the cubie model) ----
// Phase-1 moves: all 18. Phase-2 moves: the 10 that keep the cube in H.
const H_MOVES = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16]; // U U2 U' D D2 D' R2 L2 F2 B2
const OPP = [3, 4, 5, 0, 1, 2]; // opposite face

let TWIST_MOVE, FLIP_MOVE, SLICE_MOVE, CP_MOVE, EP_MOVE, SP_MOVE;
function buildMoveTables() {
  TWIST_MOVE = new Uint16Array(2187 * 18);
  FLIP_MOVE = new Uint16Array(2048 * 18);
  SLICE_MOVE = new Uint16Array(495 * 18);
  CP_MOVE = new Uint16Array(40320 * 10);
  EP_MOVE = new Uint16Array(40320 * 10);
  SP_MOVE = new Uint8Array(24 * 10);
  const idCp = [0, 1, 2, 3, 4, 5, 6, 7], idEp = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  for (let t = 0; t < 2187; t++) {
    const co = coFromTwist(t);
    for (let m = 0; m < 18; m++) {
      const cp = idCp.slice(), cc = co.slice(), ep = idEp.slice(), eo = new Array(12).fill(0);
      applyMove(cp, cc, ep, eo, m);
      TWIST_MOVE[t * 18 + m] = twistOf(cc);
    }
  }
  for (let f = 0; f < 2048; f++) {
    const eo = eoFromFlip(f);
    for (let m = 0; m < 18; m++) {
      const cp = idCp.slice(), co = new Array(8).fill(0), ep = idEp.slice(), ee = eo.slice();
      applyMove(cp, co, ep, ee, m);
      FLIP_MOVE[f * 18 + m] = flipOf(ee);
    }
  }
  for (let s = 0; s < 495; s++) {
    const ep = epFromSlice(s);
    for (let m = 0; m < 18; m++) {
      const cp = idCp.slice(), co = new Array(8).fill(0), ee = ep.slice(), eo = new Array(12).fill(0);
      applyMove(cp, co, ee, eo, m);
      SLICE_MOVE[s * 18 + m] = sliceOf(ee);
    }
  }
  for (let c = 0; c < 40320; c++) {
    const cp = permFromIndex(c, 8);
    for (let k = 0; k < 10; k++) {
      const cc = cp.slice(), co = new Array(8).fill(0), ep = idEp.slice(), eo = new Array(12).fill(0);
      applyMove(cc, co, ep, eo, H_MOVES[k]);
      CP_MOVE[c * 10 + k] = permIndex(cc);
    }
  }
  for (let e = 0; e < 40320; e++) {
    const e8 = permFromIndex(e, 8);
    for (let k = 0; k < 10; k++) {
      const cp = idCp.slice(), co = new Array(8).fill(0), ep = e8.concat([8, 9, 10, 11]), eo = new Array(12).fill(0);
      applyMove(cp, co, ep, eo, H_MOVES[k]);
      EP_MOVE[e * 10 + k] = permIndex(ep.slice(0, 8));
    }
  }
  for (let s = 0; s < 24; s++) {
    const sp = permFromIndex(s, 4);
    for (let k = 0; k < 10; k++) {
      const cp = idCp.slice(), co = new Array(8).fill(0), ep = [0, 1, 2, 3, 4, 5, 6, 7].concat(sp.map((v) => v + 8)), eo = new Array(12).fill(0);
      applyMove(cp, co, ep, eo, H_MOVES[k]);
      SP_MOVE[s * 10 + k] = permIndex(ep.slice(8).map((v) => v - 8));
    }
  }
}

// ---- pruning tables (BFS distances in coordinate subspaces) ----
function bfsFrom(size, moves, start, next) {
  const dist = new Int8Array(size).fill(-1);
  const queue = new Int32Array(size);
  let head = 0, tail = 0;
  dist[start] = 0; queue[tail++] = start;
  while (head < tail) {
    const cur = queue[head++];
    const d = dist[cur];
    for (let k = 0; k < moves; k++) {
      const nxt = next(cur, k);
      if (dist[nxt] < 0) { dist[nxt] = d + 1; queue[tail++] = nxt; }
    }
  }
  return dist;
}
let PRUNE_ST, PRUNE_SF, PRUNE_SC, PRUNE_SE;
function buildPruneTables() {
  // Phase 1: (slice, twist) and (slice, flip); solved state is slice=494, twist=0, flip=0.
  PRUNE_ST = bfsFrom(495 * 2187, 18, 494 * 2187 + 0, (cur, m) => {
    const sl = (cur / 2187) | 0, tw = cur % 2187;
    return SLICE_MOVE[sl * 18 + m] * 2187 + TWIST_MOVE[tw * 18 + m];
  });
  PRUNE_SF = bfsFrom(495 * 2048, 18, 494 * 2048 + 0, (cur, m) => {
    const sl = (cur / 2048) | 0, fl = cur % 2048;
    return SLICE_MOVE[sl * 18 + m] * 2048 + FLIP_MOVE[fl * 18 + m];
  });
  // Phase 2: (slice perm, corner perm) and (slice perm, edge perm); solved state is 0.
  PRUNE_SC = bfsFrom(24 * 40320, 10, 0, (cur, k) => {
    const sp = (cur / 40320) | 0, cp = cur % 40320;
    return SP_MOVE[sp * 10 + k] * 40320 + CP_MOVE[cp * 10 + k];
  });
  PRUNE_SE = bfsFrom(24 * 40320, 10, 0, (cur, k) => {
    const sp = (cur / 40320) | 0, ep = cur % 40320;
    return SP_MOVE[sp * 10 + k] * 40320 + EP_MOVE[ep * 10 + k];
  });
}

// ---- two-phase search ----
// Node budgets are deterministic (counts work, never the clock). Two limits:
// a global per-cube limit (budget.limit) and a per-phase-2-attempt limit
// (budget.attemptCap); hitting the attempt cap only abandons that attempt.
const budget = { nodes: 0, limit: 0, aborted: false, attemptStart: 0, attemptCap: Infinity, attemptHit: false };
function tick() {
  budget.nodes++;
  if (budget.nodes > budget.limit) { budget.aborted = true; return true; }
  if (budget.nodes - budget.attemptStart > budget.attemptCap) { budget.attemptHit = true; return true; }
  return false;
}

// Phase 2: from (cp, ep, sp) in H to solved using the 10 H-moves.
// path: array collecting move numbers (phase-2 part). Returns true on success.
function search2(cp, ep, sp, depth, limit, prevFace, prevPrevFace, path) {
  if (tick()) return false;
  const h = Math.max(PRUNE_SC[sp * 40320 + cp], PRUNE_SE[sp * 40320 + ep]);
  if (h === 0) return true;
  if (depth + h > limit || depth === limit) return false;
  for (let k = 0; k < 10; k++) {
    const m = H_MOVES[k], face = (m / 3) | 0;
    if (face === prevFace) continue;
    if (face === OPP[prevFace] && prevPrevFace === face) continue;
    path.push(m);
    if (search2(CP_MOVE[cp * 10 + k], EP_MOVE[ep * 10 + k], SP_MOVE[sp * 10 + k], depth + 1, limit, face, prevFace, path)) return true;
    path.pop();
    if (budget.aborted || budget.attemptHit) return false;
  }
  return false;
}

// Solve one cube: enumerate phase-1 paths into H (depth-first, pruned by the
// phase-1 tables, up to maxD1 deep) and, at every H node, run phase 2 looking
// for a total strictly shorter than the best found so far (branch and bound).
// A phase-2 attempt that finds nothing is capped, so one hopeless H state
// cannot eat the cube's whole node budget. opts.targetLen is the first total
// accepted (default 23, i.e. anything up to 22 moves). Returns
// { moves, depth, nodes, attempts } or null.
function solveBest(cube, opts = {}) {
  const tw0 = twistOf(cube.co), fl0 = flipOf(cube.eo), sl0 = sliceOf(cube.ep);
  const cp0 = cpIndex(cube.cp), ep0 = ep8Index(cube.ep), sp0 = spIndex(cube.ep);
  const lb = Math.max(PRUNE_ST[sl0 * 2187 + tw0], PRUNE_SF[sl0 * 2048 + fl0])
    + Math.max(PRUNE_SC[sp0 * 40320 + cp0], PRUNE_SE[sp0 * 40320 + ep0]);
  if (lb === 0) return { moves: [], depth: 0, nodes: 0, attempts: 0 };
  const globalCap = opts.globalCap ?? 60000000;
  const attemptCap = opts.attemptCap ?? 500000;
  const maxAttempts = opts.maxAttempts ?? 15000;
  const maxD1 = opts.maxD1 ?? 12;
  budget.nodes = 0; budget.limit = globalCap; budget.aborted = false;
  budget.attemptCap = Infinity; budget.attemptHit = false;
  let best = null, bestLen = opts.targetLen ?? 23, attempts = 0, stopped = false;
  const path1 = [];
  function enum1(tw, fl, sl, depth, prevFace, prevPrevFace) {
    if (stopped || budget.aborted) return;
    if (tick()) return;
    const h = Math.max(PRUNE_ST[sl * 2187 + tw], PRUNE_SF[sl * 2048 + fl]);
    if (h === 0) {
      if (attempts < maxAttempts) {
        const cp = cube.cp.slice(), co = cube.co.slice(), ep = cube.ep.slice(), eo = cube.eo.slice();
        for (const m of path1) applyMove(cp, co, ep, eo, m);
        const c = cpIndex(cp), e = ep8Index(ep), s = spIndex(ep);
        const h2 = Math.max(PRUNE_SC[s * 40320 + c], PRUNE_SE[s * 40320 + e]);
        if (depth + h2 < bestLen) {
          attempts++;
          // Iterative deepening on phase 2: try limits h2, h2+1, ... so the
          // first success is this state's TRUE shortest phase-2 length
          // (a single DFS with a loose limit returns a needlessly long one,
          // which would poison the branch-and-bound bound for later states).
          for (let lim = h2; lim < bestLen - depth; lim++) {
            budget.attemptStart = budget.nodes; budget.attemptCap = attemptCap; budget.attemptHit = false;
            const path2 = [];
            const ok = search2(c, e, s, 0, lim, prevFace, prevPrevFace, path2);
            budget.attemptCap = Infinity;
            if (ok && !budget.aborted) { best = path1.slice().concat(path2); bestLen = depth + path2.length; break; }
            if (budget.aborted || budget.attemptHit) break; // capped: abandon this state
          }
        }
      } else stopped = true;
      if (depth === maxD1 || stopped || budget.aborted) return;
    }
    if (depth + h > maxD1 || depth === maxD1) return;
    for (let m = 0; m < 18; m++) {
      const face = (m / 3) | 0;
      if (face === prevFace) continue;
      if (face === OPP[prevFace] && prevPrevFace === face) continue;
      path1.push(m);
      enum1(TWIST_MOVE[tw * 18 + m], FLIP_MOVE[fl * 18 + m], SLICE_MOVE[sl * 18 + m], depth + 1, face, prevFace);
      path1.pop();
      if (stopped || budget.aborted) return;
    }
  }
  enum1(tw0, fl0, sl0, 0, -1, -1);
  if (best !== null) return { moves: best, depth: bestLen, nodes: budget.nodes, attempts };
  return null;
}

export { buildMoveTables, buildPruneTables, solveBest, cubeFromFacelets, isSolved, applyMove, moveName };
