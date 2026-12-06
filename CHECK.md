# CHECK — rubiks-cube-solver-01-run-20261206

## Entry
- Dir: `~/workspace/makefun-micro/rubiks-solver-20261206/`
- Repo (untuk submit): `makefun-rubiks-solver-20261206`
- Judul submit yang diusulkan: **"Two-Phase Kociemba Solver — 658k Practice"**
  (alternatif pendek: "Kociemba Two-Phase Solver")
- Kompetisi: `rubiks-cube-solver-01-run-20261206`, $150, tenggat 8 Des 2026 07:00 WIB.
- entry_fee: TIDAK ADA (tidak ada di `competition.yaml`, RULES tidak menyebut fee) — GRATIS.

## File
| File | Bytes | Keterangan |
|---|---|---|
| `main.ts` | 20.060 | Solver (single file, Node 22, stdlib-only) |
| `README.md` | 2.254 | 3 live badge make.fun + deskripsi |
| `LICENSE` | 1.106 | MIT, baris pertama `SPDX-License-Identifier: MIT` |
| `.makefun/owner.json` | 57 | `{"wallet":"9RczDY3e7sV6YEusSVXdZwgVMAfCP1wSFXiP9ZXqVegv"}` |
| `ANALYSIS.md` | 4.671 | Analisa pra-build (metrik, baseline, strategi) |
| `CHECK.md` | — | File ini |
| **Total repo (grade-local final)** | **31.810 byte / 6 file** | Dihitung grader; jauh di bawah batas 1 MiB (1.048.576). |

Catatan: `freshness.json` TIDAK ditulis (kerja pipeline, sesuai instruksi).

## Desain solver (fresh dari nol, ditulis via muse.write)
- Two-phase Kociemba dari nol: koordinat flip/twist/slice (fase 1),
  corner-perm / UD-edge-perm / slice-perm (fase 2).
- Tabel pruning dibangun runtime (BFS): fase 1 flip×twist, slice×flip,
  slice×twist; fase 2 gabungan corner×slice + edge×slice (10× lebih murah
  daripada tabel depth terpisah — diukur: phase-2 allow-13 3,05M → 287k node).
- Pencarian IDA* dua fase: kejar 20 move dulu, fallback 21/22/24/26,
  lalu improvement ke 19/18. Anggaran berbasis **node count** (deterministik),
  bukan jam dinding — dua eksekusi menghasilkan byte identik.
- Bug yang ditemukan & diperbaiki saat verifikasi: tabel move `Int16Array`
  overflow untuk indeks permutasi > 32767 (40320) → diganti `Int32Array`.

## Verifikasi lokal (practice set, kit scorer)
- Baseline house two-phase 1.0.0 (dijalankan dari kit): **585.405**
  (solusi 22,22,22,22,20,22,22,22,22,21; mean 21,7 move).
- **Entry ini: 658.343 — mengalahkan baseline +72.938 (+12,5%).**
  passed=1, answered=10/10, semua instance solved.
  Panjang solusi: i001 20, i002 20, i003 20, i004 20, i005 19, i006 20,
  i007 21, i008 18, i009 20, i010 21 (mean 19,9).
  Poin per instance: 712000, 592000, 650000, 592000, 767313, 592000,
  664399, 755556, 650000, 608163.
- `grade-local --driver process`: eksekusi 1 = 13,4 dtk, eksekusi 2 = 13,5 dtk
  dari wall budget 60 dtk (23% — di dalam sepertiga yang dianjurkan kit);
  L1 regrade reproduced byte for byte; eligible ranked yes, prize yes.
- Determinisme: dua run manual `diff -r` → identik.
- Validitas solusi: scorer kit memverifikasi tiap solusi menyelesaikan kubus
  (semua poin > 0); replay solusi baseline i001 lewat koordinat solver juga
  memverifikasi mesin koordinat (mencapai subgrup H setelah 9 move, solved
  setelah 22 move).

## Risiko / catatan untuk koordinator
- Runtime lokal ~13,5 dtk; mesin grader (gVisor, shared) bisa 2–3× lebih
  lambat → estimasi ~27–40 dtk, masih di bawah wall 60 dtk, tapi tanpa
  margin besar. Anggaran node total 90M sudah konservatif; jangan naikkan.
- Set final (scored) di-draw dari round drand lain — skor final bisa
  berbeda dari practice; struktur solver sama (tidak overfit ke practice:
  tidak ada tuning per-instance, hanya anggaran global).
- JANGAN upload/submit/bundle dari sisi builder — itu kerja koordinator+parent.
