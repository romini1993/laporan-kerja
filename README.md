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

## Cara pasang

1. **Buat Google Spreadsheet baru** (terpisah dari Konbrut). Salin ID spreadsheet dari URL:
   `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`
2. Buka spreadsheet > **Extensions > Apps Script**.
3. Hapus isi `Code.gs` bawaan, lalu tempel isi file `Code.gs` dari folder ini.
4. Klik **+ > HTML**, beri nama `index` (tanpa `.html`), lalu tempel isi `index.html`.
5. Di `Code.gs`, pastikan konfigurasi sudah benar:

   ```js
   var SPREADSHEET_ID = '127P8zHKf-vc6csQawKnxBVLaVBJPSDjKEXLw5vBTRm0'; // Spreadsheet tujuan
   var SHEET_NAME = 'Laporan';
   var FOLDER_ID = '1B1oFNCMD41cWgm_-X_bbCDcy_cLok9AJ'; // folder foto & PDF
   ```

6. Jalankan fungsi **`setup()`** sekali dari editor Apps Script dan beri izin akses.
7. Deploy: **Deploy > New deployment > Web app**
   - **Execute as**: Me
   - **Who has access**: Anyone / Anyone with Google account (sesuai kebutuhan)
8. Buka URL Web App (`.../exec`) di HP/browser.

## Catatan

- Folder Drive target saat ini: `1B1oFNCMD41cWgm_-X_bbCDcy_cLok9AJ` (foto dan PDF disimpan di folder yang sama).
- Gambar dikompres di sisi client (maksimal sisi 1280px, JPEG quality 0.72) agar tidak terlalu besar.
- `google.script.run` digunakan karena UI di-serve oleh Apps Script HtmlService, sehingga tidak perlu setup CORS.
- Service worker/PWA installability pada URL `script.google.com` bisa terbatas tergantung browser; fungsi utama aplikasi tetap berjalan normal di browser HP.
