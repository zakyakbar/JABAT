/* ==========================================================================
 * core/payload.js — menyusun seluruh data untuk keempat halaman dashboard
 *
 * buildPayload(model, params) -> objek JSON yang dikirim ke browser.
 * params: { asOf, branch, cluster, city, kec }   (kosong = semua)
 *
 * Aturan filter:
 *   - KPI region (kartu IO/RE/PS) TIDAK terpengaruh filter territory.
 *   - Branch/cluster/city berlaku untuk semua tabel dan grafik.
 *   - Kecamatan berlaku untuk halaman Territory summary dan STO.
 * ========================================================================== */

function orderBy(list, order) {
  return list.slice().sort(function (a, b) {
    var ia = order.indexOf(a), ib = order.indexOf(b);
    if (ia < 0) ia = 999;
    if (ib < 0) ib = 999;
    return ia - ib || (a < b ? -1 : a > b ? 1 : 0);
  });
}

function uniq(list) {
  var seen = {};
  return list.filter(function (x) {
    if (seen[x]) return false;
    seen[x] = true;
    return true;
  });
}

function safeRatio(a, b) { return b > 0 ? a / b : null; }

function ratioCells(c) { return { reIo: safeRatio(c.RE.mtd, c.IO.mtd), psRe: safeRatio(c.PS.mtd, c.RE.mtd) }; }

function cmpMomDesc(a, b) {
  var an = a.mom === null, bn = b.mom === null;
  if (an !== bn) return an ? 1 : -1;
  return (b.mom || 0) - (a.mom || 0);
}

