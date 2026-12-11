/* ==========================================================================
 * api.js — satu pintu pengambilan data.
 *   - Di Google Apps Script : google.script.run
 *   - Di hosting sendiri    : fetch ke DASH_CONFIG.API_URL
 * Halaman tidak perlu tahu sumbernya.
 * ========================================================================== */
var Api = (function () {
  var isGas = typeof google !== 'undefined' && !!(google.script && google.script.run);

  function gasCall(fn, args) {
    return new Promise(function (resolve, reject) {
      var runner = google.script.run
        .withSuccessHandler(resolve)
        .withFailureHandler(function (err) { reject(new Error(err && err.message ? err.message : String(err))); });
      runner[fn].apply(runner, args || []);
    });
  }

  function getPayload(params) {
    if (isGas) return gasCall('getDashboardPayload', [params]);
    var qs = Object.keys(params).filter(function (k) { return params[k]; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    return fetch(DASH_CONFIG.API_URL + (qs ? '?' + qs : ''))
      .then(function (r) {
        if (!r.ok) throw new Error('Server merespons ' + r.status);
        return r.json();
      });
  }

  /** Batas kecamatan (GeoJSON). Null jika belum tersedia — peta lalu memakai kotak. */
  function getGeoJson() {
    if (isGas) {
      return gasCall('getGeoJson').then(function (txt) { return txt ? JSON.parse(txt) : null; })
        .catch(function () { return null; });
    }
    return fetch(DASH_CONFIG.GEO.WEB_FILE)
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  return { isGas: isGas, getPayload: getPayload, getGeoJson: getGeoJson };
})();
