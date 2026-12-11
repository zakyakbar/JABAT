/* ==========================================================================
 * heatmap.js — pewarnaan & gambar peta kecamatan per cluster
 *
 * - Jika GeoJSON batas kecamatan tersedia  -> poligon (SVG).
 * - Jika belum tersedia                    -> tile map (kotak per kecamatan).
 * Warna mengikuti skala di pages.css / legenda halaman Territory.
 * ========================================================================== */
var HeatMap = (function () {
  var WHITE = [248, 248, 246], RED = [225, 29, 72], GREEN = [21, 128, 61], BRAND = [228, 0, 43];

  function rgb(c) { return 'rgb(' + c.map(function (v) { return Math.round(v); }).join(',') + ')'; }
  function mix(a, b, t) { return [0, 1, 2].map(function (i) { return a[i] + (b[i] - a[i]) * t; }); }

  /** Growth MoM: merah (-50%) -> putih (0) -> hijau (+50%). Baru = biru navy. */
  function growthFill(k) {
    if (k.nodata) return 'var(--nodata)';
    if (k.isNew) return 'var(--new)';
    if (!U.isNum(k.mom)) return 'var(--nodata)';
    var t = Math.max(-0.5, Math.min(0.5, k.mom));
    return t < 0 ? rgb(mix(WHITE, RED, -t / 0.5)) : rgb(mix(WHITE, GREEN, t / 0.5));
  }

  /** MTD: putih kemerahan (1) -> merah (nilai maksimum). 0 = tanpa transaksi. */
  function mtdFill(v, max) {
    if (!v) return 'var(--nodata)';
    var t = max > 1 ? (v - 1) / (max - 1) : 1;
    return rgb(mix([253, 235, 239], BRAND, 0.15 + 0.85 * Math.max(0, Math.min(1, t))));
  }

  function fillOf(k, metric, mode, max) {
    var v = k[metric];
    return mode === 'mom' ? growthFill(v) : mtdFill(v.mtd, max);
  }

  function textOn(fill) { return fill === 'var(--new)' ? '#fff' : '#1f2937'; }

  function shortName(name) {
    return String(name || '').replace(/^KOTA /, '').replace(/^KAB /, '');
  }

  /** Tile map: kotak per kecamatan, dikelompokkan per kabupaten/kota. */
  function tilesHtml(kecs, metric, mode, max, selId) {
    var byCity = {};
    kecs.forEach(function (k) { (byCity[k.city] = byCity[k.city] || []).push(k); });
    return Object.keys(byCity).sort().map(function (city) {
      var tiles = byCity[city].slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (k) {
        var fill = fillOf(k, metric, mode, max);
        var sel = selId && selId === k.id ? ' is-sel' : '';
        return '<div class="tile' + sel + '" data-kec="' + U.esc(k.id) + '" data-action="pick-kec" data-id="' + U.esc(k.id) +
          '" style="background:' + fill + ';color:' + textOn(fill) + '">' + U.esc(shortName(k.name)) + '</div>';
      }).join('');
      return '<div class="tile-city">' + U.esc(city) + '</div><div class="tiles">' + tiles + '</div>';
    }).join('');
  }

  /** Ring dari Polygon / MultiPolygon GeoJSON. */
  function ringsOf(geom) {
    if (!geom) return [];
    if (geom.type === 'Polygon') return geom.coordinates;
    if (geom.type === 'MultiPolygon') return geom.coordinates.reduce(function (a, p) { return a.concat(p); }, []);
    return [];
  }

  /** Satu SVG berisi sekumpulan kecamatan, diskalakan sesuai kotaknya sendiri. */
  function projectSvg(feats, metric, mode, max, selId, label) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    feats.forEach(function (x) {
      ringsOf(x.f.geometry).forEach(function (ring) {
        ring.forEach(function (pt) {
          if (pt[0] < minX) minX = pt[0];
          if (pt[0] > maxX) maxX = pt[0];
          if (pt[1] < minY) minY = pt[1];
          if (pt[1] > maxY) maxY = pt[1];
        });
      });
    });
    var kx = Math.cos(((minY + maxY) / 2) * Math.PI / 180);
    var w = (maxX - minX) * kx, h = maxY - minY, pad = 6, W = 600;
    var s = (W - 2 * pad) / Math.max(w, h, 1e-9);
    var VW = Math.round(w * s + 2 * pad), VH = Math.round(h * s + 2 * pad);
    var paths = feats.map(function (x) {
      var d = ringsOf(x.f.geometry).map(function (ring) {
        return 'M' + ring.map(function (pt) {
          return ((pt[0] - minX) * kx * s + pad).toFixed(1) + ' ' + ((maxY - pt[1]) * s + pad).toFixed(1);
        }).join('L') + 'Z';
      }).join('');
      var fill = fillOf(x.k, metric, mode, max);
      var sel = selId && selId === x.k.id ? ' is-sel' : '';
      return '<path d="' + d + '" fill="' + fill + '" class="' + sel + '" data-kec="' + U.esc(x.k.id) +
        '" data-action="pick-kec" data-id="' + U.esc(x.k.id) + '"><title>' + U.esc(x.k.name) + '</title></path>';
    }).join('');
    return '<svg class="map-svg" viewBox="0 0 ' + VW + ' ' + VH + '" role="img" aria-label="' + U.esc(label) + '">' + paths + '</svg>';
  }

  /**
   * Peta poligon SVG untuk satu cluster. Kabupaten/kota di GEO.INSET_CITIES
   * (kepulauan) digambar di inset terpisah. Null jika tidak ada geometri.
   */
  function svgHtml(kecs, geoIdx, metric, mode, max, selId) {
    var feats = kecs.map(function (k) { return { k: k, f: geoIdx[k.id] }; }).filter(function (x) { return x.f; });
    if (!feats.length) return null;
    var insetCities = (DASH_CONFIG.GEO && DASH_CONFIG.GEO.INSET_CITIES) || [];
    var isInset = function (x) { return insetCities.indexOf(x.k.city) !== -1; };
    var main = feats.filter(function (x) { return !isInset(x); });
    var inset = feats.filter(isInset);
    if (!main.length) { main = inset; inset = []; }

    var html = projectSvg(main, metric, mode, max, selId, 'Peta kecamatan');
    if (inset.length) {
      var label = inset[0].k.city.replace(/^ADMINISTRASI /, '').replace(/^KOTA /, '');
      html += '<div class="map-inset"><div class="map-inset-label">' + U.esc(label) + ' (skala terpisah)</div>' +
        projectSvg(inset, metric, mode, max, selId, 'Peta ' + label) + '</div>';
    }
    return html;
  }

  /** Isi tooltip untuk satu kecamatan. */
  function tipHtml(k) {
    function line(label, v) {
      return '<div class="tt-row"><b>' + label + '</b>: MTD ' + U.fmtInt(v.mtd) + ' · M-1 ' + U.fmtInt(v.m1) +
        ' · MoM ' + U.g(v.mom) + ' · D ' + U.fmtInt(v.d) + '</div>';
    }
    return '<div class="tt-name">' + U.esc(k.name) + '</div>' +
      '<div class="tt-sub">' + U.esc(k.city) + ' · ' + U.esc(k.branch) + '</div>' +
      '<div style="margin-top:6px">' + line('IO', k.IO) + line('RE', k.RE) + line('PS', k.PS) + '</div>';
  }

  function legendHtml(mode, max) {
    if (mode === 'mom') {
      return '<div class="legend">' +
        '<span class="legend-item"><span>≤ −50%</span><span class="gradient-bar growth"></span><span>≥ +50%</span></span>' +
        '<span class="legend-item"><span class="swatch" style="background:var(--new)"></span>Baru (M-1 = 0)</span>' +
        '<span class="legend-item"><span class="swatch" style="background:var(--nodata)"></span>Tanpa transaksi</span></div>';
    }
    return '<div class="legend">' +
      '<span class="legend-item"><span>1</span><span class="gradient-bar mtd"></span><span>' + U.fmtInt(max) + '</span></span>' +
      '<span class="legend-item"><span class="swatch" style="background:var(--nodata)"></span>0 (tanpa transaksi)</span></div>';
  }

  return {
    fillOf: fillOf, tilesHtml: tilesHtml, svgHtml: svgHtml, tipHtml: tipHtml, legendHtml: legendHtml
  };
})();
