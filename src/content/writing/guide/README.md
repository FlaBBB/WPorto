# Writing: authoring guide

Dokumen ini hanya untuk penulis. Folder ini tidak ikut di-render sebagai artikel:
loader collection hanya membaca `*.md` langsung di `src/content/writing/`, bukan subfolder.

- [AUTHORING.md](./AUTHORING.md) — aturan lengkap: frontmatter, code block, directive,
  gambar, flag, tabel, math, aksesibilitas, dan jebakan.
- [CHEATSHEET.md](./CHEATSHEET.md) — potongan siap salin untuk bagian yang sering dipakai.

## Mulai

```bash
npm run dev
```

Buka `http://localhost:4321/writing/` (atau port yang dicetak Astro). Artikel baru cukup
ditambahkan sebagai satu file `.md` di `src/content/writing/`; daftar, route, search, dan
sitemap membaca collection yang sama.

## Menambah artikel

1. Salin frontmatter dari artikel yang ada, ubah `order`, `title`, `event`, dan `chapters`.
2. Tulis `h2` dengan `id` yang sama dengan `chapters[].id`; rail tidak akan menemukan
   heading tanpa id itu.
3. Beri bahasa pada setiap code fence. Tanpa bahasa, block tetap tampil tetapi tidak
   di-highlight.
4. Bungkus solusi dengan `:::challenge{...}` di awal chapter dan `:::flag` di akhir.
5. Taruh gambar di `public/images/writing/<slug>/`; `alt` yang jelas akan menjadi caption
   figure otomatis bila tidak ada `caption`.
   Untuk [anotasi gambar](./AUTHORING.md#figure), tulis `pins` di masing-masing
   `:::figure`. Gabungkan beberapa titik atau kotak dengan `+` bila keterangannya sama.
   Cek hasilnya dengan membuka gambar, lalu pilih nomor yang ingin diperiksa.
6. Jalankan `npm run check` dan `npm run build` sebelum mengirim.

## Batas yang disengaja

- Tidak ada MDX. Seluruh format dibangun dari Markdown + directive + satu plugin.
- Tidak ada tema kode gelap. Code memakai kertas, tinta, cobalt, acid, dan merah yang sama
  dengan halaman.
- Flag bukan rahasia kriptografis. `<details>` menyembunyikan secara visual, bukan dari
  DOM. Jangan pernah menaruh secret yang tidak boleh terbit di halaman publik.
- Tulis koordinat di `pins`. Renderer mengatur posisi, nomor, dan tombol pembesar.
  Hindari HTML tombol, daftar penanda manual, dan inline style di Markdown.

## Perintah

```bash
npm run dev       # pratinjau lokal
npm run check     # astro check
npm run build     # build produksi ke dist/
```

Saat mengubah format, verifikasi juga halaman `/writing/` dan satu artikel di 390 px,
728 px, dan 1280 px. Search: `Ctrl K` / `Cmd K`.
