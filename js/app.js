/* ==========================================================================
 * app.js — kerangka aplikasi: state, filter, pemuatan data, dan event.
 * Tidak berisi logika tampilan halaman (itu ada di js/pages/*.js).
 *
 * Alur:  filter berubah -> load() (ambil payload) -> redraw() (render halaman)
 *        klik peta/tabel/toggle -> redraw() saja (data sudah ada, tanpa server)
 * ========================================================================== */
var App = (function () {
  var cfg = DASH_CONFIG;
  var $ = U.$;
  var PAGES = { summary: SummaryPage, product: ProductPage, territory: TerritoryPage, sto: StoPage };
  var FILTER_KEYS = { 'f-date': 'date', 'f-branch': 'branch', 'f-cluster': 'cluster', 'f-city': 'city', 'f-kec': 'kec' };

  var state = {
    page: 'summary',
    filters: { date: '', branch: '', cluster: '', city: '', kec: '' },
    payload: null,
    geoIdx: {},          // kode kecamatan -> fitur GeoJSON
    kecIdx: {},          // kode kecamatan -> data kecamatan (untuk tooltip)
    ui: {
      expanded: {},      // kartu grafik yang sedang diperbesar
      open: {},          // baris tabel yang sedang dibuka
      zoomCluster: '',   // cluster yang sedang di-zoom pada peta
      mapMetric: 'IO',   // IO | RE | PS
      mapColor: 'mom',   // mom | mtd
      stoActiveOnly: false,
      stoDistrict: ''
    }
  };

  var seq = 0, toastTimer = null, lastCompact = null;
  var main = $('#main'), topbar = $('#topbar'), tip = $('#tip');

  /* ---------- Umpan balik ---------- */
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function showStatus(msg, isError) {
    var el = $('#status');
    el.hidden = !msg;
    el.textContent = msg || '';
    el.classList.toggle('is-error', !!isError);
  }

  /* ---------- Data ---------- */
  function params() {
    var f = state.filters;
    return { asOf: f.date, branch: f.branch, cluster: f.cluster, city: f.city, kec: f.kec };
  }

  function indexKecs(p) {
    var idx = {};
    p.territory.map.clusters.forEach(function (c) {
      c.kecs.forEach(function (k) { idx[k.id] = k; });
    });
    return idx;
  }

  function buildGeoIdx(geo) {
    var idx = {};
    if (!geo || !geo.features) return idx;
    geo.features.forEach(function (f) {
      var key = String(parseInt(f.properties[cfg.GEO.KEC_PROPERTY], 10));
      if (key !== 'NaN') idx[key] = f;
    });
    return idx;
  }

  /** Ambil payload. Respons lama (dari permintaan sebelumnya) diabaikan. */
  function load() {
    var my = ++seq;
    main.classList.add('is-loading');
    return Api.getPayload(params()).then(function (p) {
      if (my !== seq) return;
      state.payload = p;
      if (!state.filters.date) state.filters.date = p.meta.asOf;
      state.kecIdx = indexKecs(p);
      showStatus('');
      syncFilterControls(p);
      redraw();
    }).catch(function (err) {
      if (my !== seq) return;
      showStatus('Gagal memuat data: ' + (err && err.message ? err.message : err), true);
    }).then(function () {
      if (my === seq) main.classList.remove('is-loading');
    });
  }

  /* ---------- Render ---------- */
  function redraw() {
    var p = state.payload;
    if (!p) return;
    Charts.destroyAll();
    document.querySelectorAll('.page').forEach(function (sec) {
      sec.hidden = sec.id !== 'page-' + state.page;
    });
    document.querySelectorAll('.tab').forEach(function (t) {
      t.setAttribute('aria-selected', t.dataset.page === state.page ? 'true' : 'false');
    });
    var root = $('#page-' + state.page);
    var page = PAGES[state.page];
    root.innerHTML = page.render(p, state);
    page.mount(root, p, state);
  }

  /* ---------- Filter ---------- */
  function fillSelect(el, items, value, allLabel) {
    el.innerHTML = '<option value="">' + U.esc(allLabel) + '</option>' + items.map(function (it) {
      return '<option value="' + U.esc(it.value) + '">' + U.esc(it.label) + '</option>';
    }).join('');
    el.value = items.some(function (it) { return it.value === value; }) ? value : '';
    return el.value;
  }

  /** Isi pilihan filter secara berjenjang: branch -> cluster -> city -> kecamatan. */
  function syncFilterControls(p) {
    var f = state.filters, o = p.options;
    var clusterBranch = {};
    o.clusters.forEach(function (c) { clusterBranch[c.name] = c.branch; });

    f.branch = fillSelect($('#f-branch'), o.branches.map(function (b) {
      return { value: b, label: b };
    }), f.branch, 'Semua branch');

    var clusters = o.clusters.filter(function (c) { return !f.branch || c.branch === f.branch; });
    f.cluster = fillSelect($('#f-cluster'), clusters.map(function (c) {
      return { value: c.name, label: c.name };
    }), f.cluster, 'Semua cluster');

    var cities = o.cities.filter(function (c) {
      return (!f.cluster || c.cluster === f.cluster) && (!f.branch || clusterBranch[c.cluster] === f.branch);
    }).map(function (c) { return c.name; }).sort();
    f.city = fillSelect($('#f-city'), cities.map(function (c) { return { value: c, label: c }; }), f.city, 'Semua kabupaten/kota');

    var kecs = o.kecs.filter(function (k) {
      return (!f.branch || k.branch === f.branch) && (!f.cluster || k.cluster === f.cluster) && (!f.city || k.city === f.city);
    }).sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
    f.kec = fillSelect($('#f-kec'), kecs.map(function (k) {
      return { value: k.id, label: k.name + ' (' + k.id + ')' };
    }), f.kec, 'Semua kecamatan');

    var dateEl = $('#f-date');
    dateEl.min = p.meta.minDay;
    dateEl.max = p.meta.maxDay;
    dateEl.value = f.date;
    $('#date-prev').disabled = !f.date || f.date <= p.meta.minDay;
    $('#date-next').disabled = !f.date || f.date >= p.meta.maxDay;
    $('#last-update').textContent = U.todayLabel();
  }

  function onFilterChange(id, value) {
    var key = FILTER_KEYS[id];
    if (!key) return;
    var f = state.filters;
    if (key === 'date' && !value) return;
    f[key] = value;
    if (key === 'branch') { f.cluster = ''; f.city = ''; f.kec = ''; }
    if (key === 'cluster') { f.city = ''; f.kec = ''; }
    if (key === 'city') { f.kec = ''; }
    load();
  }

  function shiftDate(n) {
    var p = state.payload;
    if (!p) return;
    var d = U.addDays(state.filters.date || p.meta.asOf, n);
    if (d < p.meta.minDay || d > p.meta.maxDay) return;
    state.filters.date = d;
    load();
  }

  function reset() {
    state.filters = { date: '', branch: '', cluster: '', city: '', kec: '' };
    load();
  }

  /** Klik kecamatan: pilih, atau batalkan bila sudah terpilih. */
  function pickKec(id) {
    state.filters.kec = state.filters.kec === id ? '' : id;
    load();
  }

  /* ---------- Event ---------- */
  function onClick(e) {
    var el = e.target.closest('[data-action],[data-toggle],[data-png],[data-expand],[data-page]');
    if (!el) return;

    if (el.dataset.png !== undefined) {
      var card = el.closest('.exportable');
      var stamp = state.payload ? state.payload.meta.asOf : '';
      Png.download(card, el.dataset.png + '_' + stamp);
      return;
    }
    if (el.dataset.toggle !== undefined) {
      state.ui.open[el.dataset.toggle] = !state.ui.open[el.dataset.toggle];
      return redraw();
    }
    if (el.dataset.expand !== undefined) {
      var on = el.classList.toggle('is-expanded');
      state.ui.expanded[el.dataset.expand] = on;
      return;
    }
    if (el.dataset.page !== undefined) {
      state.page = el.dataset.page;
      window.scrollTo({ top: 0 });
      return redraw();
    }
    switch (el.dataset.action) {
      case 'pick-kec': return pickKec(el.dataset.id);
      case 'zoom': state.ui.zoomCluster = el.dataset.cluster; return redraw();
      case 'unzoom': state.ui.zoomCluster = ''; return redraw();
      case 'map-metric': state.ui.mapMetric = el.dataset.value; return redraw();
      case 'map-color': state.ui.mapColor = el.dataset.value; return redraw();
      case 'sto-active': state.ui.stoActiveOnly = el.dataset.value === '1'; return redraw();
    }
  }

  function onChange(e) {
    var t = e.target;
    if (t.dataset && t.dataset.change === 'sto-district') {
      state.ui.stoDistrict = t.value;
      return redraw();
    }
    onFilterChange(t.id, t.value);
  }

  function onMouseOver(e) {
    var el = e.target.closest ? e.target.closest('[data-kec]') : null;
    if (!el) { tip.hidden = true; return; }
    var k = state.kecIdx[el.dataset.kec];
    if (!k) return;
    tip.innerHTML = HeatMap.tipHtml(k);
    tip.hidden = false;
  }

  function onMouseMove(e) {
    if (tip.hidden) return;
    var x = e.clientX + 14, y = e.clientY + 14;
    if (x + tip.offsetWidth > window.innerWidth - 8) x = e.clientX - tip.offsetWidth - 14;
    if (y + tip.offsetHeight > window.innerHeight - 8) y = e.clientY - tip.offsetHeight - 14;
    tip.style.left = Math.max(8, x) + 'px';
    tip.style.top = Math.max(8, y) + 'px';
  }

  /** Header menjadi ringkas saat digulir: judul disembunyikan, tab + filter tetap terlihat. */
  function onScroll() {
    var y = window.scrollY;
    var compact = lastCompact ? y > 40 : y > 120;
    if (compact !== lastCompact) {
      topbar.classList.toggle('is-compact', compact);
      lastCompact = compact;
    }
  }

  function bind() {
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('mouseover', onMouseOver);
    document.addEventListener('mousemove', onMouseMove);
    window.addEventListener('scroll', onScroll, { passive: true });

    $('#filter-toggle').addEventListener('click', function () {
      var open = $('#filters').classList.toggle('is-open');
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $('#date-prev').addEventListener('click', function () { shiftDate(-1); });
    $('#date-next').addEventListener('click', function () { shiftDate(1); });
    $('#reset').addEventListener('click', reset);
  }

  function init() {
    $('#region-label').textContent = cfg.REGION_LABEL;
    $('#page-title').textContent = cfg.TITLE;
    document.title = cfg.TITLE;
    bind();
    onScroll();
    load();
    Api.getGeoJson().then(function (geo) {
      if (!geo) return;
      state.geoIdx = buildGeoIdx(geo);
      if (state.page === 'territory') redraw();
    });
  }

  init();

  return { toast: toast, pickKec: pickKec, redraw: redraw, load: load };
})();
