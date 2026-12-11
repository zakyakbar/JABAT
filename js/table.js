/* ==========================================================================
 * table.js — tabel bertingkat: header dua baris, kolom kiri & header beku,
 * baris subtotal/total, dan baris yang bisa dibuka (drill-down).
 *
 * Definisi kolom umum ada di COLS. Ubah label/format di sini saja.
 * ========================================================================== */
var Table = (function () {

  var COLS = {
    summary: [
      { k: 'm1', l: 'M-1', f: 'int' }, { k: 'mtd', l: 'MTD', f: 'int' },
      { k: 'tgt', l: 'TGT', f: 'int' }, { k: 'tgtDay', l: 'TGT/hari', f: 'dec1' }, { k: 'ach', l: 'Ach', f: 'ach' },
      { k: 'd', l: 'D', f: 'int' }, { k: 'd1', l: 'D-1', f: 'int' }, { k: 'd7', l: 'D-7', f: 'int' },
      { k: 'grD1', l: 'Gr D-1', f: 'growth' }, { k: 'grD7', l: 'Gr D-7', f: 'growth' },
      { k: 'mom', l: 'MoM', f: 'growth' }
    ],
    product: [
      { k: 'm1', l: 'M-1', f: 'int' }, { k: 'mtd', l: 'MTD', f: 'int' },
      { k: 'kontr', l: 'Kontr.', f: 'pct' },
      { k: 'd', l: 'D', f: 'int' }, { k: 'd1', l: 'D-1', f: 'int' }, { k: 'd7', l: 'D-7', f: 'int' },
      { k: 'grD1', l: 'Gr D-1', f: 'growth' }, { k: 'grD7', l: 'Gr D-7', f: 'growth' },
      { k: 'mom', l: 'MoM', f: 'growth' }
    ],
    sto: [
      { k: 'm1', l: 'M-1', f: 'int' }, { k: 'mtd', l: 'MTD', f: 'int' }, { k: 'avg', l: 'Avg/hari', f: 'dec1' },
      { k: 'd7', l: 'D-7', f: 'int' }, { k: 'd1', l: 'D-1', f: 'int' }, { k: 'd', l: 'D', f: 'int' },
      { k: 'mom', l: 'MoM', f: 'growth' }, { k: 'wow', l: 'WoW', f: 'growth' }, { k: 'dod', l: 'DoD', f: 'growth' }
    ],
    territory: [
      { k: 'm1', l: 'M-1', f: 'int' }, { k: 'mtd', l: 'MTD', f: 'int' },
      { k: 'd7', l: 'D-7', f: 'int' }, { k: 'd1', l: 'D-1', f: 'int' }, { k: 'd', l: 'D', f: 'int' },
      { k: 'mom', l: 'MoM', f: 'growth' }, { k: 'wow', l: 'WoW', f: 'growth' }, { k: 'dod', l: 'DoD', f: 'growth' }
    ],
    kecGrowth: [
      { k: 'plusMom', l: '+MoM', f: 'int' }, { k: 'minusMom', l: '-MoM', f: 'int' },
      { k: 'zeroMom', l: 'Gr 0%', f: 'int' }, { k: 'pctPlusMom', l: '% + MoM', f: 'pct' },
      { k: 'plusWow', l: '+WoW', f: 'int' }, { k: 'minusWow', l: '-WoW', f: 'int' },
      { k: 'zeroWow', l: 'Gr 0%', f: 'int' }, { k: 'pctPlusWow', l: '% + WoW', f: 'pct' },
      { k: 'plusDod', l: '+DoD', f: 'int' }, { k: 'minusDod', l: '-DoD', f: 'int' },
      { k: 'zeroDod', l: 'Gr 0%', f: 'int' }, { k: 'pctPlusDod', l: '% + DoD', f: 'pct' }
    ],
    kecAktif: [
      { k: 'trx1', l: 'Kec Trx >1', f: 'int' }, { k: 'pctTrx1', l: '% Kec Trx >1', f: 'pct' }
    ]
  };

  function cellText(v, f) {
    switch (f) {
      case 'int': return U.fmtInt(v);
      case 'dec1': return U.fmtDec(v);
      case 'pct': return U.fmtPct(v);
      case 'growth': return U.g(v);
      case 'ach': return U.ach(v);
      default: return v === null || v === undefined ? '—' : U.esc(v);
    }
  }

  /**
   * o = {
   *   leftCols: [{l, k, w, cls}],          kolom kiri (sticky sesuai stickyLeft)
   *   groups:   [{label, pick(row), cols:[{k,l,f}]}],
   *   rows:     [{kind, key, cells|..., children?}],
   *   total:    row | null,
   *   stickyLeft: jumlah kolom kiri yang dibekukan,
   *   maxHeight: '70vh' (opsional),
   *   showChildren: boolean, expanded: {}, keyPrefix: ''
   * }
   */
  function grouped(o) {
    var lefts = o.leftCols || [];
    var stickyN = o.stickyLeft === undefined ? 1 : o.stickyLeft;
    var offsets = [], acc = 0;
    lefts.forEach(function (c) { offsets.push(acc); acc += c.w || 120; });
    var expanded = o.expanded || {};
    var prefix = o.keyPrefix || '';

    var leftStyle = function (i, extra) {
      var s = i < stickyN ? 'left:' + offsets[i] + 'px;' : '';
      return s + (extra || '');
    };
    var head1 = '<tr>' + lefts.map(function (c, i) {
      return '<th rowspan="2" class="lft' + (i < stickyN ? ' sticky' : '') + '" style="' +
        leftStyle(i, 'min-width:' + (c.w || 120) + 'px') + '">' + U.esc(c.l) + '</th>';
    }).join('') + o.groups.map(function (g) {
      return '<th colspan="' + g.cols.length + '">' + U.esc(g.label) + '</th>';
    }).join('') + '</tr>';
    var head2 = '<tr>' + o.groups.map(function (g) {
      return g.cols.map(function (c) { return '<th>' + U.esc(c.l) + '</th>'; }).join('');
    }).join('') + '</tr>';

    function rowHtml(r, key, isChild) {
      var kids = !isChild && o.showChildren && r.children && r.children.length;
      var open = kids && expanded[key];
      var kind = isChild ? 'child' : (r.kind || 'row');
      var left = lefts.map(function (c, i) {
        var text = U.esc(r[c.k] === null || r[c.k] === undefined ? '' : r[c.k]);
        if (i === 0 && kids) {
          text = '<button class="toggle" data-toggle="' + U.esc(key) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
                 (open ? '▾' : '▸') + '</button>' + text;
        }
        return '<td class="lft' + (c.cls ? ' ' + c.cls : '') + (i < stickyN ? ' sticky' : '') + '" style="' +
          leftStyle(i) + '">' + text + '</td>';
      }).join('');
      var cells = o.groups.map(function (g) {
        var src = g.pick ? g.pick(r) : r;
        return g.cols.map(function (c) {
          return '<td>' + cellText(src ? src[c.k] : undefined, c.f) + '</td>';
        }).join('');
      }).join('');
      var html = '<tr class="row-' + kind + '">' + left + cells + '</tr>';
      if (open) {
        r.children.forEach(function (ch) {
          html += rowHtml(ch, key + '|' + ch.name, true);
        });
      }
      return html;
    }

    var body = o.rows.map(function (r, idx) {
      return rowHtml(r, prefix + (r.key || r.name || idx), false);
    }).join('');
    if (o.total) body += rowHtml(o.total, prefix + 'TOTAL', false);

    var style = o.maxHeight ? ' style="--tbl-max:' + o.maxHeight + '"' : '';
    return '<div class="tbl-wrap"' + style + '><table class="tbl"><thead>' + head1 + head2 +
      '</thead><tbody>' + body + '</tbody></table></div>';
  }

  /**
   * Daftar batang horizontal.
   *   items: [{name, value, growth, title, sub}]   (sub = HTML yang sudah di-escape)
   *   o.signed: true -> batang berdasar growth, berwarna naik/turun; false -> batang nilai.
   */
  function bars(items, o) {
    o = o || {};
    var mags = items.map(function (it) {
      var v = o.signed ? it.growth : it.value;
      return U.isNum(v) ? Math.abs(v) : 0;
    });
    var max = Math.max.apply(null, mags.concat([0])) || 1;
    return '<ul class="barlist">' + items.map(function (it, i) {
      var v = o.signed ? it.growth : it.value;
      var w = (mags[i] / max) * 100;
      var cls = o.signed ? (!U.isNum(v) || v === 0 ? 'flat' : v > 0 ? 'up' : 'down') : 'brand';
      var val = o.signed ? U.g(it.growth) : U.fmtInt(it.value);
      return '<li title="' + U.esc(it.title || '') + '"><span class="bl-name">' + U.esc(it.name) +
        (it.sub ? ' <small>' + it.sub + '</small>' : '') + '</span>' +
        '<span class="bl-track"><span class="bl-fill ' + cls + '" style="width:' + w.toFixed(1) + '%"></span></span>' +
        '<span class="' + (o.signed ? 'bl-val' : 'bl-val-mtd') + '">' + val + '</span></li>';
    }).join('') + '</ul>';
  }

  return { COLS: COLS, grouped: grouped, bars: bars };
})();
