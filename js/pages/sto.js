/* ==========================================================================
 * pages/sto.js — halaman STO
 *   Tabel per STO dikelompokkan per branch (district). Kolom STO dan
 *   Nama STO · Cluster dibekukan saat digulir.
 * ========================================================================== */
var StoPage = (function () {
  var M = ['IO', 'RE', 'PS'];
  var COLS = Table.COLS;
  var RASIO_COLS = [{ k: 'reIo', l: 'RE/IO', f: 'pct' }, { k: 'psRe', l: 'PS/RE', f: 'pct' }];

  /** Aktif = ada transaksi pada M-1, MTD, atau D di salah satu metrik. */
  function isActive(cells) {
    return M.some(function (m) {
      var c = cells[m];
      return c && (c.mtd > 0 || c.m1 > 0 || c.d > 0);
    });
  }

  function buildRows(p, s) {
    var ui = s.ui, rows = [];
    p.sto.groups.forEach(function (g) {
      if (ui.stoDistrict && g.name !== ui.stoDistrict) return;
      var list = g.rows.filter(function (r) { return !ui.stoActiveOnly || isActive(r.cells); });
      if (!list.length) return;
      list.forEach(function (r) {
        rows.push(Object.assign({}, r, { label: r.name + ' · ' + r.cluster, kind: 'row' }));
      });
      rows.push({ code: '', label: g.total.name, kind: 'sub', cells: g.total.cells, rasio: g.total.rasio });
    });
    return rows;
  }

  function render(p, s) {
    var ui = s.ui;
    var rows = buildRows(p, s);
    var showTotal = !ui.stoDistrict;
    var groups = M.map(function (m) {
      return { label: m, pick: function (r) { return r.cells[m]; }, cols: COLS.sto };
    }).concat([{ label: 'Rasio MTD', pick: function (r) { return r.rasio; }, cols: RASIO_COLS }]);

    var tbl = Table.grouped({
      leftCols: [{ l: 'STO', k: 'code', w: 90 }, { l: 'Nama STO · Cluster', k: 'label', w: 230 }],
      groups: groups,
      rows: rows,
      total: showTotal ? { code: '', label: p.sto.total.name, kind: 'total', cells: p.sto.total.cells, rasio: p.sto.total.rasio } : null,
      stickyLeft: 2, showChildren: false, expanded: ui.open, keyPrefix: 'sto-'
    });

    var districtOpts = '<option value="">Semua District</option>' + p.options.branches.map(function (b) {
      return '<option value="' + U.esc(b) + '"' + (ui.stoDistrict === b ? ' selected' : '') + '>' + U.esc(b) + '</option>';
    }).join('');

    var tools = '<div class="sto-tools">' +
      '<div class="field"><label for="sto-district">District</label>' +
      '<select id="sto-district" data-change="sto-district">' + districtOpts + '</select></div>' +
      '<div class="seg" role="group">' +
        '<button data-action="sto-active" data-value="0" aria-pressed="' + (!ui.stoActiveOnly) + '">Semua STO</button>' +
        '<button data-action="sto-active" data-value="1" aria-pressed="' + (!!ui.stoActiveOnly) + '">Hanya yang ada transaksi</button>' +
      '</div></div>';

    var footer = '<p class="tbl-note" style="margin-top:10px">Avg/hari = MTD ÷ jumlah hari berjalan · ' +
      'WoW = D vs D-7 · DoD = D vs D-1 · STO diurutkan menurut PS MTD (tertinggi di atas). ' +
      'Data STO s/d ' + U.esc(U.dayLong(p.meta.stoDate)) + '.</p>';

    return '<article class="card exportable">' +
      '<div class="card-head"><div><h3>STO Performance</h3><p>' + U.esc(U.periodNote(p.meta)) + '</p></div>' +
      '<div class="actions">' + Png.button('sto-performance') + '</div></div>' +
      tools +
      '<div class="sto-wrap">' + tbl + '</div>' + footer +
      '</article>';
  }

  return { title: 'STO', render: render, mount: function () {} };
})();
