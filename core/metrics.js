/* ==========================================================================
 * core/metrics.js — jendela tanggal dan agregasi (murni)
 *
 * Definisi (sesuai template):
 *   MTD      = total dari tanggal 1 bulan berjalan s.d. tanggal asOf
 *   M-1      = total periode sama di bulan lalu (1 s.d. tanggal yang sama)
 *   D, D-1, D-7 = nilai pada tanggal asOf, asOf-1, asOf-7
 *   AVG      = MTD / jumlah hari berjalan
 *   ACH      = MTD / target bulan
 *   MoM      = MTD / M-1 - 1         Gap MoM = MTD - M-1
 *   Gr D-1   = D / D-1 - 1           Gr D-7  = D / D-7 - 1
 * ========================================================================== */

/** Jendela tanggal untuk satu tanggal acuan (asOf). */
function windowsFor(asOf) {
  var y = +asOf.slice(0, 4), m = +asOf.slice(5, 7), d = +asOf.slice(8, 10);
  var py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
  var endPrev = Math.min(d, daysInMonth(py, pm));
  return {
    asOf: asOf,
    day: d,
    monthStart: y + '-' + pad2(m) + '-01',
    prevStart: py + '-' + pad2(pm) + '-01',
    prevEnd: py + '-' + pad2(pm) + '-' + pad2(endPrev),
    d1: addDays(asOf, -1),
    d7: addDays(asOf, -7),
    monthLabel: DASH_CONFIG.MONTHS_ID[m - 1] + ' ' + y,
    prevLabel: DASH_CONFIG.MONTHS_ID[pm - 1] + ' ' + py,
    prevDays: daysInMonth(py, pm),
    monthDays: daysInMonth(y, m)
  };
}

function emptyAcc() { return { m1: 0, mtd: 0, d: 0, d1: 0, d7: 0 }; }

/**
 * Jumlahkan record ke ember per kunci. keyOf(record) mengembalikan kunci
 * (mis. cluster) atau null untuk melewati record.
 */
function accumulate(records, W, keyOf) {
  var acc = {};
  for (var i = 0; i < records.length; i++) {
    var r = records[i];
    var key = keyOf(r);
    if (key === null || key === undefined) continue;
    var a = acc[key] || (acc[key] = emptyAcc());
    if (r.day >= W.monthStart && r.day <= W.asOf) a.mtd += r.value;
    if (r.day >= W.prevStart && r.day <= W.prevEnd) a.m1 += r.value;
    if (r.day === W.asOf) a.d += r.value;
    if (r.day === W.d1) a.d1 += r.value;
    if (r.day === W.d7) a.d7 += r.value;
  }
  return acc;
}

function sumAccs(list) {
  var t = emptyAcc();
  list.forEach(function (a) {
    if (!a) return;
    t.m1 += a.m1; t.mtd += a.mtd; t.d += a.d; t.d1 += a.d1; t.d7 += a.d7;
  });
  return t;
}

/** Target bulan penuh untuk daftar cluster. Null jika tidak ada satu pun target. */
function targetFor(metric, clusters) {
  var t = DASH_CONFIG.TARGET[metric] || {};
  var sum = null;
  clusters.forEach(function (c) {
    if (t[c] !== undefined) sum = (sum || 0) + t[c];
  });
  return sum;
}

/** Ubah akumulasi menjadi baris tabel lengkap. */
function finishRow(a, W, tgt, regionMtd) {
  a = a || emptyAcc();
  return {
    m1: a.m1, mtd: a.mtd, d: a.d, d1: a.d1, d7: a.d7,
    tgt: tgt === undefined ? null : tgt,
    tgtDay: tgt ? tgt / W.monthDays : null,
    ach: tgt ? a.mtd / tgt : null,
    avg: W.day ? a.mtd / W.day : 0,
    mom: growth(a.mtd, a.m1),
    gapMom: a.mtd - a.m1,
    grD1: growth(a.d, a.d1),
    grD7: growth(a.d, a.d7),
    wow: growth(a.d, a.d7),
    dod: growth(a.d, a.d1),
    kontr: regionMtd ? a.mtd / regionMtd : null
  };
}

/**
 * Kategori pertumbuhan kecamatan (dipakai Territory Summary).
 *   MoM: "+" jika M-1 > 0 dan MTD > M-1; "-" jika MTD < M-1; selain itu "0"
 *        (sama, atau kecamatan baru M-1 = 0 — sesuai template).
 *   WoW / DoD: "+" jika D >= D-7 / D-1; "-" jika lebih kecil (tidak ada kategori 0).
 */
function classifyKec(a) {
  var mom = a.m1 > 0 ? (a.mtd > a.m1 ? '+' : a.mtd < a.m1 ? '-' : '0') : '0';
  var wow = a.d >= a.d7 ? '+' : '-';
  var dod = a.d >= a.d1 ? '+' : '-';
  return { mom: mom, wow: wow, dod: dod, trx1: a.mtd > 1 };
}
