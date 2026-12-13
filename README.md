# Poster Penelitian

Aplikasi untuk **staf TU prodi**: isi formulir data penelitian (judul, peneliti utama, anggota peneliti, foto peneliti, foto produk, abstrak, jenis penelitian & komponen biaya, output penelitian) lalu hasilkan poster dalam tiga bentuk:

| Format | Ukuran | Keluaran |
|---|---|---|
| **Poster A2** | 42 × 59,4 cm (potret) | PNG/JPG 100–300 dpi (bawaan 150 dpi = 2480×3508 px) dan **PDF** |
| **X-Banner** | 60 × 160 cm | PNG/JPG 50–150 dpi (bawaan 100 dpi = 2362×6299 px) dan **PDF**. 20 cm bagian bawah sengaja dikosongkan karena tertutup dudukan banner |
| **Bagikan** | 1080 × 1350 px (4:5) | PNG/JPG untuk WhatsApp, Instagram, dll. Ada halaman publik `/p/<kode>` dengan tombol bagikan |

Untuk dicetak, **PDF adalah pilihan terbaik** (teks tetap tajam). Berikan PDF/PNG ke percetakan.

## Prasyarat
- Node.js 20+
- PostgreSQL 13+
- Google Chrome / Chromium (Puppeteer mengunduhnya otomatis saat `npm install`; bila diblokir, pasang Chrome lalu isi `CHROME_PATH` di `.env`)

## Akun dan hak akses
Setiap staf TU masuk dengan akunnya sendiri dan **hanya melihat/mengubah/menghapus data prodinya**. Admin melihat semua prodi dan mengelola akun, prodi, kunci API, dan webhook (menu **Admin**).

Akun dummy (dibuat oleh `npm run seed`; kata sandi bawaan **wajib diganti**, aplikasi menampilkan pengingat sampai diganti):

| Nama pengguna | Peran | Prodi | Kata sandi awal |
|---|---|---|---|
| `admin` | Admin | semua | `admin2026` |
| `tu.informatika` | Staf TU | Teknik Informatika | `prodi2026` |
| `tu.sistem-informasi` | Staf TU | Sistem Informasi | `prodi2026` |
| `tu.manajemen` | Staf TU | Manajemen | `prodi2026` |
| `tu.akuntansi` | Staf TU | Akuntansi | `prodi2026` |

Akun/prodi baru dibuat admin lewat menu Admin. Login dibatasi 5 percobaan gagal per 10 menit; sesi berlaku 7 hari.

## Halaman
- **Data Penelitian** (`/`): daftar, pencarian, **edit**, **hapus** (dengan konfirmasi; foto ikut terhapus), buka poster.
- **Formulir** (`/form.html`): isian lengkap + pengecekan resolusi foto langsung di peramban.
- **Poster** (`/p/<kode>`): pratinjau tiap ukuran, unduh PNG/JPG/PDF, **unduh semua ukuran (ZIP)**, laporan kualitas cetak foto, tombol bagikan, dan kirim ke aplikasi lain.
- **Admin** (`/admin.html`): pengguna, prodi, kunci API, webhook & riwayat.

Semua poster otomatis memuat **logo Universitas Ibn Khaldun di pojok kanan atas**. Untuk mengganti, timpa berkas `public/assets/logo-universitas.png` (PNG transparan, ≥ 1000 px).

## Syarat resolusi foto (agar tidak pecah saat dicetak)
Standar cetak: **150 dpi** untuk poster A2 dan **100 dpi** untuk X-Banner (dilihat dari jarak 1–2 m).

| Foto | Minimal (ditolak jika kurang) | Disarankan |
|---|---|---|
| Peneliti | 800 × 800 px | 1200 × 1200 px atau lebih |
| Produk / kegiatan | sisi panjang 1600 px dan sisi pendek 800 px | **foto pertama ≥ 2400 px**, lainnya ≥ 1600 px |
| Logo (per penelitian, opsional) | 600 px sisi panjang | 1000 px atau lebih, PNG transparan |

