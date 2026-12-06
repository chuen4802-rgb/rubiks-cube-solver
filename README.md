# Rubik's Cube Solver — make.fun `rubiks-cube-solver-01-run-20261206`

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
![Node: 22](https://img.shields.io/badge/Node-22-green.svg)
![Solver: two-phase](https://img.shields.io/badge/Solver-two--phase-blue.svg)

One program (`main.ts`, Node 22, no dependencies, no network) that solves
every scrambled 3x3x3 cube in a set of 10, as short as it can within a fixed
amount of work.

## How it works

Herbert Kociemba's two-phase algorithm, implemented from scratch in
`solver.mjs`:

- **Phase 1** brings the cube into the subgroup H (corners and edges oriented,
  slice edges in the slice) with an IDA\* search guided by two BFS pruning
  tables, `(slice, twist)` and `(slice, flip)`.
- **Phase 2** solves inside H using only the 10 moves that preserve it
  (U/D quarter turns and R2/L2/F2/B2), guided by two more pruning tables,
  `(slice perm, corner perm)` and `(slice perm, edge perm)`.
- All move tables and pruning tables are **generated at runtime** from the
  cubie model (about 2 seconds), so the repository stays far under the 1 MiB
  cap and ships no lookup data.
- **Branch and bound:** phase-1 paths into H are enumerated depth-first and
  every H state is tried with phase 2 under iterative deepening, so each state
  yields its true shortest phase-2 length and the best total found so far only
  ever improves. A phase-2 attempt that finds nothing is node-capped, so one
  hopeless state cannot eat the cube's budget.
- **Deterministic:** every budget is a node count, never the wall clock, so two
  executions write the same bytes. A relaxed retry (more phase-1 states, up to
  30 moves) runs only if the main search finds nothing, and an empty solution
  (still the stated format) is the last resort, so every instance is answered.

## Practice-set results (official scorer)

| instance | par | moves | points |
|----------|-----|-------|--------|
| i001 | 16 | 20 | 712 |
| i002 | 14 | 20 | 592 |
| i003 | 15 | 20 | 650 |
| i004 | 14 | 21 | 556 |
| i005 | 16 | 20 | 712 |
| i006 | 14 | 20 | 592 |
| i007 | 16 | 21 | 664 |
| i008 | 15 | 18 | 756 |
| i009 | 15 | 19 | 699 |
| i010 | 15 | 20 | 650 |

**Score 658,213 / 1,000,000** (10/10 answered, passed) — vs the house
baseline (make.fun's own two-phase 1.0.0, first solution up to 22 moves),
which scores **585,405** on the same practice set with ten 20–22-move
solutions. This entry's solutions are 18–21 moves.

## Run it

```sh
node main.ts   # reads /input/<id>/cube.txt, writes /output/<id>/solution.txt
```

`MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` override the paths (as the kit's
starter does). Whole-set runtime on the practice set is about 20 seconds on
one CPU, inside the 60-second wall budget.

## License

MIT — see [LICENSE](LICENSE).
