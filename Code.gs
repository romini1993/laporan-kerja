/**
 * Laporan Foto Kerja - Google Apps Script backend
 *
 * Fitur:
 * - Terima input laporan (tanggal, customer, project, sampai 4 foto+keterangan)
 * - Simpan foto ke Google Drive
 * - Simpan data ke Google Sheet (spreadsheet baru, terpisah dari Konbrut)
 * - Generate PDF laporan, simpan ke Drive, dan kirim base64 untuk download
 *
 * CARA PASANG:
 * 1. Buka Google Spreadsheet tujuan, lalu Extensions > Apps Script.
 * 2. Buka Extensions > Apps Script pada spreadsheet itu (atau buat project Apps Script baru).
 * 3. Buat file Code.gs dan tempel isi file ini.
 * 4. Buat file HTML bernama "index" dan tempel isi index.html.
 * 5. Jalankan fungsi setup() sekali, lalu beri izin akses.
 * 6. Deploy > New deployment > Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone (atau sesuai kebutuhan)
 * 7. Buka URL /exec di HP/browser untuk memakai PWA.
 */

var SHEET_NAME = 'Laporan';
var FOLDER_ID = '1B1oFNCMD41cWgm_-X_bbCDcy_cLok9AJ'; // Folder Drive untuk foto & PDF
var HEADERS = ['Timestamp', 'ReportID', 'Tanggal', 'Customer', 'Project', 'No', 'FotoURL', 'FotoFileID', 'Keterangan', 'PDFURL', 'PDFFileID'];

