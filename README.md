# Laporan Foto Kerja (PWA + Google Apps Script)

Aplikasi input laporan hasil kerjaan dengan foto, simpan ke Google Sheet baru, dan generate PDF.

## Web App

- URL: https://script.google.com/macros/s/AKfycbxr1LTvygWmlPh--hSET8VoINPr0aH8OUGff2lAEkiGS8ncMpgBar3a0HMzkH75X3NV/exec

## Struktur file

- `Code.gs` - backend Apps Script (simpan ke Sheet, upload foto ke Drive, generate PDF)
- `index.html` - UI PWA/form input
- `manifest.json` - manifest PWA (referensi)
- `sw.js` - service worker sederhana (referensi)

## Skema data

### Input
- **Nama Customer** (teks, wajib)
- **Nama Project** (teks, wajib)
- **Tanggal** (date picker, default hari ini, wajib)
- **Item foto kerja** (maksimal 4 item)
  - **Foto** (ambil/pilih file gambar dari HP, wajib per item)
  - **Keterangan** (teks, wajib per item)

### Output PDF
- Header: Tanggal, Customer, Project
- Tabel: No, Gambar, Keterangan
- PDF disimpan ke Google Drive dan bisa didownload dari aplikasi

### Kolom Sheet (`Laporan`)
| Kolom | Isi |
|---|---|
| Timestamp | Waktu simpan |
| ReportID | ID unik laporan |
| Tanggal | Tanggal laporan |
| Customer | Nama customer |
| Project | Nama project |
| No | Nomor item foto |
| FotoURL | Link file foto di Drive |
| FotoFileID | ID file foto Drive |
| Keterangan | Keterangan foto |
| PDFURL | Link PDF di Drive |
| PDFFileID | ID file PDF Drive |

> 1 laporan dengan beberapa foto akan tersimpan sebagai beberapa baris (1 baris per item foto) dengan `ReportID` yang sama.

## Arsitektur

- **Frontend**: `index.html` di GitHub Pages (repo ini).
- **Backend**: `Code.gs` di Google Apps Script (terpasang pada Google Sheet aktif), di-deploy sebagai Web App.
- Frontend mengirim data ke Apps Script lewat `fetch` POST ke URL `/exec`.

## Cara pasang

### 1. Siapkan Google Sheet + Apps Script
1. Buka Google Sheet tujuan (spreadsheet baru, terpisah dari Konbrut).
2. Pilih **Extensions > Apps Script**.
3. Tempel isi `Code.gs` dari repo ini ke `Code.gs` di Apps Script.
4. Pastikan konfigurasi di `Code.gs`:

   ```js
   var SHEET_NAME = 'Laporan';
   var FOLDER_ID = '1B1oFNCMD41cWgm_-X_bbCDcy_cLok9AJ'; // folder foto & PDF
   ```

   > Script ini memakai **Sheet aktif** (`getActiveSpreadsheet()`), jadi tidak perlu isi Spreadsheet ID.

5. Jalankan fungsi **`setup()`** sekali dan beri izin akses.
6. Deploy: **Deploy > New deployment > Web app**
   - **Execute as**: Me
   - **Who has access**: Anyone
7. Salin URL Web App (`.../exec`).

### 2. Hubungkan frontend GitHub Pages
1. Pastikan `API_URL` di `index.html` menunjuk ke URL Web App Apps Script kamu.
2. Push repo ini ke GitHub.
3. Aktifkan **GitHub Pages** dari branch `main` (root).
4. Buka URL GitHub Pages, misalnya `https://romini1993.github.io/laporan-kerja/`.

## Catatan

- Folder Drive target: `1B1oFNCMD41cWgm_-X_bbCDcy_cLok9AJ` (foto dan PDF disimpan di folder yang sama).
- Gambar dikompres di sisi client (maksimal sisi 1280px, JPEG quality 0.72) agar tidak terlalu besar.
- Jika mengubah `Code.gs`, lakukan **Deploy > Manage deployments > Edit > New version > Deploy** agar perubahan aktif.
- Jika mengubah `index.html`, cukup push ke GitHub; GitHub Pages akan ikut ter-update.