function buildPayload(model, p) {
  var cfg = DASH_CONFIG;
  var M = ['IO', 'RE', 'PS'];
  var REGION = cfg.REGION_NAME;
  var asOf = p.asOf || model.maxDay;
  var W = windowsFor(asOf);
  var WT = windowsFor(addDays(asOf, -cfg.LAG_DAYS.TERRITORY));
  var WS = windowsFor(addDays(asOf, -cfg.LAG_DAYS.STO));
  var f = { branch: str(p.branch), cluster: str(p.cluster), city: str(p.city), kec: kecKey(p.kec) };

  // Filter: branch/cluster/city selalu; kecamatan hanya bila useKec = true.
  function ok(o, useKec) {
    return (!f.branch || o.branch === f.branch) &&
           (!f.cluster || o.cluster === f.cluster) &&
           (!f.city || o.city === f.city) &&
           (!useKec || !f.kec || (o.kec || o.id) === f.kec);
  }

  var clusterList = orderBy(uniq(model.kecList.map(function (k) { return k.cluster; })), cfg.CLUSTER_ORDER);
  var branchList = orderBy(uniq(model.kecList.map(function (k) { return k.branch; })), cfg.BRANCH_ORDER);
  var clusterBranch = {};
  model.kecList.forEach(function (k) { if (!clusterBranch[k.cluster]) clusterBranch[k.cluster] = k.branch; });
  var scopeClusters = clusterList.filter(function (c) {
    return (!f.cluster || c === f.cluster) && (!f.branch || clusterBranch[c] === f.branch);
  });
  // Target hanya tersedia di level cluster; saat filter kota/kecamatan dipakai, TGT = null (—).
  function tgtScope(m, clusters) { return (f.city || f.kec) ? null : targetFor(m, clusters); }
  function childCities(c) {
    return uniq(model.kecList.filter(function (k) { return k.cluster === c && ok(k, false); })
      .map(function (k) { return k.city; })).sort();
  }

  // Data sheet ringkasan & detail kecamatan yang sudah difilter
  var SAll = model.sheets, S = {}, T = {}, TK = {};
  M.forEach(function (m) {
    S[m] = model.sheets[m].filter(function (r) { return ok(r, false); });
    T[m] = model.terr[m].filter(function (r) { return ok(r, false); });
    TK[m] = model.terr[m].filter(function (r) { return ok(r, true); });
  });

  // ---- KPI region (tanpa filter territory) ---------------------------------
  var kpi = {};
  M.forEach(function (m) {
    var a = accumulate(SAll[m], W, function () { return 'ALL'; }).ALL;
    kpi[m] = finishRow(a, W, targetFor(m, clusterList));
  });
  kpi.conv = {
    REIO: { cur: safeRatio(kpi.RE.mtd, kpi.IO.mtd), prev: safeRatio(kpi.RE.m1, kpi.IO.m1) },
    PSRE: { cur: safeRatio(kpi.PS.mtd, kpi.RE.mtd), prev: safeRatio(kpi.PS.m1, kpi.RE.m1) }
  };

  // ---- Tren harian: bulan ini vs bulan lalu --------------------------------
  var prevFullEnd = W.prevStart.slice(0, 8) + pad2(W.prevDays);
  function daily(records) {
    var cur = new Array(W.day).fill(0), prev = new Array(W.prevDays).fill(0);
    records.forEach(function (r) {
      var dn = +r.day.slice(8, 10);
      if (r.day >= W.monthStart && r.day <= W.asOf) cur[dn - 1] += r.value;
      if (r.day >= W.prevStart && r.day <= prevFullEnd) prev[dn - 1] += r.value;
    });
    return { cur: cur, prev: prev };
  }
  var trend = {};
  M.forEach(function (m) { trend[m] = daily(S[m]); });

  // ---- Growth MoM per branch & cluster; PS per channel & speed -------------
  function rowsFrom(acc, keys) {
    return keys.map(function (k) {
      var a = acc[k] || emptyAcc();
      return { name: k, mtd: a.mtd, m1: a.m1, mom: growth(a.mtd, a.m1) };
    });
  }
  var growthBranch = {}, growthCluster = {};
  M.forEach(function (m) {
    var bKeys = branchList.filter(function (b) { return !f.branch || b === f.branch; });
    growthBranch[m] = rowsFrom(accumulate(S[m], W, function (r) { return r.branch; }), bKeys).sort(cmpMomDesc);
    growthCluster[m] = rowsFrom(accumulate(S[m], W, function (r) { return r.cluster; }), scopeClusters).sort(cmpMomDesc);
  });
  var chAcc = accumulate(S.PS, W, function (r) { return r.channel; });
  var spAcc = accumulate(S.PS, W, function (r) { return String(r.speed); });
  var channelPS = rowsFrom(chAcc, Object.keys(chAcc)).sort(function (a, b) { return b.mtd - a.mtd; });
  var speedPS = rowsFrom(spAcc, Object.keys(spAcc)).map(function (r) {
    r.name = r.name + ' Mbps';
    return r;
  }).sort(function (a, b) { return b.mtd - a.mtd; });

  // ---- PS per channel per cluster & kabupaten (tabel) -----------------------
  var chanKeys = channelPS.map(function (r) { return r.name; });
  var chCl = accumulate(S.PS, W, function (r) { return r.cluster + '|' + r.channel; });
  var chCity = accumulate(S.PS, W, function (r) { return r.cluster + '|' + r.city + '|' + r.channel; });
  // Target PS per channel hanya tersedia per cluster (sama seperti target cluster).
  function chanTarget(c, ch) {
    if (f.city || f.kec) return null;
    var t = (cfg.TARGET_CHANNEL.PS[c] || {})[ch];
    return t === undefined ? null : t;
  }
  function sumChanTarget(clusters, ch) {
    var s = null;
    clusters.forEach(function (c) { var t = chanTarget(c, ch); if (t !== null) s = (s || 0) + t; });
    return s;
  }
  // prefix: "cluster|" atau "cluster|kabupaten|"; kunci akumulasi = prefix + channel.
  // tgtOf(ch) -> target bulan penuh channel itu (null bila tidak berlaku).
  function chanCells(acc, prefix, tgtOf) {
    var out = {};
    chanKeys.forEach(function (ch) {
      var raw = acc[prefix + ch];
      if (!raw) { out[ch] = null; return; }
      var a = finishRow(raw, W, tgtOf ? tgtOf(ch) : null);
      out[ch] = { m1: a.m1, mtd: a.mtd, mom: a.mom, tgt: a.tgt, tgtDay: a.tgtDay, ach: a.ach };
    });
    return out;
  }
  var chanRows = [];
  branchList.forEach(function (b) {
    scopeClusters.filter(function (c) { return clusterBranch[c] === b; }).forEach(function (c) {
      chanRows.push({
        name: c, branch: b, kind: 'row',
        cells: chanCells(chCl, c + '|', function (ch) { return chanTarget(c, ch); }),
        children: childCities(c).map(function (city) {
          return { name: city, kind: 'child', cells: chanCells(chCity, c + '|' + city + '|', null) };
        })
      });
    });
  });
  var chanTable = {
    channels: chanKeys, rows: chanRows,
    total: { name: REGION, kind: 'total', cells: chanCells(chAcc, '', function (ch) { return sumChanTarget(scopeClusters, ch); }) }
  };

  // ---- Tabel Rincian per Branch --------------------------------------------
  var AB = {}, AC = {}, ACC = {};
  M.forEach(function (m) {
    AB[m] = accumulate(S[m], W, function (r) { return r.branch; });
    AC[m] = accumulate(S[m], W, function (r) { return r.cluster; });
    ACC[m] = accumulate(S[m], W, function (r) { return r.cluster + '|' + r.city; });
  });

  function rowCells(fn) {
    var cells = {};
    M.forEach(function (m) { cells[m] = fn(m); });
    return cells;
  }

  var branchTable = {
    rows: branchList.filter(function (b) { return !f.branch || b === f.branch; }).map(function (b) {
      var cls = scopeClusters.filter(function (c) { return clusterBranch[c] === b; });
      return { name: b, kind: 'row', cells: rowCells(function (m) {
        var a = AB[m][b] || emptyAcc();
        return finishRow(a, W, tgtScope(m, cls));
      }), children: [] };
    }),
    total: { name: REGION, kind: 'total', cells: rowCells(function (m) {
      var all = sumAccs(M.length ? Object.keys(AB[m]).map(function (k) { return AB[m][k]; }) : []);
      return finishRow(all, W, tgtScope(m, scopeClusters));
    }) }
  };

  // Tabel per cluster (dengan kabupaten sebagai anak). withSub = tambah subtotal per branch.
  function clusterTable(withSub) {
    var rows = [];
    branchList.forEach(function (b) {
      var cls = scopeClusters.filter(function (c) { return clusterBranch[c] === b; });
      if (!cls.length) return;
      cls.forEach(function (c) {
        rows.push({
          name: c, branch: b, kind: 'row',
          cells: rowCells(function (m) { var a = AC[m][c] || emptyAcc(); return finishRow(a, W, tgtScope(m, [c]), a.mtd); }),
          children: childCities(c).map(function (city) {
            return { name: city, kind: 'child', cells: rowCells(function (m) {
              var a = ACC[m][c + '|' + city] || emptyAcc();
              return finishRow(a, W, null, a.mtd);
            }) };
          })
        });
      });
      if (withSub) {
        rows.push({ name: 'BRANCH ' + b, branch: '', kind: 'sub', children: [], cells: rowCells(function (m) {
          var a = sumAccs(cls.map(function (c) { return AC[m][c]; }));
          return finishRow(a, W, tgtScope(m, cls), a.mtd);
        }) });
      }
    });
    return {
      rows: rows,
      total: { name: REGION, kind: 'total', children: [], cells: rowCells(function (m) {
        var a = sumAccs(scopeClusters.map(function (c) { return AC[m][c]; }));
        return finishRow(a, W, tgtScope(m, scopeClusters), a.mtd);
      }) }
    };
  }

  // ---- Product -------------------------------------------------------------
  var productLabel = {};
  cfg.PRODUCT_GROUPS.forEach(function (g) { productLabel[g.key] = g.label; });
  var productRows = [];
  var PA = {};
  M.forEach(function (m) { PA[m] = accumulate(S[m], W, function (r) { return r.product; }); });
  // Produk di luar PRODUCT_GROUPS (mis. "Unmapped") tampil sebagai baris sendiri.
  var productKeys = cfg.PRODUCT_GROUPS.map(function (g) { return g.key; });
  var extraProducts = [];
  M.forEach(function (m) {
    Object.keys(PA[m]).forEach(function (k) {
      if (!productLabel[k] && extraProducts.indexOf(k) < 0) extraProducts.push(k);
    });
  });
  extraProducts.sort().forEach(function (k) { productLabel[k] = k; productKeys.push(k); });
  var productTotal = rowCells(function (m) {
    return finishRow(sumAccs(Object.keys(PA[m]).map(function (k) { return PA[m][k]; })), W, tgtScope(m, scopeClusters));
  });
  productKeys.forEach(function (k) {
    var cells = rowCells(function (m) {
      var a = PA[m][k];
      return a ? finishRow(a, W, null, productTotal[m].mtd) : null;
    });
    var any = M.some(function (m) { return cells[m]; });
    if (!any) return;
    productRows.push({ key: k, label: productLabel[k], cells: cells });
  });

  // ---- Territory -----------------------------------------------------------
  var accK = {};
  M.forEach(function (m) { accK[m] = accumulate(T[m], WT, function (r) { return r.kec; }); });
  function kecVals(m, id) {
    var a = accK[m][id] || emptyAcc();
    return { m1: a.m1, mtd: a.mtd, d: a.d, d1: a.d1, d7: a.d7, mom: growth(a.mtd, a.m1),
             isNew: a.m1 === 0 && a.mtd > 0, nodata: a.m1 === 0 && a.mtd === 0 };
  }

  var mapKecs = model.kecList.filter(function (k) { return ok(k, false); });
  var mapClusters = scopeClusters.map(function (c) {
    var kecs = mapKecs.filter(function (k) { return k.cluster === c; });
    var total = {};
    M.forEach(function (m) {
      var s = { m1: 0, mtd: 0, d: 0 };
      kecs.forEach(function (k) { var v = kecVals(m, k.id); s.m1 += v.m1; s.mtd += v.mtd; s.d += v.d; });
      total[m] = { mtd: s.mtd, m1: s.m1, d: s.d, mom: growth(s.mtd, s.m1) };
    });
    return {
      cluster: c, branch: clusterBranch[c], total: total,
      kecs: kecs.map(function (k) {
        return { id: k.id, name: k.name, city: k.city, cluster: k.cluster, branch: k.branch,
                 IO: kecVals('IO', k.id), RE: kecVals('RE', k.id), PS: kecVals('PS', k.id) };
      })
    };
  });

  // Matrix kecamatan: x = RE MTD, y = growth RE MoM (hanya kecamatan dengan M-1 > 0)
  var matrixPts = mapKecs.reduce(function (out, k) {
    var v = kecVals('RE', k.id);
    if (v.m1 > 0) out.push({ id: k.id, name: k.name, city: k.city, cluster: k.cluster, branch: k.branch, x: v.mtd, y: v.mom });
    return out;
  }, []);
  var matrixNew = mapKecs.filter(function (k) { return kecVals('RE', k.id).isNew; }).length;
  var medianX = median(matrixPts.map(function (p) { return p.x; }));
  // [REVISI-NANTI] Batas kuadran matriks. Aturan ini mencocokkan template (39/47/38/32):
  // kecil = RE MTD < median; tumbuh = growth >= 0. Akan diubah sesuai revisi tampilan.
  var quadrant = {
    kecilTumbuh: matrixPts.filter(function (p) { return p.x < medianX && p.y >= 0; }).length,
    besarTumbuh: matrixPts.filter(function (p) { return p.x >= medianX && p.y >= 0; }).length,
    kecilTurun:  matrixPts.filter(function (p) { return p.x < medianX && p.y < 0; }).length,
    besarTurun:  matrixPts.filter(function (p) { return p.x >= medianX && p.y < 0; }).length
  };

  // Territory Summary: agregasi per (cluster, city) dengan hitungan kecamatan
  function emptyAgg() {
    return { nKec: 0, M: { IO: emptyAggM(), RE: emptyAggM(), PS: emptyAggM() } };
  }
  function emptyAggM() {
    return { m1: 0, mtd: 0, d: 0, d1: 0, d7: 0, plusMom: 0, minusMom: 0, zeroMom: 0,
             plusWow: 0, minusWow: 0, plusDod: 0, minusDod: 0, trx1: 0 };
  }
  function addKec(agg, id) {
    agg.nKec++;
    M.forEach(function (m) {
      var a = accK[m][id] || emptyAcc(), c = classifyKec(a), t = agg.M[m];
      t.m1 += a.m1; t.mtd += a.mtd; t.d += a.d; t.d1 += a.d1; t.d7 += a.d7;
      if (c.mom === '+') t.plusMom++; else if (c.mom === '-') t.minusMom++; else t.zeroMom++;
      if (c.wow === '+') t.plusWow++; else t.minusWow++;
      if (c.dod === '+') t.plusDod++; else t.minusDod++;
      if (c.trx1) t.trx1++;
    });
  }
  function addAgg(a, b) {
    a.nKec += b.nKec;
    M.forEach(function (m) {
      Object.keys(a.M[m]).forEach(function (k) { a.M[m][k] += b.M[m][k]; });
    });
    return a;
  }
  function finishAgg(name, extra, agg) {
    var out = { name: name, nKec: agg.nKec };
    Object.keys(extra || {}).forEach(function (k) { out[k] = extra[k]; });
    out.M = {};
    M.forEach(function (m) {
      var t = agg.M[m], n = agg.nKec;
      out.M[m] = {
        m1: t.m1, mtd: t.mtd, d7: t.d7, d1: t.d1, d: t.d,
        mom: growth(t.mtd, t.m1), wow: growth(t.d, t.d7), dod: growth(t.d, t.d1),
        plusMom: t.plusMom, minusMom: t.minusMom, zeroMom: t.zeroMom,
        pctPlusMom: n ? t.plusMom / n : null,
        plusWow: t.plusWow, minusWow: t.minusWow, zeroWow: 0,
        pctPlusWow: n ? t.plusWow / n : null,
        plusDod: t.plusDod, minusDod: t.minusDod, zeroDod: 0,
        pctPlusDod: n ? t.plusDod / n : null,
        trx1: t.trx1, pctTrx1: n ? t.trx1 / n : null
      };
    });
    return out;
  }

  var kecsScope = model.kecList.filter(function (k) { return ok(k, true); });
  var territorySummary = {};
  M.forEach(function (m) {
    var rows = [], branchAgg = {}, total = emptyAgg();
    scopeClusters.forEach(function (c) {
      var cities = childCities(c).filter(function (city) {
        return kecsScope.some(function (k) { return k.cluster === c && k.city === city; });
      });
      cities.forEach(function (city) {
        var agg = emptyAgg();
        kecsScope.forEach(function (k) { if (k.cluster === c && k.city === city) addKec(agg, k.id); });
        var b = clusterBranch[c];
        rows.push(finishAgg(city, { cluster: c, branch: b }, agg));
        branchAgg[b] = addAgg(branchAgg[b] || emptyAgg(), agg);
        addAgg(total, agg);
      });
    });
    territorySummary[m] = {
      rows: rows,
      branches: branchList.filter(function (b) { return branchAgg[b]; }).map(function (b) {
        return finishAgg('BRANCH ' + b, { branch: '', cluster: '' }, branchAgg[b]);
      }),
      total: finishAgg(REGION, { branch: '', cluster: '' }, total)
    };
  });

  // ---- STO -----------------------------------------------------------------
  // Termasuk baris kecamatan yang tidak ada di referensi (agar total = total raw).
  var stoRecs = {};
  M.forEach(function (m) {
    stoRecs[m] = TK[m].concat((f.kec || f.city) ? [] : model.terrUnmapped[m]);
  });
  var accSTO = {};
  M.forEach(function (m) { accSTO[m] = accumulate(stoRecs[m], WS, function (r) { return r.sto || null; }); });
  var stoBranchCfg = {};
  Object.keys(cfg.STO_BRANCH).forEach(function (b) {
    cfg.STO_BRANCH[b].forEach(function (code) { stoBranchCfg[code] = b; });
  });
  var stoCodes = uniq(Object.keys(model.stoMeta)
    .concat(Object.keys(accSTO.IO), Object.keys(accSTO.RE), Object.keys(accSTO.PS)));
  var stoInfo = {};
  stoCodes.forEach(function (code) {
    var meta = model.stoMeta[code] || {};
    stoInfo[code] = { name: meta.name || code, cluster: meta.cluster || '-',
                      branch: stoBranchCfg[code] || meta.branch || 'LAINNYA' };
  });
  var stoGroups = cfg.BRANCH_ORDER.concat(['LAINNYA'])
    .filter(function (b) { return !f.branch || b === f.branch; })
    .map(function (b) {
      var codes = stoCodes.filter(function (c) {
        return stoInfo[c].branch === b && (!f.cluster || stoInfo[c].cluster === f.cluster);
      });
      if (!codes.length) return null;
      var acc = {};
      M.forEach(function (m) { acc[m] = codes.map(function (c) { return accSTO[m][c]; }); });
      var rows = codes.map(function (code) {
        var cells = rowCells(function (m) { return finishRow(accSTO[m][code], WS, null); });
        return { code: code, name: stoInfo[code].name, cluster: stoInfo[code].cluster, branch: b,
                 cells: cells, rasio: ratioCells(cells), _psMtd: cells.PS.mtd };
      }).sort(function (x, y) { return y._psMtd - x._psMtd; });
      rows.forEach(function (r) { delete r._psMtd; });
      var subCells = rowCells(function (m) { return finishRow(sumAccs(acc[m]), WS, null); });
      return { name: b, rows: rows, _acc: acc,
               total: { name: 'BRANCH ' + b, cells: subCells, rasio: ratioCells(subCells) } };
    }).filter(function (g) { return g; });

  var grandAcc = {};
  M.forEach(function (m) {
    grandAcc[m] = sumAccs(stoGroups.reduce(function (list, g) { return list.concat(g._acc[m]); }, []));
  });
  var stoTotalCells = rowCells(function (m) { return finishRow(grandAcc[m], WS, null); });
  stoGroups.forEach(function (g) { delete g._acc; });

  // ---- Opsi filter (tidak ikut terfilter) ----------------------------------
  var cityPairs = uniq(model.kecList.map(function (k) { return k.cluster + '|' + k.city; })).map(function (s) {
    var parts = s.split('|');
    return { name: parts[1], cluster: parts[0] };
  });

  return {
    meta: {
      asOf: asOf, minDay: model.minDay, maxDay: model.maxDay,
      days: W.day, prevDays: W.prevDays,
      monthLabel: W.monthLabel, prevLabel: W.prevLabel,
      territoryDate: WT.asOf, stoDate: WS.asOf,
      filters: f, unmapped: model.unmapped
    },
    options: {
      branches: branchList,
      clusters: clusterList.map(function (c) { return { name: c, branch: clusterBranch[c] }; }),
      cities: cityPairs,
      kecs: model.kecList.map(function (k) { return { id: k.id, name: k.name, city: k.city, cluster: k.cluster, branch: k.branch }; })
    },
    kpi: kpi,
    trend: trend,
    growth: { branch: growthBranch, cluster: growthCluster },
    ps: { channel: channelPS, speed: speedPS, byChannel: chanTable },
    tables: { branch: branchTable, cluster: clusterTable(false) },
    product: { rows: productRows, total: productTotal, byCluster: clusterTable(true) },
    territory: {
      map: { metrics: M, clusters: mapClusters },
      matrix: { points: matrixPts, medianX: medianX, quadrant: quadrant, newCount: matrixNew },
      summary: territorySummary
    },
    sto: { groups: stoGroups, total: { name: REGION, cells: stoTotalCells, rasio: ratioCells(stoTotalCells) } }
  };
}
