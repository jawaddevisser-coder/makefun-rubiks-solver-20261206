# ANALISIS — rubiks-cube-solver-01-run-20261206

## Kompetisi
- Slug: `rubiks-cube-solver-01-run-20261206`, hadiah $150 (juara 1 $30, 50 tempat).
- Tenggat: 8 Des 2026 07:00 WIB (2026-12-08T00:00Z). Entry dibuka 6 Des 00:00Z.
- **entry_fee: TIDAK ADA** — tidak ada field entry_fee di `competition.yaml`,
  RULES tidak menyebut fee; ini bounty kode GRATIS. Lanjut bangun.
- Deliverable: `main.ts` di root repo, dijalankan `node /bot/main.ts` (Node 22,
  type-stripping; plain JS boleh). Stdlib Node saja, tanpa network, tanpa package.
- Input: `/input/i001..i010/cube.txt` (string facelet 54 huruf, urutan Kociemba
  U,R,F,D,L,B). Output: `/output/<id>/solution.txt` (≤1024 byte, move dipisah spasi).
- Runtime: 60 detik wall untuk SELURUH set 10 kubus, 1 CPU, 512 MB.
  Dijalankan 2x dan output harus identik byte-per-byte → **anggaran kerja harus
  berbasis jumlah node (deterministik), BUKAN jam dinding** (dilarang baca jam
  sebagai sumber variasi).
- Repo ≤ 1 MiB total → tabel lookup besar TIDAK bisa dikirim sebagai file;
  semua tabel harus dibangun saat runtime dari kode.

## Metrik penilaian
- Per instance: solved → `200 + 800 * min(1, par/moves)^2` poin (0–1000).
  `par = panjang scramble − 2` (14–16; scramble 16–18 move, tanpa tetangga
  yang saling meniadakan). Tidak solved → 0.
- Skor total = `1000 × rata-rata poin 10 instance`, dibulatkan half-up (0–1.000.000).
- `passed = 1` hanya bila SEMUA instance terjawab dalam format → syarat hadiah.
- Hadiah butuh skor **strictly di atas baseline** house two-phase 1.0.0.

## Baseline yang harus dikalahkan (diukur lokal, practice set)
- House baseline = cubejs two-phase, solusi PERTAMA ≤ 22 move, tanpa pencarian
  lebih panjang. Diukur di practice set dengan scorer kit:
  - **Skor baseline practice: 585.405** (passed 1, answered 10/10).
  - Panjang solusi: 22,22,22,22,20,22,22,22,22,21 (rata-rata 21,7 move).
  - Poin per instance: par 14 → ~524 @22 move; par 15 → ~572 @22; par 16 → ~623 @22.
- Target agar menang: rata-rata ≤ 20 move sudah memberi ~650.000
  (par 15 @20 move = 650; par 14 @20 = 592; par 16 @20 = 712).
  Rata-rata 19 move → ~700.000; 18 move → ~770.000.

## Strategi solver (fresh dari nol, two-phase Kociemba)
Pendekatan: implementasi two-phase Kociemba dari nol (koordinat cubie standar),
DENGAN pencarian yang mengejar solusi TERPENDEK, bukan solusi pertama:
1. **Fase 1** — capai subgrup H (semua edge/corner terorientasi, edge slice UD
   di tempatnya). Koordinat: flip (2048), twist (2187), slice (495).
   Tabel pruning gabungan (dibangun runtime via BFS, Int8Array):
   flipTwist (2048×2187), sliceFlip (495×2048), sliceTwist (495×2187);
   heuristik = max ketiganya. Estimasi biaya build ~5–8 detik sekali per run
   (dibagi 10 kubus) — masih muat dalam 60 detik.
2. **Fase 2** — di dalam H, hanya 10 move (U/D quarter+half, R2/L2/F2/B2).
   Koordinat: corner perm (40320), edge perm U/D (40320), slice perm (24);
   tabel depth terpisah, heuristik = max ketiganya.
3. **Pencarian**: IDA* dua fase dengan deepening pada PANJANG TOTAL.
   Untuk tiap kubus: coba maxLen 20 dulu (target skor ~650/instance); bila
   ketemu, coba 19, lalu 18, dst selama anggaran node tersisa; bila 20 gagal,
   naik ke 21, 22, 24 (fallback — solusi valid selalu lebih baik dari 0).
   Anggaran per kubus berbasis node count (deterministik), dibagi rata
   10 kubus, dengan sisa anggaran dialihkan ke kubus berikutnya bila cepat selesai.
4. **Keamanan**: bila pencarian habis anggaran tanpa solusi, fallback ke
   maxLen lebih besar; paling akhir tulis string kosong (format valid, 0 poin)
   — tapi targetnya itu tidak pernah terjadi (two-phase maxLen 24 praktis
   selalu menemukan solusi).

## Kenapa ini bisa mengalahkan baseline
- Baseline berhenti di solusi pertama ≤ 22 move (rata-rata 21,7 di practice).
- Two-phase dengan pruning tables penuh + deepening panjang total secara
  sistematis menemukan solusi 19–20 move untuk scramble 16–18 move
  (optimal untuk scramble segitu biasanya 15–18; two-phase yang baik
  mencapai 19–20 dengan cepat). Selisih 2 move ≈ +70–120 poin/instance.
- Run 29 Nov (pendekatan setara) mencetak skor lokal 711 vs baseline 565 (+26%)
  — bukti pendekatan ini bekerja pada distribusi instance yang sama.
- Risiko utama: waktu build tabel + pencarian di mesin grader (gVisor, lebih
  lambat). Mitigasi: anggaran node konservatif, target total lokal ≤ ~25 detik
  (sepertiga–setengah dari 60 detik), dan fallback maxLen besar agar selalu
  ada jawaban valid.

## Keputusan
LANJUT BANGUN. Target lokal: skor practice > 650.000, total runtime < 30 detik,
semua 10 instance solved.
