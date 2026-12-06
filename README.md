[![Competition](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![Rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/jawaddevisser-coder/makefun-rubiks-solver-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![Reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/jawaddevisser-coder/makefun-rubiks-solver-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

# Rubik's Cube Solver — make.fun `rubiks-cube-solver-01-run-20261206`

A from-scratch two-phase (Kociemba) Rubik's Cube solver in a single `main.ts`
(Node 22, stdlib only, no network, no third-party packages). It reads the 10
scrambled cubes of a set from `/input/<id>/cube.txt` and writes a solving move
string for each to `/output/<id>/solution.txt`.

## How it works

- **Coordinates**: edge flip (2048), corner twist (2187), UD-slice (495) for
  phase 1; corner permutation (40320), UD-edge permutation (40320) and slice
  permutation (24) for phase 2.
- **Pruning tables built at runtime** (the repo stays far under the 1 MiB cap):
  phase-1 pairwise tables flip×twist, slice×flip, slice×twist, plus phase-2
  combined tables (corner×slice, edge×slice) that make phase-2 search ~10×
  cheaper than separate depth tables.
- **Search**: two-phase IDA* that chases short solutions — 20 moves first,
  then 21/22/24 as fallback, then improvement passes toward 19/18 — all under
  deterministic **node-count budgets** (never the wall clock), so two runs of
  the program produce byte-identical outputs.

## Local verification (practice set, kit scorer)

| | Score (of 1,000,000) |
|---|---|
| House baseline two-phase 1.0.0 | **585,405** |
| This entry | **658,343** |

All 10 practice instances solved (passed 1, answered 10/10); solution lengths
20, 20, 20, 20, 19, 20, 21, 18, 20, 21 (mean 19.9 vs baseline mean 21.7).
`grade-local` (process driver): both executions ~13.4 s of the 60 s wall
budget (23%), L1 regrade reproduced byte for byte. See `CHECK.md` for details.

## Run locally

```sh
mkdir -p out
MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
