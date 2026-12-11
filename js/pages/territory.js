/* ==========================================================================
 * pages/territory.js — halaman Territory
 *   1. Peta performance kecamatan per cluster (heat map; klik cluster = zoom,
 *      klik kecamatan = filter dashboard)
 *   2. Matriks kecamatan — [REVISI-NANTI] tampilan dibiarkan dulu, hanya ditandai
 *   3. Territory Summary RE dan PS
 * ========================================================================== */
var TerritoryPage = (function () {
  var M = ['IO', 'RE', 'PS'];
  var COLS = Table.COLS;
  var MATRIX_COLORS = ['#E4002B', '#14213D', '#15803D', '#D97706', '#7C3AED', '#0E7490'];

  function maxMtd(clusters, m) {
    var mx = 1;
    clusters.forEach(function (c) {
      c.kecs.forEach(function (k) { var v = k[m]; if (v && v.mtd > mx) mx = v.mtd; });
    });
    return mx;
  }

  function seg(items, current, action) {
    return '<div class="seg" role="group">' + items.map(function (it) {
      return '<button data-action="' + action + '" data-value="' + it.v + '" aria-pressed="' +
        (current === it.v ? 'true' : 'false') + '">' + it.l + '</button>';
    }).join('') + '</div>';
  }

  /** Satu kartu cluster: judul + nilai + peta. */
  function clusterCard(c, m, mode, mx, zoomed, hidden, sel, geo) {
    var t = c.total[m];
    var metric = '<span class="cc-metric"><b>' + m + ' ' + U.fmtInt(t.mtd) + '</b> · ' + U.g(t.mom) + '</span>';
    var png = Png.button('peta-' + c.cluster);
    var head = zoomed
      ? '<div class="cc-head"><button class="btn-back no-png" data-action="unzoom">← Kembali</button>' +
        '<span class="cc-spacer"></span><h3>' + U.esc(c.cluster) + '</h3>' + metric + png + '</div>'
      : '<div class="cc-head"><h3 class="cc-title" data-action="zoom" data-cluster="' + U.esc(c.cluster) +
        '" title="Klik untuk memperbesar">' + U.esc(c.cluster) + '</h3><span class="cc-spacer"></span>' + metric + png + '</div>';
    var body = HeatMap.svgHtml(c.kecs, geo, m, mode, mx, sel) || HeatMap.tilesHtml(c.kecs, m, mode, mx, sel);
    var attrs = zoomed ? '' : ' data-action="zoom" data-cluster="' + U.esc(c.cluster) + '" title="Klik untuk memperbesar"';
    return '<article class="card cluster-card exportable' + (zoomed ? ' is-zoomed' : '') + (hidden ? ' is-hidden' : '') + '">' +
      head + '<div class="cc-body"' + attrs + '>' + body + '</div></article>';
  }

  function mapCard(p, s) {
    var ui = s.ui, m = ui.mapMetric, mode = ui.mapColor;
    var clusters = p.territory.map.clusters;
    var zoom = clusters.some(function (c) { return c.cluster === ui.zoomCluster; }) ? ui.zoomCluster : '';
    var mx = maxMtd(clusters, m);
    var cards = clusters.map(function (c) {
      return clusterCard(c, m, mode, mx, c.cluster === zoom, !!zoom && c.cluster !== zoom, s.filters.kec, s.geoIdx);
    }).join('');

    return '<article class="card exportable">' +
      '<div class="card-head"><div><h3>Peta performance kecamatan per cluster</h3>' +
      '<p>Data territory s/d ' + U.esc(U.dayLong(p.meta.territoryDate)) + ' · ' + U.esc(p.meta.monthLabel) + '</p></div>' +
      '<div class="actions">' + Png.button('peta-kecamatan') + '</div></div>' +
      '<div class="toolbar">' +
        '<div class="group"><span>Metrik</span>' + seg(
          M.map(function (x) { return { v: x, l: x }; }), m, 'map-metric') + '</div>' +
        '<div class="group"><span>Warna</span>' + seg([
          { v: 'mom', l: 'Growth MoM' }, { v: 'mtd', l: 'MTD' }], mode, 'map-color') + '</div>' +
      '</div>' +
      HeatMap.legendHtml(mode, mx) +
      '<div class="cluster-grid' + (zoom ? ' is-zoomed' : '') + '" style="margin-top:12px">' + cards + '</div>' +
      '</article>';
  }

  function matrixCard(p) {
    var mx = p.territory.matrix, q = mx.quadrant;
    return '<article class="card matrix-card exportable">' +
      '<div class="card-head"><div><span class="revisi-badge">Revisi nanti</span>' +
      '<h3 style="margin-top:8px">Matriks kecamatan · RE MTD vs Growth RE MoM</h3>' +
      '<p>Batas vertikal: median RE MTD = ' + U.fmtDec(mx.medianX) + ' · kecamatan baru (M-1 = 0): ' +
      U.fmtInt(mx.newCount) + ' tidak ditampilkan · klik titik untuk memfilter kecamatan</p></div>' +
      '<div class="actions">' + Png.button('matriks-kecamatan') + '</div></div>' +
      '<div class="matrix-box"><canvas id="chart-matrix" role="img" aria-label="Matriks kecamatan"></canvas></div>' +
      '<p class="tbl-note" style="margin-top:8px">Kuadran: kecil·tumbuh ' + q.kecilTumbuh + ' · besar·tumbuh ' + q.besarTumbuh +
      ' · kecil·turun ' + q.kecilTurun + ' · besar·turun ' + q.besarTurun + '</p>' +
      '</article>';
  }

  function pickM(m) { return function (r) { return r.M[m]; }; }

  /** Baris per kabupaten/kota, disisipi subtotal per branch. */
  function summaryRows(sum) {
    var rows = [];
    sum.branches.forEach(function (b) {
      var bn = b.name.replace('BRANCH ', '');
      sum.rows.filter(function (r) { return r.branch === bn; }).forEach(function (r) { rows.push(r); });
      rows.push(Object.assign({}, b, { kind: 'sub' }));
    });
    return rows;
  }

  function summaryCard(p, m, s) {
    var sum = p.territory.summary[m];
    var tbl = Table.grouped({
      leftCols: [{ l: 'Cluster', k: 'cluster', w: 110 }, { l: 'Kabupaten / Kota', k: 'name', w: 150 }, { l: '#Kec', k: 'nKec', w: 60 }],
      groups: [
        { label: 'Growth Territory', pick: pickM(m), cols: COLS.territory },
        { label: 'Kecamatan Growth', pick: pickM(m), cols: COLS.kecGrowth },
        { label: 'Kecamatan Aktif', pick: pickM(m), cols: COLS.kecAktif }
      ],
      rows: summaryRows(sum),
      total: Object.assign({}, sum.total, { kind: 'total' }),
      stickyLeft: 2, showChildren: false, expanded: s.ui.open, keyPrefix: 'ts-' + m + '-'
    });
    return '<article class="card exportable">' +
      '<div class="card-head"><div><h3>Territory Summary · ' + m + '</h3>' +
      '<p>Per kabupaten/kota · ' + U.esc(p.meta.monthLabel) + '</p></div>' +
      '<div class="actions">' + Png.button('territory-summary-' + m) + '</div></div>' + tbl + '</article>';
  }

  function render(p, s) {
    var mapBlock = '<section class="block"><h2 class="block-title">Peta kecamatan</h2>' + mapCard(p, s) + '</section>';
    var matrixBlock = '<section class="block"><h2 class="block-title">Matriks kecamatan</h2>' + matrixCard(p) + '</section>';
    var sumBlock = '<section class="block"><h2 class="block-title">Territory Summary</h2><div class="grid">' +
      summaryCard(p, 'RE', s) + summaryCard(p, 'PS', s) + '</div></section>';
    return '<p class="tbl-note">' + U.esc(U.periodNote(p.meta)) + '</p>' + mapBlock + matrixBlock + sumBlock;
  }

  function mount(root, p, s) {
    var mx = p.territory.matrix;
    var colors = {};
    p.options.branches.forEach(function (b, i) { colors[b] = MATRIX_COLORS[i % MATRIX_COLORS.length]; });
    Charts.matrix('matrix', root.querySelector('#chart-matrix'), {
      points: mx.points, median: mx.medianX, colors: colors,
      counts: mx.quadrant,
      onPick: function (id) { App.pickKec(id); }
    });
  }

  return { title: 'Territory', render: render, mount: mount };
})();