Foto langsung dari kamera ponsel 8 MP ke atas sudah memenuhi. Jangan kirim lewat WhatsApp/Telegram (dikecilkan) atau tangkapan layar kecil. Ukuran 1 foto di poster bergantung pada jumlah foto, jadi setelah disimpan halaman poster menghitung **resolusi efektif tiap foto (dpi)** dan memberi peringatan (Baik ≥ 150/100 dpi, Layak ≥ 100/70 dpi, Rendah di bawahnya).

## API untuk aplikasi lain
Baca data, unduh poster, webhook bertanda tangan, dan kirim berkas: lihat **[API.md](API.md)**.

## Pemasangan
```bash
# 1. basis data
sudo -u postgres psql -c "CREATE USER poster WITH PASSWORD 'poster'" \
                      -c "CREATE DATABASE poster_penelitian OWNER poster"

# 2. aplikasi
npm install
cp .env.example .env      # sesuaikan DATABASE_URL, PUBLIC_BASE_URL
npm start                 # tabel dibuat otomatis saat pertama jalan
npm run seed              # buat prodi + akun dummy + 1 data contoh (/p/contoh)
```
Buka http://localhost:3000

## Pengaturan (`.env`)
- `DATABASE_URL` – koneksi PostgreSQL.
- `PUBLIC_BASE_URL` – alamat publik aplikasi (mis. `https://poster.instansi.go.id`). Dipakai untuk **QR otomatis** ke halaman poster dan pratinjau saat tautan dibagikan di WhatsApp/medsos. Bila kosong, QR hanya muncul jika kolom “Tautan untuk kode QR” diisi di formulir.
- `TRUST_PROXY` – isi `true` bila berjalan di belakang nginx/proxy.
- Halaman bagikan `/p/<kode>` dan gambar poster tetap **publik** (siapa pun yang punya tautan) agar mudah dibagikan; data/formulir/admin wajib login.
- `CHROME_PATH` – lokasi Chrome/Chromium (opsional).

## Tips mengisi
- Baris yang diawali `- ` menjadi poin. Satu baris baru = pindah baris.
- Teks yang terlalu panjang diperkecil otomatis (sampai ±50%); halaman poster menampilkan peringatan bila terlalu kecil/meluap. Penghitung karakter di formulir adalah anjuran.
- Maksimal 8 foto kegiatan; foto pertama menjadi foto utama pada gambar “Bagikan”. Foto diperkecil dan dirotasi otomatis (EXIF) saat diunggah.
- Urutan isi poster: identitas peneliti (+ QR di baris yang sama) → abstrak → foto produk → penutup (total anggaran, output penelitian, logo APT Unggul di kanan bawah sebelum sponsor).
- Hasil render disimpan di `cache/` dan dibuat ulang otomatis saat data diubah.

## Struktur
```
db/schema.sql      tabel penelitian & foto_penelitian
src/server.js      Express: API, unggah foto, rute gambar, halaman bagikan
src/auth.js        login, sesi, kata sandi (scrypt), batas percobaan
src/admin.js       API admin: pengguna, prodi, kunci API, webhook
src/apiv1.js       API /api/v1 untuk aplikasi lain (kunci API)
src/webhooks.js    pengiriman webhook & berkas bertanda tangan HMAC
src/templates.js   tata letak poster (A2, X-Banner, Bagikan) + tema warna
src/render.js      Puppeteer: HTML -> PNG/JPG/PDF + cache
public/            login, daftar, formulir, admin
db/seed.js         prodi, akun dummy, data contoh
views/share.html   halaman bagikan publik
uploads/ cache/    foto unggahan & hasil render
```

## Endpoint gambar
`/img/<kode>/<a2|xbanner|share>.<png|jpg|pdf>?dpi=150&unduh=1`

## Logo di poster

