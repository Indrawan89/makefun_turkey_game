# PROGRESS — Gobble Run: The Great Turkey Escape (turkey-run-game-01)

## ATM: apa yang diamati, ditiru, dimodifikasi

- **Board tidak bisa diintip:** ronde blind, `GET /api/competitions/turkey-run-game-01/rounds/board`
  mengembalikan `board: "hidden"`; ronde 1 sudah menilai **4.864 entry**. Tidak ada resep
  top entry yang terlihat — ATM memakai starter kit sebagai acuan.
- **Starter = house game #2 ("Turkey Dodge"):** dodge vertikal sederhana — kalkun geser
  kiri-kanan, hindari pisau jatuh, tangkap jagung, tanpa suara, tanpa petani, tanpa oven,
  tanpa stage, tanpa ending "escaped". Dossier-nya byte-identik dengan house game #2,
  jadi menyerahkan starter apa adanya berarti bermain sebagai house game itu sendiri.
- **Yang ditiru dari starter (jujur):** layout repo (main.ts + vendor/makefun-game.ts +
  game/ + screenshots/ + shots.json), pola `?shot=` + autopilot untuk screenshot
  deterministik, loop fixed-step 1/60 dtk, renderer canvas 1280×720.
- **Yang dimodifikasi / ditambah (target mengalahkan starter di semua kriteria juri):**
  - Genre: side-scrolling **runner** (bukan dodge vertikal). Kalkun lari ke kanan,
    dunia bergeser ke kiri — adegan "kabur" terbaca sekilas.
  - **Petani mengejar dari belakang** (gap dalam piksel, HUD "FARMER … m BACK", tanda "!"
    saat dekat, "?" saat ia menggeledah tumpukan jerami). Tertangkap = game over.
  - **4 stage yang makin sulit:** Farmyard → The Barn → The Kitchen → The Woods,
    masing-masing palet + latar sendiri (ladang emas, interior lumbung, dapur ubin,
    hutan senja + kunang-kunang).
  - **Oven dengan jet api berwaktu** (stage dapur) + **pisau carving yang dilempar petani**
    (mulai stage lumbung) — dua bahaya yang disebut di brief, plus pagar, tumpukan jerami,
    labu menggelinding, lumpur, garpu rumput.
  - **Pilihan pemain:** lompat (double jump), dash menembus bahaya, sembunyi di
    tumpukan jerami (petani berhenti & mencari). Jagung +10, bulu emas +50, pai +1 nyawa.
  - **Dua ending:** CAUGHT (nyawa habis / petani menyusul) dan ESCAPED (1.500 m, +500 poin).
  - **Suara:** melodi petik + efek gobble/lompat/pickup/kena pisau — semua disintesis
    WebAudio, tanpa file audio (0 request jaringan).
  - HUD lengkap: skor, jarak (m), 3 hati, nama stage, bar jarak petani, status dash, best.

## Keputusan desain

- Semua kode game ditulis baru dari nol di sesi ini (bukan copy starter) — 8 file `src/`
  dengan satu tugas jelas per file, sesuai kriteria struktur juri.
- `main.ts` ditulis sendiri mengikuti perilaku starter; `vendor/makefun-game.ts` dan
  `LICENSE` (MIT, baris SPDX) disalin dari kit tanpa diubah.
- Tidak ada library/engine yang di-vendor: vanilla canvas 2D + WebAudio, 0 dependensi.
- Screenshot staged via `?shot=title|play|kitchen|escaped&seed=1` + autopilot yang
  memainkan rules sungguhan (bukan frame palsu).

## Tes (semua lokal, 27 Nov 2026 ~22:30–23:40 WIB)

### Tes logika headless (Node, `world.js` + `shots.js`, seed 1–5)
- **Determinisme 2×:** `stageShot('play', seed 1)` dan `stageShot('escaped', seed 1)`
  diulang — skor/jarak/skor akhir IDENTIK.
- **Semua 4 shot, seed 1–3:** title → title; play seed 1 → play 691 m, nyawa 2, stage
  Barn; play seed 2 → play 709 m; kitchen seed 1 → play 1.430 m, stage Woods (lalu
  dipersingkat ke 10 dtk → kitchen 1.279 m); escaped seed 1–3 → ESCAPED, 1.500 m.
