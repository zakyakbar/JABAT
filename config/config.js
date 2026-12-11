/* ==========================================================================
 * KONFIGURASI DASHBOARD PENJUALAN
 * --------------------------------------------------------------------------
 * Ini satu-satunya file yang perlu Anda ubah untuk:
 *   - mengganti nama sheet / nama kolom (jika struktur Spreadsheet berubah)
 *   - mengubah target, pengelompokan produk, urutan branch/cluster
 *   - mengatur lag data (H-1) dan fitur yang ditampilkan
 *
 * File ini dibaca oleh browser (web/) dan server (Apps Script / Vercel).
 * Jangan taruh rahasia (API key, password) di sini.
 * ========================================================================== */
var DASH_CONFIG = {

  // ---- Tampilan umum -------------------------------------------------------
  TITLE: 'Daily Sales & Fulfillment Performance',
  REGION_LABEL: 'Telkomsel · Household Region Jakarta Banten',
  REGION_NAME: 'JAKARTA BANTEN',   // label baris total
  TIMEZONE: 'Asia/Jakarta',
  MONTHS_ID: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
              'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],

  // ---- Spreadsheet ---------------------------------------------------------
  // Kosongkan ('') untuk memakai spreadsheet yang terikat dengan script.
  SPREADSHEET_ID: '1orZSWnFIdvSFxLm26bIQvlkz3Yt5dkcbP4qSLhAtMIM',

  // Nama header dibaca dari baris pertama, jadi urutan kolom bebas.
  // Kunci (IO/RE/PS) = nama sheet ringkasan harian.
  SHEETS: {
    IO: { name: 'IO', date: 'tgl_io', value: 'jml_io', branch: 'branch',
          cluster: 'wok', city: 'kabupaten', channel: 'channel',
          speed: 'speed_new', product: 'product' },
    RE: { name: 'RE', date: 'tgl_re', value: 'jml_re', branch: 'branch',
          cluster: 'wok', city: 'kabupaten', channel: 'channel',
          speed: 'speed_new', product: 'product' },
    PS: { name: 'PS', date: 'tgl_ps', value: 'jml_ps', branch: 'branch',
          cluster: 'wok', city: 'kabupaten', channel: 'channel',
          speed: 'speed_new', product: 'product' }
  },

  // Sheet detail per kecamatan (dipakai Territory dan STO).
  TERR_SHEETS: {
    IO: { name: 'raw_io_terr', date: 'tgl_io', value: 'total_order', kec: 'KEC_ID', sto: 'sto', product: 'product' },
    RE: { name: 'raw_re_terr', date: 'tgl_re', value: 'total_order', kec: 'KEC_ID', sto: 'sto', product: 'product' },
    PS: { name: 'raw_ps_terr', date: 'tgl_ps', value: 'total_order', kec: 'KEC_ID', sto: 'sto', product: 'product' }
  },

  // Referensi wilayah (kode kecamatan -> nama, kabupaten, cluster, branch).
  REF_SHEET: {
    name: 'reff adm', kec: 'id_kec', kecName: 'kecamatan', city: 'kabupaten',
    cluster: 'cluster', branch: 'branch'
  },

  // Tanggal di luar rentang ini dianggap salah ketik (mis. tahun 2079) dan diabaikan.
  DATE_RANGE: { min: '2024-01-01', max: '2030-12-31' },

  // Produk yang dibuang dari semua perhitungan ("Tanpa produk HWA").
  EXCLUDE_PRODUCTS: ['HWA'],

  // Pengelompokan produk untuk halaman Product. Produk yang tidak cocok
  // masuk ke "Lainnya" (tetap dihitung di total).
  PRODUCT_GROUPS: [
    { key: 'REG', label: 'Reguler',        match: ['IH Regular'] },
    { key: 'EZN', label: 'EzNet',          match: ['IH Lite/EZnet', 'EZnet RTRW'] },
    { key: 'TSO', label: 'Telkomsel One',  match: ['Telkomsel One Dynamic'] },
    { key: 'DRG', label: 'Dragon',         match: ['Dragon'] }
  ],

  // ---- Lag data (hari) -----------------------------------------------------
  // Tanggal yang dipilih di filter = SUMMARY. Territory memakai H-1 (sesuai template).
  LAG_DAYS: { SUMMARY: 0, TERRITORY: 1, STO: 0 },

  // ---- Target bulan penuh (dari file Target) --------------------------------
  // Target harian dihitung di aplikasi: target bulan penuh ÷ jumlah hari di bulan berjalan.
  TARGET: {
    IO: { 'KAB TANGERANG': 2257.961797,
          'LEBAK PANDEGLANG': 1076.239368,
          'SERANG CILEGON': 1446.135515,
          'KOTA TANGERANG': 2066.257865,
          'TANGSEL': 2203.1334,
          'JAKBAR': 2189.086958,
          'JAKUT': 2108.271843,
          'JAKPUSEL': 3422.214704,
          'JAKTIM': 1836.558658 },
    RE: { 'KAB TANGERANG': 2087.22053,
          'LEBAK PANDEGLANG': 995.310769,
          'SERANG CILEGON': 1337.106211,
          'KOTA TANGERANG': 1909.81917,
          'TANGSEL': 2036.052959,
          'JAKBAR': 2023.098452,
          'JAKUT': 1948.806474,
          'JAKPUSEL': 3162.75215,
          'JAKTIM': 1697.120977 },
    PS: { 'KAB TANGERANG': 1759.490259,
          'LEBAK PANDEGLANG': 833.969927,
          'SERANG CILEGON': 1123.547935,
          'KOTA TANGERANG': 1612.102131,
          'TANGSEL': 1721.765404,
          'JAKBAR': 1710.513009,
          'JAKUT': 1643.292027,
          'JAKPUSEL': 2673.7639,
          'JAKTIM': 1436.906528 }
  },

  // Target bulan penuh per channel dan cluster (dari file Target).
  // Kolom 'B2BB&Others' belum dipetakan ke channel 'SBP/Outlet' di data — konfirmasi.
  TARGET_CHANNEL: {
    IO: {
    'KAB TANGERANG': { 'Agency': 1651.256091, 'GraPARI': 129.623899, 'B2BB&Others': 36.209905, 'Web & Apps': 409.03317, 'Sobi Affiliate': 31.838733 },
    'LEBAK PANDEGLANG': { 'Agency': 1012.163979, 'GraPARI': 23.110575, 'B2BB&Others': 3.762754, 'Web & Apps': 29.923309, 'Sobi Affiliate': 7.278751 },
    'SERANG CILEGON': { 'Agency': 1221.140241, 'GraPARI': 91.744085, 'B2BB&Others': 23.899737, 'Web & Apps': 93.459146, 'Sobi Affiliate': 15.892305 },
    'KOTA TANGERANG': { 'Agency': 1407.550415, 'GraPARI': 99.956998, 'B2BB&Others': 60.541226, 'Web & Apps': 456.280154, 'Sobi Affiliate': 41.929072 },
    'TANGSEL': { 'Agency': 1371.339578, 'GraPARI': 183.712112, 'B2BB&Others': 48.802374, 'Web & Apps': 558.370783, 'Sobi Affiliate': 40.908552 },
    'JAKBAR': { 'Agency': 1362.255762, 'GraPARI': 199.156588, 'B2BB&Others': 55.5401, 'Web & Apps': 499.500399, 'Sobi Affiliate': 72.634109 },
    'JAKUT': { 'Agency': 1524.50829, 'GraPARI': 136.241349, 'B2BB&Others': 42.977952, 'Web & Apps': 380.358807, 'Sobi Affiliate': 24.185444 },
    'JAKPUSEL': { 'Agency': 2154.638668, 'GraPARI': 240.221514, 'B2BB&Others': 61.211748, 'Web & Apps': 890.239371, 'Sobi Affiliate': 75.903403 },
    'JAKTIM': { 'Agency': 1066.122506, 'GraPARI': 160.226862, 'B2BB&Others': 56.292465, 'Web & Apps': 520.175226, 'Sobi Affiliate': 33.741599 }
    },
    RE: {
    'KAB TANGERANG': { 'Agency': 1565.489671, 'GraPARI': 122.428613, 'B2BB&Others': 31.685019, 'Web & Apps': 353.214714, 'Sobi Affiliate': 14.402514 },
    'LEBAK PANDEGLANG': { 'Agency': 941.058041, 'GraPARI': 21.827731, 'B2BB&Others': 3.29255, 'Web & Apps': 25.839843, 'Sobi Affiliate': 3.292603 },
    'SERANG CILEGON': { 'Agency': 1141.647263, 'GraPARI': 86.651467, 'B2BB&Others': 20.913162, 'Web & Apps': 80.705302, 'Sobi Affiliate': 7.189016 },
    'KOTA TANGERANG': { 'Agency': 1349.453716, 'GraPARI': 94.40849, 'B2BB&Others': 52.975833, 'Web & Apps': 394.014168, 'Sobi Affiliate': 18.966963 },
    'TANGSEL': { 'Agency': 1319.156229, 'GraPARI': 173.514446, 'B2BB&Others': 42.703899, 'Web & Apps': 482.173063, 'Sobi Affiliate': 18.505322 },
    'JAKBAR': { 'Agency': 1322.204146, 'GraPARI': 188.101616, 'B2BB&Others': 48.599661, 'Web & Apps': 431.336389, 'Sobi Affiliate': 32.85664 },
    'JAKUT': { 'Agency': 1443.12656, 'GraPARI': 128.678736, 'B2BB&Others': 37.607313, 'Web & Apps': 328.45338, 'Sobi Affiliate': 10.940486 },
    'JAKPUSEL': { 'Agency': 2079.21357, 'GraPARI': 226.887071, 'B2BB&Others': 53.562565, 'Web & Apps': 768.753412, 'Sobi Affiliate': 34.335532 },
    'JAKTIM': { 'Agency': 1032.077, 'GraPARI': 151.332838, 'B2BB&Others': 49.258009, 'Web & Apps': 449.189839, 'Sobi Affiliate': 15.263291 }
    },
    PS: {
    'KAB TANGERANG': { 'Agency': 1354.873346, 'GraPARI': 98.751173, 'B2BB&Others': 27.327991, 'Web & Apps': 266.115735, 'Sobi Affiliate': 12.422015 },
    'LEBAK PANDEGLANG': { 'Agency': 791.215996, 'GraPARI': 17.606293, 'B2BB&Others': 2.839789, 'Web & Apps': 19.468014, 'Sobi Affiliate': 2.839835 },
    'SERANG CILEGON': { 'Agency': 968.612616, 'GraPARI': 69.893254, 'B2BB&Others': 18.037379, 'Web & Apps': 60.804236, 'Sobi Affiliate': 6.200449 },
    'KOTA TANGERANG': { 'Agency': 1177.047674, 'GraPARI': 76.150084, 'B2BB&Others': 45.691091, 'Web & Apps': 296.854479, 'Sobi Affiliate': 16.358803 },
    'TANGSEL': { 'Agency': 1165.741659, 'GraPARI': 139.957112, 'B2BB&Others': 36.831658, 'Web & Apps': 363.274332, 'Sobi Affiliate': 15.960643 },
    'JAKBAR': { 'Agency': 1163.561226, 'GraPARI': 151.723154, 'B2BB&Others': 41.91669, 'Web & Apps': 324.973439, 'Sobi Affiliate': 28.338501 },
    'JAKUT': { 'Agency': 1250.167251, 'GraPARI': 103.792535, 'B2BB&Others': 32.435906, 'Web & Apps': 247.460282, 'Sobi Affiliate': 9.436052 },
    'JAKPUSEL': { 'Agency': 1835.758122, 'GraPARI': 183.007583, 'B2BB&Others': 46.197141, 'Web & Apps': 579.187025, 'Sobi Affiliate': 29.61403 },
    'JAKTIM': { 'Agency': 920.767795, 'GraPARI': 122.065381, 'B2BB&Others': 42.484507, 'Web & Apps': 338.424419, 'Sobi Affiliate': 13.164426 }
    }
  },


  // ---- Pengelompokan STO per branch --------------------------------------
  // Daftar STO per branch sesuai template (sudah dicocokkan dengan total per branch).
  // Kode STO yang belum ada di daftar ini dikelompokkan dari data kecamatan.
  // Tambahkan STO baru di sini bila ada, agar tidak masuk "LAINNYA".
  STO_BRANCH: {
    'SERANG': ['SEG','CKA','RKS','CRS','PDG','CLG','TGR','BLJ','LBU','MLP','CWN','CKD','BJO','BRS','BAY','PSU','SAM','KMT','MEN','SAG','SKE','CSK','MER','BJT','GRL','LWD','PBN','KRS','TJO'],
    'TANGERANG': ['CPA','TAN','CLD','LGK','LKG','CPD','SRP','PDR','PSK','CUG','PKU','SPT','GDS','CKL','RJG','PPG','MUK','SRH','KJO','RMP'],
    'NORTHERN JAKARTA': ['CKG','TPR','MRY','MKR','KDY','CIL','SLP','PLM','TGA','KLG','STR','PDM','SMI','MRD','KSB','KTZ','KTX','KPK','JIA','DTG','KTT','PRM','TAR'],
    'SOUTHERN JAKARTA': ['BIN','KBY','CPP','CID','TBE','CPE','JTN','KAL','PGG','CWA','JAG','GBC','PSM','GAN','KLD','PGB','PSR','RMG','KRG','GBI','KMG','PDE','KMY','PDK','UNT']
  },

  // ---- Urutan tampilan -----------------------------------------------------
  BRANCH_ORDER: ['SERANG', 'TANGERANG', 'NORTHERN JAKARTA', 'SOUTHERN JAKARTA'],
  CLUSTER_ORDER: ['KAB TANGERANG', 'SERANG CILEGON', 'LEBAK PANDEGLANG', 'TANGSEL',
                  'KOTA TANGERANG', 'JAKBAR', 'JAKUT', 'JAKPUSEL', 'JAKTIM'],

  // ---- Fitur tampilan ------------------------------------------------------
  FEATURES: {
    // Klik cluster untuk membuka kabupaten/kota. Dimatikan sesuai permintaan.
    SHOW_CITY_DRILLDOWN: false,
    // Tombol unduh PNG pada setiap grafik, peta, dan tabel.
    SHOW_PNG_BUTTONS: true
  },

  // ---- Peta kecamatan ------------------------------------------------------
  // Tanpa file GeoJSON, peta otomatis memakai tampilan kotak (tile map).
  // Isi salah satu: WEB_FILE (untuk hosting web) atau DRIVE_FILE_ID (untuk Apps Script).
  GEO: {
    WEB_FILE: 'data/kecamatan.geojson',
    DRIVE_FILE_ID: '',
    KEC_PROPERTY: 'KEC_ID',       // properti di GeoJSON yang berisi kode kecamatan
    // Kabupaten/kota kepulauan yang letaknya jauh dari daratan. Digambar di peta
    // inset kecil terpisah supaya tidak memperkecil peta daratan.
    INSET_CITIES: ['ADMINISTRASI KEPULAUAN SERIBU']
  },

  // ---- Alamat API untuk hosting sendiri (Vercel). Tidak dipakai di Apps Script.
  API_URL: '/api/dashboard'
};