- **Logo Universitas Ibn Khaldun Bogor** selalu tampil di pojok kanan atas pada semua ukuran (A2, X-banner, share). Berkasnya `public/assets/logo-universitas.png`; tidak bisa dimatikan dari form.
- **Logo sponsor** dikelola di menu **Logo Sponsor** (`/sponsor.html`):
  - Unggah logo (PNG/JPG, sisi terpanjang minimal 600 px, sisi terpendek minimal 100 px; PNG transparan disarankan).
  - Logo milik prodi hanya terlihat dan bisa diubah oleh prodi itu. Logo **umum** (dipakai semua prodi) hanya dikelola admin.
  - Di form penelitian, bagian **6. Logo sponsor**: centang sponsor lalu pilih posisi **Kiri atas** atau **Kanan bawah**. Posisi bisa diubah kapan saja lewat Edit. Maksimal 3 logo per posisi.
  - Mengganti atau menghapus logo di pustaka otomatis memperbarui poster yang memakainya.
  - Di X-banner, logo kanan bawah berada di atas zona aman 215 px.

## Integrasi dengan Journey (direktori dosen)

Aplikasi ini terhubung ke **Journey** lewat API (`JOURNEY_API_URL` + `JOURNEY_API_KEY` di `.env`):

- **Anggota peneliti dari database Journey** (maks. 5). Di form, ketik nama anggota lalu pilih dari daftar (pencarian ke Journey).
  Anggota dari **luar UIKA** cukup diketik manual (tidak terhubung ke Journey).
- **Poster tampil di Journey.** Setiap penelitian disimpan/diubah, poster ukuran **share** otomatis dikirim ke tab **Produk**
  Journey dan ke section **Produk Bimbingan** di profil tiap dosen anggota peneliti yang dipilih dari Journey. Dihapus di sini = hilang di Journey.
  Tombol manual: `POST /api/penelitian/:slug/sinkron-journey`. Status terakhir tersimpan di kolom `journey_status`.
- **Gelar dibuang otomatis** (Prof, Dr, Ir, H, S.Kom, M.Kom, S.T., Ph.D, dst.) dari nama peneliti, dan anggota peneliti
  pada **semua ukuran poster** serta di API/webhook. Nama yang seluruhnya huruf kapital diubah menjadi Huruf Awal Kapital.
  Aturannya ada di `src/nama.js`; uji: `node --test test/nama.test.js`.
- Tanpa konfigurasi Journey, semuanya tetap jalan; hanya pencarian dosen dan pengiriman ke Journey yang nonaktif.

## Data contoh tambahan

`node db/seed.js` membuat akun dummy dan satu data contoh (`/p/contoh`). Untuk menambah tiga data contoh lintas prodi (`contoh-si`, `contoh-mn`, `contoh-ak`) jalankan `node db/seed-contoh.js` setelahnya. Aman dijalankan berulang; hapus dari dasbor setelah tidak diperlukan.

## Elemen poster yang ditampilkan

Di form (bagian 8) setiap elemen isi poster punya kotak centang tampil/sembunyi, berlaku untuk A2, X-banner, dan share: tahun, sponsor, foto peneliti, peneliti utama, anggota, QR, abstrak, foto produk, total anggaran, sumber anggaran, output, ucapan terima kasih, kontak, dan logo APT Unggul. Judul dan logo UIKA selalu tampil. Bawaan: semua tampil **kecuali sumber anggaran**; judul bagian (mis. "Sumber Anggaran") ikut hilang bila elemennya disembunyikan. Daftar elemen ada di `src/tampil.js`.

## Peneliti utama dari Journey

Nama peneliti utama juga bisa dipilih dari daftar dosen Journey (ketik lalu pilih), sama seperti anggota; dosen luar diketik manual. Dosen Journey yang dipilih sebagai peneliti utama ikut menjadi "dosen terlibat" pada poster di Journey. Tautannya disimpan di kolom `peneliti_ref`.

## Hak ubah poster

