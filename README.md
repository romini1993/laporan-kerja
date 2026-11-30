# Laporan (PWA + Google Apps Script)

Input laporan project per item (foto + JUDUL + POSISI + DESKRIPSI + DATE), bisa dicicil beberapa hari, lalu digabung jadi satu PDF akhir bergaya report PT. Shibataya Engineering.

## Arsitektur

- **Frontend**: `index.html` + `logo.png` di GitHub Pages (repo ini).
- **Backend**: `Code.gs` di Apps Script yang terpasang pada Google Sheet aktif, di-deploy sebagai Web App.
- Frontend memanggil backend lewat `fetch` POST ke URL `/exec`.

## Alur

1. Pilih project yang sudah ada dari dropdown, atau buat project baru (nama project, customer, alamat customer).
2. Tentukan **Periode Project** di bawah alamat customer. Pilih bulan mulai dan bulan selesai (default: bulan berjalan). Bisa satu bulan atau rentang, misal `JANUARI-MARET 2026`.
3. Klik **+ Tambah Item** seperlunya (maksimal 200 item per submit). Tiap item berisi:
   - Foto dari HP (dikompres otomatis)
   - JUDUL
   - POSISI
   - DESKRIPSI
   - DATE (DD-MM-YYYY, bisa diketik langsung atau diklik lewat tombol kalender; default hari ini)
4. Simpan item. Ulangi beberapa hari untuk project yang sama tanpa perlu menunggu PDF dulu.
5. Saat project lama dipilih dari dropdown, semua item + fotonya otomatis tampil di bawah form untuk dicek ulang sebelum membuat PDF. Tiap kartu ada tombol **Edit Item** untuk mengubah JUDUL/POSISI/DESKRIPSI/DATE dan mengganti foto; tombol **Batal Edit** tersedia di form.
6. Klik **Buat PDF Akhir** untuk menyusun seluruh item project:
   - Halaman cover mengikuti ukuran/penempatan PDF contoh: PT. SHIBATAYA ENGINEERING di atas, logo keselamatan di tengah (tanpa tulisan slogan), REPORT PROJECT, nama project, lalu customer / alamat / periode rata tengah tanpa label.
   - Halaman isi: 4 item per halaman, header hanya PT. SHIBATAYA ENGINEERING + customer/alamat (tanpa logo dan slogan).
   - PDF disimpan ke Drive dan otomatis didownload.

## Struktur Sheet

### Tab `Project`
`ProjectID | Nama Project | Customer | Alamat Customer | Dibuat | Update Terakhir | Total Item | PDF URL | PDF FileID | Periode Mulai | Periode Selesai`

### Tab `Laporan`
`Timestamp | ProjectID | Nama Project | Customer | Alamat Customer | No | JUDUL | POSISI | DESKRIPSI | DATE | FotoURL | FotoFileID`

Nomor item auto-increments per project, jadi item dari beberapa hari tetap urut 1, 2, 3, ... saat PDF dibuat.

## Cara pasang

### 1. Apps Script (backend)
1. Buka Google Sheet tujuan > **Extensions > Apps Script**.
2. Tempel isi `Code.gs` dari repo ini ke `Code.gs`.
3. Jalankan fungsi `setup()` sekali dan izinkan akses.
4. Deploy: **Deploy > New deployment > Web app**
   - **Execute as**: Me
   - **Who has access**: Anyone
5. Pastikan `API_URL` di `index.html` menunjuk ke URL `/exec` kamu.

### 2. GitHub Pages (frontend)
1. Push repo ke GitHub.
2. **Settings > Pages > Deploy from a branch > main / (root)**.
3. Buka `https://romini1993.github.io/laporan-kerja/`.

## Catatan

- Folder Drive: `1B1oFNCMD41cWgm_-X_bbCDcy_cLok9AJ` (foto dan PDF disimpan di folder yang sama).
- Logo di `logo.png` diekstrak dari PDF contoh yang kamu kirim. `Code.gs` menyimpan versi base64 logo supaya PDF bisa dirender tanpa akses eksternal. Kalau logo diganti, generate base64 baru dan ganti `LOGO_DATA_URL` di `Code.gs`.
- Setiap perubahan `Code.gs` wajib di-deploy ulang: **Deploy > Manage deployments > Edit > Version: New version > Deploy**.
- Perubahan `index.html`/`logo.png` cukup di-push ke GitHub.
