/* ==========================================================================
 * png.js — unduh elemen (kartu grafik / peta / tabel) sebagai PNG
 * Elemen yang bisa diunduh diberi class "exportable"; tombol PNG memakai
 * atribut data-png. Tombol itu sendiri diabaikan saat gambar dibuat.
 * ========================================================================== */
var Png = (function () {
  var ICON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M3 13h10"/></svg>';

  function button(name) {
    return '<button class="btn-png no-png" data-png="' + U.esc(name) + '" title="Unduh sebagai PNG">' + ICON + 'PNG</button>';
  }

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function download(el, name) {
    if (!el) return;
    if (typeof html2canvas === 'undefined') {
      App.toast('Modul PNG belum termuat. Cek koneksi internet.');
      return;
    }
    el.classList.add('exporting');
    var safe = String(name || 'dashboard').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_');
    return html2canvas(el, {
      backgroundColor: '#ffffff',
      scale: 2,
      useCORS: true,
      ignoreElements: function (n) { return n.classList && n.classList.contains('no-png'); }
    }).then(function (canvas) {
      canvas.toBlob(function (blob) {
        if (blob) saveBlob(blob, safe + '.png');
        else App.toast('Gagal membuat PNG.');
      }, 'image/png');
    }).catch(function () {
      App.toast('Gagal membuat PNG.');
    }).finally(function () {
      el.classList.remove('exporting');
    });
  }

  return { button: button, download: download };
})();