function doGet(e) {
  var params = (e && e.parameter) || {};
  var file = params.file || '';
  var action = params.action || '';

  if (action === 'ping') {
    return jsonResponse_({ ok: true, message: 'Laporan Foto Kerja API aktif' });
  }

  if (file === 'manifest.json') {
    return ContentService.createTextOutput(getManifest_())
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (file === 'sw.js') {
    return ContentService.createTextOutput(getServiceWorker_())
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Laporan Foto Kerja')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  try {
    var body = {};
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    try { body = JSON.parse(raw); } catch (parseErr) { body = {}; }
    var action = String(body.action || (e && e.parameter && e.parameter.action) || '').trim();

    if (action === 'saveReport') {
      return jsonResponse_(saveReport(body.payload || body));
    }
    if (action === 'ping') {
      return jsonResponse_({ ok: true, message: 'pong' });
    }

    return jsonResponse_({ ok: false, error: 'Action tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function setup() {
  var sheet = getOrCreateSheet_();
  var folder = DriveApp.getFolderById(FOLDER_ID);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return {
    ok: true,
    spreadsheetId: ss ? ss.getId() : '',
    sheetName: sheet.getName(),
    folderName: folder.getName()
  };
}

function getConfig() {
  return {
    ok: true,
    sheetName: SHEET_NAME,
    maxItems: 4
  };
}

function saveReport(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    payload = payload || {};
    var tanggal = String(payload.tanggal || '').trim();
    var customer = String(payload.customer || '').trim();
    var project = String(payload.project || '').trim();
    var items = Array.isArray(payload.items) ? payload.items : [];

    if (!tanggal) throw new Error('Tanggal wajib diisi.');
    if (!customer) throw new Error('Nama customer wajib diisi.');
    if (!project) throw new Error('Nama project wajib diisi.');

    var cleanItems = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i] || {};
      var foto = String(it.fotoDataUrl || '').trim();
      var ket = String(it.keterangan || '').trim();
      if (!foto && !ket) continue;
      if (!foto) throw new Error('Foto item #' + (i + 1) + ' belum dipilih.');
      if (!ket) throw new Error('Keterangan item #' + (i + 1) + ' wajib diisi.');
      cleanItems.push({ fotoDataUrl: foto, keterangan: ket });
    }

    if (cleanItems.length === 0) throw new Error('Minimal 1 foto dan keterangan harus diisi.');
    if (cleanItems.length > 4) throw new Error('Maksimal 4 foto dan keterangan.');

    var sheet = getOrCreateSheet_();
    var folder = DriveApp.getFolderById(FOLDER_ID);
    var tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
    var now = new Date();
    var timestamp = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm:ss');
    var reportId = 'RPT-' + Utilities.formatDate(now, tz, 'yyyyMMdd-HHmmss') + '-' + Math.floor(Math.random() * 9000 + 1000);
    var safeCustomer = sanitizeFileName_(customer);
    var safeProject = sanitizeFileName_(project);
    var safeDate = sanitizeFileName_(tanggal);

    var storedItems = [];
    for (var j = 0; j < cleanItems.length; j++) {
      var no = j + 1;
      var fileName = reportId + '_' + no + '_' + safeCustomer + '_' + safeProject;
      var photoFile = saveDataUrlToDrive_(cleanItems[j].fotoDataUrl, fileName, folder);
      storedItems.push({
        no: no,
        fotoUrl: photoFile.url,
        fotoFileId: photoFile.id,
        fotoDataUrl: cleanItems[j].fotoDataUrl,
        keterangan: cleanItems[j].keterangan
      });
    }

    var pdfHtml = buildPdfHtml_({
      reportId: reportId,
      tanggal: tanggal,
      customer: customer,
      project: project,
      items: storedItems
    });
    var pdfName = reportId + '_' + safeDate + '_' + safeCustomer + '_' + safeProject + '.pdf';
    var pdfBlob = Utilities.newBlob(pdfHtml, 'text/html', pdfName).getAs(MimeType.PDF).setName(pdfName);
    var pdfFile = folder.createFile(pdfBlob);
    try { pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (shareErr) {}

    var pdfUrl = 'https://drive.google.com/file/d/' + pdfFile.getId() + '/view';
    var pdfBase64 = Utilities.base64Encode(pdfFile.getBlob().getBytes());

    var rows = [];
    for (var k = 0; k < storedItems.length; k++) {
      rows.push([
        timestamp,
        reportId,
        tanggal,
        customer,
        project,
        storedItems[k].no,
        storedItems[k].fotoUrl,
        storedItems[k].fotoFileId,
        storedItems[k].keterangan,
        pdfUrl,
        pdfFile.getId()
      ]);
    }
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, HEADERS.length).setValues(rows);

    return {
      ok: true,
      reportId: reportId,
      pdfUrl: pdfUrl,
      pdfFileId: pdfFile.getId(),
      pdfName: pdfName,
      pdfBase64: pdfBase64,
      itemsSaved: storedItems.length
    };
  } catch (err) {
    return {
      ok: false,
      error: String(err && err.message ? err.message : err)
    };
  } finally {
    lock.releaseLock();
  }
}

function getOrCreateSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Spreadsheet aktif tidak ditemukan. Pastikan script terpasang di Google Sheet.');
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  ensureHeaders_(sheet);
  return sheet;
}

function ensureHeaders_(sheet) {
  var lastCol = Math.max(sheet.getLastColumn(), HEADERS.length);
  var current = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var same = true;
  for (var i = 0; i < HEADERS.length; i++) {
    if (String(current[i] || '').trim() !== HEADERS[i]) { same = false; break; }
  }
  if (!same) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#e8f0fe');
  sheet.setColumnWidths(1, HEADERS.length, 140);
  sheet.setColumnWidth(1, 170);
  sheet.setColumnWidth(2, 190);
  sheet.setColumnWidth(3, 110);
  sheet.setColumnWidth(7, 280);
  sheet.setColumnWidth(9, 260);
  sheet.setColumnWidth(10, 280);
}

function saveDataUrlToDrive_(dataUrl, baseName, folder) {
  var match = String(dataUrl).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) throw new Error('Format foto tidak valid. Pastikan foto diambil dari file/gambar.');
  var mimeType = match[1];
  var bytes = Utilities.base64Decode(match[2]);
  var ext = mimeType.split('/')[1] || 'jpg';
  if (ext === 'jpeg') ext = 'jpg';
  var blob = Utilities.newBlob(bytes, mimeType, baseName + '.' + ext);
  var file = folder.createFile(blob);
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return {
    id: file.getId(),
    url: 'https://drive.google.com/file/d/' + file.getId() + '/view'
  };
}

