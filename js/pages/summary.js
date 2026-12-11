/* ==========================================================================
 * pages/summary.js — halaman Summary
 *   KPI region · tren harian · growth MoM · PS per channel & speed ·
 *   rincian per branch / cluster · performa channel per cluster
 *
 * Setiap halaman: render(payload, state) -> HTML, mount(root, payload, state)
 * memasang grafik setelah HTML dimasukkan.
 * ========================================================================== */
var SummaryPage = (function () {
  var M = ['IO', 'RE', 'PS'];
  var COLS = Table.COLS;

  function card(title, desc, body, pngName, extraClass) {
    return '<article class="card exportable ' + (extraClass || '') + '">' +
      '<div class="card-head"><div><h3>' + U.esc(title) + '</h3>' +
      (desc ? '<p>' + U.esc(desc) + '</p>' : '') + '</div>' +
      '<div class="actions">' + (pngName ? Png.button(pngName) : '') + '</div></div>' +
      body + '</article>';
  }

  function section(title, body) {
    return '<section class="block"><h2 class="block-title">' + U.esc(title) + '</h2>' + body + '</section>';
  }

  function kpiCard(m, k, extraMeta) {
    return '<article class="card kpi">' +
      '<div class="kpi-head"><span class="kpi-code">' + m + '</span><span class="kpi-label">MTD</span></div>' +
      '<div class="kpi-value">' + U.fmtInt(k.mtd) + '</div>' +
      '<div class="kpi-meta">' +
        '<span>M-1 <b>' + U.fmtInt(k.m1) + '</b></span>' +
        '<span>AVG/hari <b>' + U.fmtDec(k.avg) + '</b></span>' +
        '<span>TGT <b>' + U.fmtInt(k.tgt) + '</b></span>' +
        '<span>TGT/hari <b>' + U.fmtDec(k.tgtDay) + '</b></span>' +
        '<span>ACH ' + U.ach(k.ach) + '</span>' +
        '<span>MoM ' + U.g(k.mom) + '</span>' +
        '<span>Gap MoM ' + U.g(k.gapMom, U.fmtSigned(k.gapMom)) + '</span>' +
        (extraMeta || '') +
      '</div></article>';
  }

  function chartCard(id, title, desc, expanded) {
    return '<article class="card chart-card exportable' + (expanded ? ' is-expanded' : '') + '" data-expand="' + id + '">' +
      '<div class="card-head"><div><h3>' + U.esc(title) + '</h3><p>' + U.esc(desc) + '</p></div>' +
      '<div class="actions">' + Png.button(id) + '</div></div>' +
      '<div class="chart-box"><canvas id="chart-' + id + '" role="img" aria-label="' + U.esc(title) + '"></canvas></div></article>';
  }

  function ratioSeries(a, b) {
    return {
      cur: a.cur.map(function (v, i) { return b.cur[i] ? v / b.cur[i] : null; }),
      prev: a.prev.map(function (v, i) { return b.prev[i] ? v / b.prev[i] : null; })
    };
  }

  /** Bar growth/nilai untuk satu daftar (branch, cluster, channel, speed). */
  function growthCols(rows, m) {
    return '<div class="bars"><h4>' + m + '</h4>' + Table.bars(rows.map(function (r) {
      return { name: r.name, growth: r.mom, title: 'MTD ' + U.fmtInt(r.mtd) + ' · M-1 ' + U.fmtInt(r.m1) };
    }), { signed: true }) + '</div>';
  }

  function render(p, s) {
    var kpi = p.kpi, ui = s.ui, open = ui.open, exp = ui.expanded;
    var conv = kpi.conv;

    var kpis = '<div class="grid grid-kpi">' +
      kpiCard('IO', kpi.IO) +
      kpiCard('RE', kpi.RE, '<span>RE/IO <b>' + U.fmtPct(conv.REIO.cur) + '</b> <span class="muted">(M-1 ' + U.fmtPct(conv.REIO.prev) + ')</span></span>') +
      kpiCard('PS', kpi.PS, '<span>PS/RE <b>' + U.fmtPct(conv.PSRE.cur) + '</b> <span class="muted">(M-1 ' + U.fmtPct(conv.PSRE.prev) + ')</span></span>') +
      '</div>';

    var trend = section('Tren harian bulan ini dibanding bulan lalu',
      '<div class="grid grid-2">' +
        chartCard('trend-ps', 'PS harian', 'Bulan ini vs bulan lalu', exp['trend-ps']) +
        chartCard('trend-ratio', 'Rasio PS/RE harian', 'Bulan ini vs bulan lalu', exp['trend-ratio']) +
        chartCard('trend-io', 'IO harian', 'Bulan ini vs bulan lalu', exp['trend-io']) +
        chartCard('trend-re', 'RE harian', 'Bulan ini vs bulan lalu', exp['trend-re']) +
      '</div>');

    var growth = section('Growth MoM per Branch & Cluster',
      '<div class="grid grid-2">' +
        card('Growth MoM per Branch', 'MTD dibanding M-1', '<div class="bars-cols">' +
          M.map(function (m) { return growthCols(p.growth.branch[m], m); }).join('') + '</div>', 'growth-branch') +
        card('Growth MoM per Cluster', 'MTD dibanding M-1', '<div class="bars-cols">' +
          M.map(function (m) { return growthCols(p.growth.cluster[m], m); }).join('') + '</div>', 'growth-cluster') +
      '</div>');

    var ps = section('PS per Channel & Speed',
      '<div class="grid grid-2">' +
        card('PS per Channel', 'Nilai MTD', Table.bars(p.ps.channel.map(function (r) {
          return { name: r.name, value: r.mtd, title: 'M-1 ' + U.fmtInt(r.m1), sub: 'MoM ' + U.g(r.mom) };
        })), 'ps-channel') +
        card('PS per Speed', 'Nilai MTD', Table.bars(p.ps.speed.map(function (r) {
          return { name: r.name, value: r.mtd, title: 'M-1 ' + U.fmtInt(r.m1), sub: 'MoM ' + U.g(r.mom) };
        })), 'ps-speed') +
      '</div>');

    var branchTbl = Table.grouped({
      leftCols: [{ l: 'Branch', k: 'name', w: 150 }],
      groups: M.map(function (m) { return { label: m, pick: function (r) { return r.cells[m]; }, cols: COLS.summary }; }),
      rows: p.tables.branch.rows, total: p.tables.branch.total,
      stickyLeft: 1, showChildren: false, expanded: open, keyPrefix: 'br-'
    });
    var clusterTbl = Table.grouped({
      leftCols: [{ l: 'Branch', k: 'branch', w: 110 }, { l: 'Cluster', k: 'name', w: 150 }],
      groups: M.map(function (m) { return { label: m, pick: function (r) { return r.cells[m]; }, cols: COLS.summary }; }),
      rows: p.tables.cluster.rows, total: p.tables.cluster.total,
      stickyLeft: 2, showChildren: false, expanded: open, keyPrefix: 'cl-'
    });

    var CH_COLS = [
      { k: 'm1', l: 'M-1', f: 'int' }, { k: 'mtd', l: 'MTD', f: 'int' }, { k: 'tgtDay', l: 'TGT/hari', f: 'dec1' },
      { k: 'ach', l: 'Ach', f: 'ach' }, { k: 'mom', l: 'MoM', f: 'growth' }
    ];
    var chanTbl = Table.grouped({
      leftCols: [{ l: 'Branch', k: 'branch', w: 110 }, { l: 'Cluster', k: 'name', w: 150 }],
      groups: p.ps.byChannel.channels.map(function (ch) {
        return { label: ch, pick: function (r) { return r.cells[ch]; }, cols: CH_COLS };
      }),
      rows: p.ps.byChannel.rows, total: p.ps.byChannel.total,
      stickyLeft: 2, showChildren: false, expanded: open, keyPrefix: 'ch-'
    });

    var tables = section('Rincian per Branch',
        card('Rincian per Branch', 'Semua metrik region per branch', branchTbl, 'rincian-branch')) +
      section('Rincian per Cluster',
        card('Rincian per Cluster', 'Klik kabupaten/kota tidak tersedia pada tampilan ini', clusterTbl, 'rincian-cluster')) +
      section('Performance by Channel per Cluster / City',
        card('PS per Channel per Cluster', 'Nilai PS per kanal', chanTbl, 'channel-cluster'));

    return '<p class="tbl-note">' + U.esc(U.periodNote(p.meta)) + '</p>' +
      kpis + trend + growth + ps + tables;
  }

  function mount(root, p, s) {
    var t = p.trend, meta = p.meta, charts = [
      ['trend-ps', t.PS, U.fmtInt],
      ['trend-ratio', ratioSeries(t.PS, t.RE), U.fmtPct],
      ['trend-io', t.IO, U.fmtInt],
      ['trend-re', t.RE, U.fmtInt]
    ];
    charts.forEach(function (c) {
      Charts.line(c[0], root.querySelector('#chart-' + c[0]), {
        cur: c[1].cur, prev: c[1].prev,
        curLabel: meta.monthLabel, prevLabel: meta.prevLabel, yFmt: c[2]
      });
    });
  }

  return { title: 'Summary', render: render, mount: mount };
})();
