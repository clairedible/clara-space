# Project memory

## Product intent & audience

- Monorepo dikelola dengan Turborepo (`turbo build` di root), berisi beberapa paket: web, desktop, dan mobile.
- Deployment melalui pipeline yang menginstal dependensi dengan **npm** (bukan Bun), termasuk langkah `npm ci`.
- Fitur dalam pengerjaan: panel Settings (ikon gear di header) untuk toggle visibilitas tab: College, Board, Week, Monthly, Links — sudah teruji dan dipertahankan.

## Brand personality & voice

- (Belum ditetapkan.)

## Visual design & UX direction

- Header memuat ikon gear yang membuka panel settings dengan toggle show/hide per tab; visibilitas tab bersifat persisten dan sudah diuji.

## Decisions, constraints & rationale

- **npm-only dependency declarations:** protokol versi `workspace:*` tidak didukung oleh instalasi npm di pipeline; gunakan format kompatibel npm (mis. `*`). Rationale: deployment gagal `command not found: turbo` karena npm menolak `workspace:*`, sehingga dependensi tak terinstal.
- **Semua package.json wajib memiliki field `version`:** paket root dan web semula tanpa `version`, menyebabkan `npm ci` crash dengan error internal "Invalid Version". Keduanya sudah ditambahkan versi.
- **Lockfile npm harus bersih:** lockfile lama korup (entri kosong) akibat instalasi Bun sebelumnya; dibuat ulang dari nol.
- **Hapus sisa artefak Bun:** folder `packages/*/node_modules` peninggalan workspace Bun mengacaukan npm; dibersihkan sebelum instalasi bersih.
- Build diverifikasi dengan simulasi persis jalur deployment: `npm ci` bersih lalu `turbo build` — web dan desktop sukses.

## Open questions & assumptions

- Asumsi: protokol workspace khas Bun tidak dapat dipakai di mana pun di repo selama deployment memakai npm.
- Belum diketahui apakah paket mobile build di pipeline (verifikasi hanya web + desktop); paket mobile adalah sumber asli referensi `workspace:*`.
- Kemungkinan fitur khas Bun lain (lockfile, script) yang bisa merusak instalasi npm belum diperiksa menyeluruh.