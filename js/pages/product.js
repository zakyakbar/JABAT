/* ==========================================================================
 * pages/product.js — halaman Product
 *   Performance by Product (per metrik: batang + tabel) ·
 *   IO/RE/PS per Product · Cluster & Branch
 * Tidak ada drill-down per kabupaten pada halaman ini.
 * ========================================================================== */
var ProductPage = (function () {
  var M = ['IO', 'RE', 'PS'];
  var COLS = Table.COLS;

  function render(p, s) {
    var pr = p.product, tot = pr.total, open = s.ui.open;

    // Kontr. total region = 100% (pembagi = total itu sendiri)
    M.forEach(function (m) { if (tot[m] && !U.isNum(tot[m].kontr)) tot[m].kontr = 1; });

    var perProduct = M.map(function (m) {
      var bars = Table.bars(pr.rows.map(function (r) {
        var c = r.cells[m];
        return { name: r.label, value: c ? c.mtd : 0, title: c ? 'M-1 ' + U.fmtInt(c.m1) : '' };
      }));
      var tbl = Table.grouped({
        leftCols: [{ l: 'Produk', k: 'label', w: 150 }],
        groups: [{ label: m, pick: function (r) { return r.cells[m]; }, cols: COLS.product }],
        rows: pr.rows,
        total: { label: 'Total', kind: 'total', cells: tot },
        stickyLeft: 1, showChildren: false, expanded: open, keyPrefix: 'pr-' + m + '-'
      });
      return '<article class="card exportable">' +
        '<div class="card-head"><div><h3>Performance by Product · ' + m + '</h3>' +
        '<p>Batang: MTD per produk</p></div><div class="actions">' + Png.button('product-' + m) + '</div></div>' +
        '<div class="bars">' + bars + '</div>' + tbl + '</article>';
    }).join('');

    var byCluster = Table.grouped({
      leftCols: [{ l: 'Branch', k: 'branch', w: 110 }, { l: 'Cluster', k: 'name', w: 150 }],
      groups: M.map(function (m) { return { label: m, pick: function (r) { return r.cells[m]; }, cols: COLS.product }; }),
      rows: pr.byCluster.rows, total: pr.byCluster.total,
      stickyLeft: 2, showChildren: false, expanded: open, keyPrefix: 'pc-'
    });

    return '<p class="tbl-note">' + U.esc(U.periodNote(p.meta)) + '</p>' +
      '<section class="block"><h2 class="block-title">Performance by Product</h2>' +
        '<div class="grid">' + perProduct + '</div></section>' +
      '<section class="block"><h2 class="block-title">IO / RE / PS per Product · Cluster &amp; Branch</h2>' +
        '<article class="card exportable"><div class="card-head"><div><h3>IO / RE / PS per Cluster &amp; Branch</h3>' +
        '<p>Angka per cluster dan branch, MTD ' + U.esc(p.meta.monthLabel) + '</p></div><div class="actions">' + Png.button('product-cluster') + '</div></div>' +
        byCluster + '</article></section>';
  }

  return { title: 'Product', render: render, mount: function () {} };
})();
