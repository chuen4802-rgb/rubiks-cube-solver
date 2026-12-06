// Entry point: node /bot/main.ts. Reads /input/<id>/cube.txt for every instance
// and writes /output/<id>/solution.txt (a move string in the half-turn metric).
// Deterministic: every budget is a node count, never the clock, so two runs
// write the same bytes.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildMoveTables, buildPruneTables, solveBest, cubeFromFacelets, isSolved, applyMove, moveName } from './solver.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

buildMoveTables();
buildPruneTables();

for (const id of readdirSync(I).sort()) {
  const cube = cubeFromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  let moves = [];
  if (cube !== null) {
    // Main search: branch-and-bound two-phase, accepts anything up to 22 moves
    // and keeps improving while the node budget lasts.
    let res = solveBest(cube, { globalCap: 60000000, attemptCap: 500000, maxAttempts: 15000, maxD1: 12 });
    // Relaxed retry (same node bound): more phase-1 states, accepts up to 30
    // moves, so a cube the main search misses still gets a solving answer.
    if (res === null) res = solveBest(cube, { globalCap: 60000000, attemptCap: 500000, maxAttempts: 100000, maxD1: 12, targetLen: 31 });
    if (res !== null) {
      // Verify before writing: never emit an unverified non-empty answer.
      const cp = cube.cp.slice(), co = cube.co.slice(), ep = cube.ep.slice(), eo = cube.eo.slice();
      for (const m of res.moves) applyMove(cp, co, ep, eo, m);
      if (isSolved(cp, co, ep, eo)) moves = res.moves;
    }
  }
  // An empty solution is still the stated format (worth 0 points, but the
  // instance stays answered); it is only used when no solving answer was found.
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