Staf TU melihat seluruh poster di prodinya, tetapi hanya **pembuat** poster yang dapat membuka form edit, mengubah, menghapus, mengirim ke webhook, atau menyinkronkan ke Journey. Dicek di server (menembak URL `/form.html?slug=...` atau API langsung dijawab 403), dan tombol Edit/Hapus disembunyikan untuk poster orang lain. Admin tetap dapat mengelola semua poster.


## Jenis penelitian & komponen biaya
- Di formulir, pengguna **memilih jenis penelitian lebih dulu**: Skripsi, Thesis, Desertasi, Penelitian Dosen Mandiri, atau Join Research. Setelah itu baru isian lain muncul.
- Tiap jenis punya daftar komponen biaya (tabel `komponen_biaya`). Tiap komponen punya: nama, sumber dana yang boleh dipilih (Mandiri / Hibah Internal / Hibah External, boleh lebih dari satu), nominal, dan mode **Tetap** (nominal otomatis dari angka admin, tidak bisa diubah pengguna) atau **Bebas** (diisi pengguna; angka admin hanya contoh isian).
- Isian awal: Skripsi/Thesis/Desertasi memakai SPP, SKS, Kolokium/Seminar, Sidang, Publikasi, Operasional Penelitian, dan Intangible Bimbingan (S1 1,5 jt / S2 5 jt / S3 10 jt); Dosen Mandiri dan Join Research memakai Publikasi, Operasional Penelitian, dan Intangible Penelitian dengan nominal bebas.
- Total dihitung otomatis di server (nominal komponen "tetap" selalu diambil dari database, bukan dari kiriman klien). Poster, X-banner, dan share hanya menampilkan **total**.
- Admin mengatur komponen di **Admin → Komponen biaya** (tambah, ubah, urutkan, nonaktifkan, hapus). Perubahan berlaku untuk poster yang disimpan sesudahnya; poster lama menyimpan salinan rinciannya sendiri.
- Isian subjudul, institusi, unit, dan logo institusi sudah dihapus dari formulir dan poster.

## Instansi peneliti luar UIKA & tata letak manual poster

- **Asal instansi (opsional):** bila nama peneliti utama/anggota tidak dipilih dari daftar dosen Journey (dianggap bukan dosen UIKA), muncul isian *Asal instansi* (teks bebas, boleh kosong). Di poster tertulis `Nama (Instansi)`. Disimpan di kolom `peneliti_instansi` (peneliti utama) dan `anggota_peneliti[].instansi`; juga dikirim di payload webhook.
- **Foto mengisi ruang:** posisi foto dihitung otomatis di halaman poster agar seluruh area galeri terisi (pemotongan tepi maksimal 20%, rasio potret/lanskap tetap dikenali).
- **Atur tata letak:** tombol *Tata letak* di daftar (atau `/layout.html?slug=…`) membuka editor. Foto dan kotak abstrak dapat diseret/diubah ukurannya, ukuran huruf abstrak diatur dengan penggeser, per format (A2, X-Banner, Bagikan). Disimpan di kolom `tata_letak` (JSONB); `PUT /api/penelitian/:slug/tata-letak` `{fmt, layout}` (`layout: null` = kembali ke otomatis). Bila foto poster berubah, tata letak manual otomatis tidak dipakai sampai disimpan ulang.

## Isian tambahan, redaksi kategori, dan output yang dapat diatur

- **Skema, TKT akhir, kata kunci** (teks bebas, opsional) ada di formulir bagian abstrak. Tampil di poster hanya bila dicentang di *Elemen yang ditampilkan* (bawaan: tidak tampil); muncul di bagian bawah poster. Ikut dikirim di webhook dan API v1.
- **Admin → Komponen biaya → "Ubah redaksi kategori ini"**: nama dan keterangan Skripsi, Thesis, Desertasi, Penelitian Dosen Mandiri, dan Join Research dapat diubah (tabel `jenis_penelitian`).
- **Admin → Output penelitian**: tambah, ubah, urutkan, hapus pilihan output (tabel `output_opsi`). Poster lama tetap menyimpan pilihannya.
