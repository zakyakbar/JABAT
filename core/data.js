/* ==========================================================================
 * core/data.js — membaca tabel mentah menjadi model data yang sudah bersih
 *
 * input (sama bentuknya dari Apps Script maupun dari hosting sendiri):
 *   {
 *     IO: {headers, rows}, RE: {...}, PS: {...},          // sheet ringkasan
 *     TERR: { IO: {headers, rows}, RE: {...}, PS: {...} }, // raw_*_terr
 *     REF: {headers, rows}                                 // reff adm
 *   }
 * ========================================================================== */

/** Ambil kolom berdasarkan nama header. Error yang jelas jika nama kolom salah. */
function mapRows(table, fields) {
  var h = table.headers.map(str);
  var idx = {};
  Object.keys(fields).forEach(function (k) {
    var col = h.indexOf(fields[k]);
    if (col < 0) {
      throw new Error('Kolom "' + fields[k] + '" tidak ditemukan. Cek nama header di sheet, atau ubah config/config.js.');
    }
    idx[k] = col;
  });
  return table.rows.map(function (r) {
    var o = {};
    Object.keys(idx).forEach(function (k) { o[k] = r[idx[k]]; });
    return o;
  });
}

/** Produk -> kunci kelompok (lihat PRODUCT_GROUPS). null jika dikecualikan. */
function productGroupOf(product) {
  var p = str(product);
  if (DASH_CONFIG.EXCLUDE_PRODUCTS.indexOf(p) >= 0) return null;
  var groups = DASH_CONFIG.PRODUCT_GROUPS;
  for (var i = 0; i < groups.length; i++) {
    if (groups[i].match.indexOf(p) >= 0) return groups[i].key;
  }
  // Produk di luar PRODUCT_GROUPS tetap dengan namanya sendiri (mis. "Unmapped").
  return p || 'TIDAK DIKETAHUI';
}

function buildModel(input) {
  var cfg = DASH_CONFIG;
  var METRICS = ['IO', 'RE', 'PS'];
  var model = {
    sheets: { IO: [], RE: [], PS: [] },   // ringkasan harian per branch/cluster/city
    terr: { IO: [], RE: [], PS: [] },     // detail per kecamatan
    kec: {},                              // kode kecamatan -> info wilayah
    kecList: [],
    stoMeta: {},                          // kode STO -> nama, cluster, branch
    terrUnmapped: { IO: [], RE: [], PS: [] }, // baris tanpa kecamatan di referensi (hanya untuk total STO)
    minDay: null, maxDay: null,
    unmapped: 0
  };

  // --- Referensi wilayah ------------------------------------------------------
  var ref = cfg.REF_SHEET;
  mapRows(input.REF, {
    kec: ref.kec, kecName: ref.kecName, city: ref.city, cluster: ref.cluster, branch: ref.branch
  }).forEach(function (r) {
    var id = kecKey(r.kec);
    if (!id || model.kec[id]) return;          // baris duplikat (per desa) diabaikan
    model.kec[id] = {
      id: id, name: str(r.kecName), city: str(r.city),
      cluster: str(r.cluster), branch: str(r.branch)
    };
  });
  model.kecList = Object.keys(model.kec).map(function (k) { return model.kec[k]; })
    .sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });

  // --- Sheet ringkasan (IO / RE / PS) ----------------------------------------
  METRICS.forEach(function (m) {
    var s = cfg.SHEETS[m];
    mapRows(input[m], {
      day: s.date, branch: s.branch, cluster: s.cluster, city: s.city,
      channel: s.channel, speed: s.speed, product: s.product, value: s.value
    }).forEach(function (r) {
      var day = toDayKey(r.day);
      var pg = productGroupOf(r.product);
      if (!day || pg === null) return;
      model.sheets[m].push({
        day: day, branch: str(r.branch), cluster: str(r.cluster), city: str(r.city),
        channel: str(r.channel) || '-', speed: num(r.speed), product: pg, value: num(r.value)
      });
      if (!model.minDay || day < model.minDay) model.minDay = day;
      if (!model.maxDay || day > model.maxDay) model.maxDay = day;
    });
  });

  // --- Detail kecamatan (raw_*_terr) -----------------------------------------
  var stoKecCount = {};     // sto -> { kec -> jumlah baris }
  METRICS.forEach(function (m) {
    var t = cfg.TERR_SHEETS[m];
    mapRows(input.TERR[m], {
      day: t.date, value: t.value, product: t.product, sto: t.sto, kec: t.kec
    }).forEach(function (r) {
      var day = toDayKey(r.day);
      var pg = productGroupOf(r.product);
      var kec = kecKey(r.kec);
      var place = model.kec[kec];
      if (!day || pg === null) return;
      if (!place) {   // kecamatan tidak ada di referensi: tetap dihitung untuk total STO
        model.unmapped++;
        model.terrUnmapped[m].push({ day: day, sto: str(r.sto), product: pg, value: num(r.value) });
        return;
      }
      var sto = str(r.sto);
      model.terr[m].push({
        day: day, kec: kec, branch: place.branch, cluster: place.cluster, city: place.city,
        sto: sto, product: pg, value: num(r.value)
      });
      if (sto) {
        var c = stoKecCount[sto] || (stoKecCount[sto] = {});
        c[kec] = (c[kec] || 0) + 1;
      }
    });
  });

  // Nama & cluster STO diambil dari kecamatan yang paling sering menjadi lokasi STO itu.
  Object.keys(stoKecCount).forEach(function (sto) {
    var best = null, bestN = -1;
    Object.keys(stoKecCount[sto]).forEach(function (k) {
      if (stoKecCount[sto][k] > bestN) { best = k; bestN = stoKecCount[sto][k]; }
    });
    var place = model.kec[best];
    model.stoMeta[sto] = { code: sto, name: place.name, cluster: place.cluster, branch: place.branch };
  });

  return model;
}