- **Full run autopilot 300 dtk, seed 1–5:** seed 4 ESCAPED penuh (1.500 m, skor 2.316,
  nyawa 1); seed 1/2/5 tertangkap di 1.076–1.137 m; seed 3 di 456 m. Game bisa
  dimenangkan, tapi menantang — sesuai brief ("narrow escape fair").
- **Bug yang ditemukan & diperbaiki saat tes:**
  1. Farmer terlalu kuat (autopilot tertangkap di ~200 m) → gainRate 7→3,5 px/dtk,
     hitLoss 130→90, cornGain 16→22, interval spawn 1,15→1,4 dtk.
  2. Lompat tunggal mustahil melewati bale 72 px (jendela di atas 62 px cuma 0,52 dtk
     vs lintasan 0,54 dtk) → double jump + jumpSpeed 880→950, gravitasi 2600→2400,
     bale 72→64 px, oven 116→100 px.
  3. Autopilot lompat terlalu dini lalu mendarat di atas hazard → lompat "terlambat"
     (saat hazard ≤0,25 dtk), second jump hanya saat jatuh & hazard dekat.
  4. `nearestHazard` membuang hazard yang tepi kanannya sudah lewat depan pemain →
     autopilot buta di jendela bahaya → batas diubah ke tepi kiri pemain.
  5. Pisau dilempar setinggi posisi pemain (mengenai kalkun yang sedang lompat) →
     lemparan kini rendah & tetap (groundY − 100).
  6. `PX_PER_M` dipakai `drawHud` tapi tidak di-import di `render.js` → exception
     saat shot play (ketahuan lewat CDP, bukan lewat tes Node) → import ditambah.

### Tes browser (Chromium headless via CDP, `serve.ts` di localhost:8080)
- **4 screenshot:** 1-title, 2-play, 3-kitchen, 4-escaped — semuanya `__shotReady`,
  0 console error, request jaringan HANYA localhost (game + 9 modul + favicon).
- **Visual check 2× (dibaca langsung):** putaran 1 — kalkun ketutup panel di title &
  escaped, shot kitchen lari ke stage Woods, panci/jendela dapur menabrak HUD.
  Putaran 2 setelah perbaikan — title (petani "!" kiri, kalkun kanan, panel jelas),
  play/barn (HUD lengkap, kalkun lompat, labu, pisau, jagung), kitchen (oven api
  menyala, garpu, jagung, 3 hati), escaped (panel ESCAPED! + kalkun di hutan) —
  semua terbaca sekilas.
- **Play-test interaktif:** Space memulai game, 6× lompat via CDP — game berjalan
  (skor 224, jarak 174 m, stage Farmyard, petani terlihat mengejar di tepi kiri),
  0 console error.

### Tes gate / dossier (`main.ts`, 2× run)
- `MAKEFUN_OUTPUT_DIR=out node main.ts` dijalankan **2× — byte-identik** (`diff -r` bersih).
- `dossier.json` 311.564 byte (< 1,5 MiB); game/ 9 file, 68.697 byte (< 993 file /
  48 MiB); 0 symlink; `index.html` 882 byte (< 1 MiB); 4 screenshot JPEG 1280×720,
  masing-masing < 256 KiB; tidak ada `fetch`/`eval`/`http` di game/.

## File

- `game/index.html`, `game/src/{config,random,input,audio,world,render,shots,main}.js`
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts`, `LICENSE` (MIT + SPDX),
  `README.md` (3 live badge make.fun), `shots.json`, `screenshots/*.jpg`,
  `.makefun/owner.json` (wallet Solana user), `.gitignore`

## Catatan untuk parent

- **JANGAN push / submit dari sesi ini** — commit lokal saja (tugas builder).
- Repo GitHub target `Indrawan89/makefun_turkey_game` **belum dibuat user**; main.ts +
  dossier sudah terverifikasi, tinggal push + submit sebelum deadline
  29 Nov 2026 09:00 WIB (ronde berikutnya 28 Nov 02:00 UTC / 09:00 WIB).
- Kelemahan yang diketahui: autopilot seed 3 mati di 456 m (bukan seed screenshot,
  tidak memengaruhi entry); ambang top-20 tidak diketahui karena board blind.