function buildPdfHtml_(report) {
  var rowsHtml = '';
  for (var i = 0; i < report.items.length; i++) {
    var item = report.items[i];
    rowsHtml += '' +
      '<tr>' +
        '<td class="no">' + item.no + '</td>' +
        '<td class="imgcell"><img src="' + escapeHtmlAttr_(item.fotoDataUrl) + '" class="photo" /></td>' +
        '<td class="ket">' + escapeHtml_(item.keterangan).replace(/\n/g, '<br>') + '</td>' +
      '</tr>';
  }

  return '' +
    '<!DOCTYPE html><html><head><meta charset="UTF-8">' +
    '<style>' +
      '@page { size: A4 portrait; margin: 14mm; }' +
      'body { font-family: Arial, sans-serif; color: #1f2937; font-size: 12px; margin: 0; }' +
      '.header { border: 1px solid #d1d5db; border-radius: 8px; padding: 12px 14px; margin-bottom: 14px; background: #f8fafc; }' +
      '.title { font-size: 18px; font-weight: 700; margin: 0 0 10px 0; color: #111827; }' +
      '.meta { width: 100%; border-collapse: collapse; }' +
      '.meta td { padding: 3px 0; vertical-align: top; font-size: 12px; }' +
      '.meta .label { width: 110px; color: #374151; font-weight: 700; }' +
      'table.report { width: 100%; border-collapse: collapse; table-layout: fixed; }' +
      'table.report th { background: #e5e7eb; color: #111827; padding: 8px; border: 1px solid #cbd5e1; font-size: 12px; }' +
      'table.report td { border: 1px solid #cbd5e1; padding: 8px; vertical-align: top; }' +
      '.no { width: 40px; text-align: center; font-weight: 700; }' +
      '.imgcell { width: 240px; text-align: center; }' +
      '.ket { width: auto; word-wrap: break-word; white-space: normal; line-height: 1.45; }' +
      '.photo { width: 220px; max-width: 220px; max-height: 170px; object-fit: contain; border-radius: 4px; border: 1px solid #e5e7eb; }' +
      '.footer { margin-top: 10px; font-size: 10px; color: #6b7280; text-align: right; }' +
    '</style></head><body>' +
      '<div class="header">' +
        '<p class="title">Laporan Foto Kerja</p>' +
        '<table class="meta">' +
          '<tr><td class="label">Tanggal</td><td>: ' + escapeHtml_(report.tanggal) + '</td></tr>' +
          '<tr><td class="label">Customer</td><td>: ' + escapeHtml_(report.customer) + '</td></tr>' +
          '<tr><td class="label">Project</td><td>: ' + escapeHtml_(report.project) + '</td></tr>' +
        '</table>' +
      '</div>' +
      '<table class="report">' +
        '<thead><tr>' +
          '<th style="width:40px">No</th>' +
          '<th style="width:240px">Gambar</th>' +
          '<th>Keterangan</th>' +
        '</tr></thead>' +
        '<tbody>' + rowsHtml + '</tbody>' +
      '</table>' +
      '<div class="footer">Report ID: ' + escapeHtml_(report.reportId) + '</div>' +
    '</body></html>';
}

function sanitizeFileName_(name) {
  return String(name || '')
    .replace(/[\\/:*?"<>|#\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .substring(0, 40) || 'file';
}

function escapeHtml_(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeHtmlAttr_(s) {
  return escapeHtml_(s).replace(/`/g, '&#96;');
}

function getManifest_() {
  return JSON.stringify({
    name: 'Laporan Foto Kerja',
    short_name: 'Laporan Foto',
    start_url: '.',
    display: 'standalone',
    background_color: '#0f172a',
    theme_color: '#0f172a',
    icons: []
  });
}

function getServiceWorker_() {
  return [
    "self.addEventListener('install', function(e){ self.skipWaiting(); });",
    "self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });",
    "self.addEventListener('fetch', function(e){ });"
  ].join('\n');
}
