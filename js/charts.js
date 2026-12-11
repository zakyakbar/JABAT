/* ==========================================================================
 * charts.js — grafik (Chart.js): tren harian dan matriks kecamatan
 * ========================================================================== */
var Charts = (function () {
  var registry = {};

  function cssVar(name, fallback) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }

  function create(id, canvas, config) {
    if (!canvas || typeof Chart === 'undefined') return null;
    if (registry[id]) registry[id].destroy();
    registry[id] = new Chart(canvas, config);
    return registry[id];
  }

  function destroyAll() {
    Object.keys(registry).forEach(function (k) { registry[k].destroy(); delete registry[k]; });
  }

  /** Grafik garis: bulan ini (solid) vs bulan lalu (putus-putus). */
  function line(id, canvas, o) {
    var n = Math.max(o.cur.length, o.prev.length), labels = [], i;
    for (i = 1; i <= n; i++) labels.push(i);
    function pad(arr) {
      var out = [];
      for (var j = 0; j < n; j++) out.push(j < arr.length ? arr[j] : null);
      return out;
    }
    var brand = cssVar('--brand', '#E4002B'), muted = cssVar('--muted-2', '#9CA3AF');
    return create(id, canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          { label: o.curLabel, data: pad(o.cur), borderColor: brand, backgroundColor: brand,
            borderWidth: 2.25, pointRadius: 2.5, pointHoverRadius: 5, tension: 0.3, spanGaps: false },
          { label: o.prevLabel, data: pad(o.prev), borderColor: muted,
            borderWidth: 1.5, borderDash: [6, 5], pointRadius: 0, tension: 0.3, spanGaps: false }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8 } },
          tooltip: {
            callbacks: {
              title: function (items) { return 'Tanggal ' + items[0].label; },
              label: function (c) {
                return c.dataset.label + ': ' + (c.parsed.y === null ? '—' : o.yFmt(c.parsed.y));
              }
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { maxTicksLimit: 12 } },
          y: {
            beginAtZero: o.yMin === undefined,
            min: o.yMin, max: o.yMax,
            ticks: { callback: function (v) { return o.yFmt(v); } }
          }
        }
      }
    });
  }

  /**
   * [REVISI-NANTI] Matriks kecamatan: x = RE MTD, y = growth RE MoM.
   * o: { points, median, counts, colors, onPick(id) }
   */
  function matrix(id, canvas, o) {
    var YMIN = -1, YMAX = 2;
    var groups = {};
    o.points.forEach(function (p) { (groups[p.branch] = groups[p.branch] || []).push(p); });
    var datasets = Object.keys(groups).map(function (b) {
      return {
        label: b,
        backgroundColor: (o.colors || {})[b] || '#888',
        borderColor: '#fff', borderWidth: 1, pointRadius: 5, pointHoverRadius: 7,
        data: groups[b].map(function (p) {
          return { x: p.x, y: Math.max(YMIN, Math.min(YMAX, p.y)), id: p.id, name: p.name, raw: p.y };
        })
      };
    });
    var quad = {
      id: 'quadrants',
      beforeDraw: function (chart) {
        var a = chart.chartArea;
        if (!a) return;
        var ctx = chart.ctx, sx = chart.scales.x, sy = chart.scales.y;
        var xm = sx.getPixelForValue(o.median), y0 = sy.getPixelForValue(0);
        var c = o.counts;
        ctx.save();
        ctx.fillStyle = 'rgba(21,128,61,0.07)';
        ctx.fillRect(a.left, a.top, xm - a.left, y0 - a.top);
        ctx.fillRect(xm, a.top, a.right - xm, y0 - a.top);
        ctx.fillStyle = 'rgba(220,38,38,0.07)';
        ctx.fillRect(a.left, y0, xm - a.left, a.bottom - y0);
        ctx.fillRect(xm, y0, a.right - xm, a.bottom - y0);
        ctx.strokeStyle = '#374151'; ctx.setLineDash([5, 4]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(xm, a.top); ctx.lineTo(xm, a.bottom); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(a.left, y0); ctx.lineTo(a.right, y0); ctx.stroke();
        ctx.fillStyle = '#374151'; ctx.font = '600 11px Inter, sans-serif';
        ctx.fillText('RE kecil · tumbuh (' + c.kecilTumbuh + ')', a.left + 8, a.top + 16);
        ctx.textAlign = 'right';
        ctx.fillText('RE besar · tumbuh (' + c.besarTumbuh + ')', a.right - 8, a.top + 16);
        ctx.fillText('RE besar · turun (' + c.besarTurun + ')', a.right - 8, a.bottom - 8);
        ctx.textAlign = 'left';
        ctx.fillText('RE kecil · turun (' + c.kecilTurun + ')', a.left + 8, a.bottom - 8);
        ctx.restore();
      }
    };
    return create(id, canvas, {
      type: 'scatter',
      data: { datasets: datasets },
      plugins: [quad],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: function (evt, els, chart) {
          if (!els.length) return;
          var d = chart.data.datasets[els[0].datasetIndex].data[els[0].index];
          if (o.onPick) o.onPick(d.id);
        },
        plugins: {
          legend: { position: 'top', align: 'start', labels: { usePointStyle: true, boxWidth: 8 } },
          tooltip: {
            callbacks: {
              title: function (items) { return items[0].raw.name; },
              label: function (c) {
                return 'RE MTD ' + c.raw.x + ' · MoM ' + U.fmtGrowth(c.raw.raw);
              }
            }
          }
        },
        scales: {
          x: { min: 0, title: { display: true, text: 'RE MTD (skala akar)' }, grid: { display: false } },
          y: {
            min: YMIN, max: YMAX,
            title: { display: true, text: 'Growth RE MoM' },
            ticks: { callback: function (v) { return Math.round(v * 100) + '%'; } }
          }
        }
      }
    });
  }

  return { line: line, matrix: matrix, destroyAll: destroyAll };
})();
