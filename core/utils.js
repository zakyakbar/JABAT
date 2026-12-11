/* ==========================================================================
 * core/utils.js — fungsi bantu tanggal dan angka (murni, tanpa API Google/DOM)
 * ========================================================================== */

function pad2(n) { return (n < 10 ? '0' : '') + n; }

function num(v) {
  var n = typeof v === 'number' ? v : Number(v);
  return isFinite(n) ? n : 0;
}

function str(v) {
  return v === null || v === undefined ? '' : String(v).trim();
}

/** Kode kecamatan jadi teks tanpa desimal, mis. 3171090.0 -> "3171090". */
function kecKey(v) {
  var n = Number(v);
  return isFinite(n) && n > 0 ? String(Math.round(n)) : '';
}

/** Nilai tanggal (Date, "YYYY-MM-DD", "YYYY-MM-DD HH:mm") -> "YYYY-MM-DD" atau null. */
function toDayKey(v) {
  if (v === null || v === undefined || v === '') return null;
  var key;
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null;
    key = v.getFullYear() + '-' + pad2(v.getMonth() + 1) + '-' + pad2(v.getDate());
  } else {
    var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    key = m[1] + '-' + m[2] + '-' + m[3];
  }
  var r = DASH_CONFIG.DATE_RANGE;
  if (key < r.min || key > r.max) return null;  // mis. tahun 2079 = salah ketik
  return key;
}

function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Tambah n hari ke "YYYY-MM-DD". */
function addDays(key, n) {
  var y = +key.slice(0, 4), m = +key.slice(5, 7) - 1, d = +key.slice(8, 10);
  var dt = new Date(Date.UTC(y, m, d + n));
  return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
}

/** Pertumbuhan cur vs prev. Null jika prev = 0 (tidak terdefinisi / baru). */
function growth(cur, prev) {
  return prev > 0 ? cur / prev - 1 : null;
}

function median(arr) {
  if (!arr.length) return null;
  var s = arr.slice().sort(function (a, b) { return a - b; });
  var mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
