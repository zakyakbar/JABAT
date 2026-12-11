/* ==========================================================================
 * util.js — format angka & tanggal (gaya Indonesia) dan helper kecil
 * ========================================================================== */
var U = (function () {
  var cfg = DASH_CONFIG;
  var nInt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  var nDec1 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function isNum(v) { return v !== null && v !== undefined && isFinite(v); }

  function esc(v) {
    return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtInt(v) { return isNum(v) ? nInt.format(Math.round(v)) : '—'; }
  function fmtDec(v) { return isNum(v) ? nDec1.format(v) : '—'; }
  function fmtPct(v) { return isNum(v) ? nDec1.format(v * 100) + '%' : '—'; }
  function fmtGrowth(v) { return isNum(v) ? (v > 0 ? '+' : '') + nDec1.format(v * 100) + '%' : '—'; }
  function fmtSigned(v) { return isNum(v) ? (v > 0 ? '+' : '') + nInt.format(Math.round(v)) : '—'; }
  function fmtPp(v) { return isNum(v) ? (v > 0 ? '+' : '') + nDec1.format(v * 100) + ' pp' : '—'; }

  function cls(v) { return !isNum(v) || v === 0 ? 'flat' : v > 0 ? 'up' : 'down'; }
  /** Teks pertumbuhan berwarna. text opsional untuk format lain (mis. +274). */
  function g(v, text) {
    return '<span class="g ' + cls(v) + '">' + (text !== undefined ? text : fmtGrowth(v)) + '</span>';
  }
  function ach(v) { return isNum(v) ? '<span class="ach">' + fmtPct(v) + '</span>' : '—'; }

  /** "2026-12-09" -> "9 Desember 2026" */
  function dayLong(key) {
    return +key.slice(8, 10) + ' ' + cfg.MONTHS_ID[+key.slice(5, 7) - 1] + ' ' + key.slice(0, 4);
  }
  /** "Desember 2026" -> "Des 2026" */
  function monShort(label) {
    var parts = String(label || '').split(' ');
    var idx = cfg.MONTHS_ID.indexOf(parts[0]);
    return (idx >= 0 ? SHORT[idx] : parts[0]) + (parts[1] ? ' ' + parts[1] : '');
  }
  function todayLabel() {
    return new Date().toLocaleDateString('id-ID', {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: cfg.TIMEZONE
    });
  }
  function addDays(key, n) {
    var d = new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10) + n));
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  function median(arr) {
    if (!arr.length) return null;
    var s = arr.slice().sort(function (a, b) { return a - b; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }

  /** Keterangan periode di bawah judul halaman. */
  function periodNote(meta) {
    var s = 'Data s/d ' + dayLong(meta.asOf) + ' · ' + meta.monthLabel + ' (' + meta.days + ' hari) dibanding ' +
      meta.prevLabel + ' (' + meta.prevDays + ' hari)';
    if (meta.unmapped) s += ' · ' + fmtInt(meta.unmapped) + ' baris kecamatan tidak ada di referensi';
    return s;
  }

  return {
    isNum: isNum, esc: esc, fmtInt: fmtInt, fmtDec: fmtDec, fmtPct: fmtPct,
    fmtGrowth: fmtGrowth, fmtSigned: fmtSigned, fmtPp: fmtPp, g: g, ach: ach,
    dayLong: dayLong, monShort: monShort, todayLabel: todayLabel, addDays: addDays,
    median: median, periodNote: periodNote, $: $
  };
})();
