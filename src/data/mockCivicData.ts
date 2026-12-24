import { CivicReport, Coordinates, DisasterZone } from '../types/civic';

/** Default fallback region centered in Yogyakarta (Area Ringroad Barat / Kasihan). */
export const DEFAULT_MAP_CENTER: Coordinates = {
  latitude: -7.8104,
  longitude: 110.3219,
};

export const INITIAL_CIVIC_REPORTS: CivicReport[] = [
  {
    id: 'rep-001',
    title: 'Jalan Berlubang Jalur Utama',
    description:
      'Lubang berdiameter ±80 cm dan dalam ±15 cm di lajur kiri, membahayakan pengendara motor saat hujan.',
    category: 'road_damage',
    severity: 'high',
    status: 'verified',
    coordinate: { latitude: -7.8089, longitude: 110.3236 },
    address: 'Jl. Brawijaya (Ringroad Barat), Tamantirto',
    reportedAt: '2026-12-07T08:15:00+07:00',
    reporterName: 'Warga RT 04',
    upvotes: 18,
  },
  {
    id: 'rep-002',
    title: 'Genangan Banjir Setinggi 35 cm',
    description:
      'Luapan air menutupi badan jalan akibat debit sungai meningkat dan gorong-gorong tersendat.',
    category: 'flooding',
    severity: 'critical',
    status: 'in_progress',
    coordinate: { latitude: -7.8126, longitude: 110.3264 },
    address: 'Simpang Tiga Kali Winongo, Kasihan',
    reportedAt: '2026-12-07T09:05:00+07:00',
    reporterName: 'Relawan Siaga',
    upvotes: 31,
  },
  {
    id: 'rep-003',
    title: 'Retakan Abutmen Jembatan Penghubung',
    description:
      'Ditemukan retakan struktural pada bahu jembatan sisi utara pasca hujan deras semalam.',
    category: 'broken_bridge',
    severity: 'high',
    status: 'verified',
    coordinate: { latitude: -7.8152, longitude: 110.3198 },
    address: 'Jembatan Sungai Bedog, Bantul',
    reportedAt: '2026-12-07T07:40:00+07:00',
    reporterName: 'Tim KSB Desa',
    upvotes: 24,
  },
  {
    id: 'rep-004',
    title: 'Pohon Tumbang Menutup Bahu Jalan',
    description:
      'Dahan besar patah akibat angin kencang dan menutup sebagian akses jalur evakuasi warga.',
    category: 'fallen_tree',
    severity: 'medium',
    status: 'pending',
    coordinate: { latitude: -7.8065, longitude: 110.3179 },
    address: 'Jl. Sunan Kudus, Rukeman',
    reportedAt: '2026-12-07T09:30:00+07:00',
    reporterName: 'Karang Taruna',
    upvotes: 9,
  },
  {
    id: 'rep-005',
    title: 'Lampu PJU Padam Total',
    description:
      'Empat titik lampu penerangan jalan umum mati sepanjang 200 meter sehingga rawan kecelakaan malam.',
    category: 'streetlight_out',
    severity: 'low',
    status: 'pending',
    coordinate: { latitude: -7.8138, longitude: 110.3292 },
    address: 'Jl. Madukismo Km 2, Tirtonirmolo',
    reportedAt: '2026-12-06T20:10:00+07:00',
    reporterName: 'Poskamling 02',
    upvotes: 6,
  },
  {
    id: 'rep-006',
    title: 'Drainase Tersumbat Sampah & Sedimen',
    description:
      'Saluran air tertutup tumpukan lumpur dan plastik; berisiko meluap bila curah hujan tinggi.',
    category: 'drainage_clog',
    severity: 'medium',
    status: 'verified',
    coordinate: { latitude: -7.8097, longitude: 110.3145 },
    address: 'Jl. Wates Km 5, Ambarketawang',
    reportedAt: '2026-12-07T06:50:00+07:00',
    reporterName: 'Komunitas Peduli Sungai',
    upvotes: 14,
  },
  // [DATA CONTOH / MOCK - KOTA MALANG] Tambahan laporan contoh sekitar Kota Malang
  {
    id: 'mlg-rep-001',
    title: '[Mock Malang] Genangan Jl. Soekarno-Hatta',
    description:
      'Data contoh: genangan air ±25 cm di jalur lambat setelah hujan deras di kawasan Lowokwaru.',
    category: 'flooding',
    severity: 'high',
    status: 'verified',
    coordinate: { latitude: -7.9467, longitude: 112.6157 },
    address: 'Jl. Soekarno-Hatta, Lowokwaru, Kota Malang (Data Contoh)',
    reportedAt: '2026-12-23T08:10:00+07:00',
    reporterName: 'Relawan Mock Malang',
    upvotes: 19,
  },
  {
    id: 'mlg-rep-002',
    title: '[Mock Malang] Jalan Berlubang Jl. Bandung',
    description:
      'Data contoh: kerusakan permukaan aspal di sekitar perempatan menuju pusat Kota Malang.',
    category: 'road_damage',
    severity: 'medium',
    status: 'pending',
    coordinate: { latitude: -7.9625, longitude: 112.6251 },
    address: 'Jl. Bandung, Klojen, Kota Malang (Data Contoh)',
    reportedAt: '2026-12-23T09:20:00+07:00',
    reporterName: 'Warga Mock Klojen',
    upvotes: 11,
  },
  {
    id: 'mlg-rep-003',
    title: '[Mock Malang] Pohon Tumbang Alun-Alun Tugu',
    description:
      'Data contoh: dahan pohon peneduh menutup sebagian trotoar dan lajur kiri jalan.',
    category: 'fallen_tree',
    severity: 'high',
    status: 'in_progress',
    coordinate: { latitude: -7.9772, longitude: 112.6341 },
    address: 'Jl. Tugu, Kiduldalem, Kota Malang (Data Contoh)',
    reportedAt: '2026-12-23T10:05:00+07:00',
    reporterName: 'Tim Siaga Mock Malang',
    upvotes: 22,
  },
];

export const INITIAL_DISASTER_ZONES: DisasterZone[] = [
  {
    id: 'zone-flood-01',
    name: 'Zona Rawan Banjir Bantaran Winongo',
    hazardType: 'flood',
    riskLevel: 'warning',
    center: { latitude: -7.8124, longitude: 110.326 },
    radiusMeters: 450,
    updatedAt: '2026-12-07T09:15:00+07:00',
    advisoryMessage:
      'Tinggi muka air meningkat. Hindari melintas di ruas rendah dan pantau arus sungai.',
  },
  {
    id: 'zone-landslide-02',
    name: 'Zona Rawan Longsor Tebing Kasihan',
    hazardType: 'landslide',
    riskLevel: 'advisory',
    center: { latitude: -7.8172, longitude: 110.317 },
    radiusMeters: 550,
    updatedAt: '2026-12-07T08:00:00+07:00',
    advisoryMessage:
      'Tanah jenuh air akibat hujan intensitas sedang-tinggi. Waspadai pergerakan lereng.',
  },
  {
    id: 'zone-seismic-03',
    name: 'Zona Siaga Jalur Evakuasi Selatan',
    hazardType: 'seismic',
    riskLevel: 'watch',
    center: { latitude: -7.8075, longitude: 110.3225 },
    radiusMeters: 650,
    updatedAt: '2026-12-07T07:00:00+07:00',
    advisoryMessage:
      'Titik kumpul darurat tersedia di lapangan terbuka. Pastikan jalur bebas hambatan.',
  },
  // [DATA CONTOH / MOCK - KOTA MALANG] Tambahan zona rawan contoh sekitar Kota Malang
  {
    id: 'mlg-zone-flood-01',
    name: '[Mock Malang] Zona Rawan Banjir Sungai Brantas',
    hazardType: 'flood',
    riskLevel: 'warning',
    center: { latitude: -7.9788, longitude: 112.6335 },
    radiusMeters: 500,
    updatedAt: '2026-12-23T09:30:00+07:00',
    advisoryMessage:
      'Data contoh Kota Malang: waspadai kenaikan debit aliran Sungai Brantas saat hujan lebat.',
  },
  {
    id: 'mlg-zone-landslide-02',
    name: '[Mock Malang] Zona Siaga Longsor Dinoyo',
    hazardType: 'landslide',
    riskLevel: 'advisory',
    center: { latitude: -7.9375, longitude: 112.6078 },
    radiusMeters: 450,
    updatedAt: '2026-12-23T08:45:00+07:00',
    advisoryMessage:
      'Data contoh Kota Malang: pantau tebing dan drainase di sekitar kawasan Dinoyo saat hujan deras.',
  },
];

/**
 * Generates localized sample reports & disaster geofence zones around a real
 * device coordinate so live GPS testing works accurately in any city.
 */
export function buildSimulatedScenarioAround(center: Coordinates): {
  reports: CivicReport[];
  zones: DisasterZone[];
} {
  const nowIso = new Date().toISOString();
  const reports: CivicReport[] = [
    {
      id: 'sim-rep-001',
      title: 'Jalan Rusak Sekitar Lokasi (Simulasi)',
      description:
        'Titik uji kerusakan aspal ±180m dari posisi GPS Anda untuk verifikasi Haversine.',
      category: 'road_damage',
      severity: 'high',
      status: 'verified',
      coordinate: {
        latitude: center.latitude + 0.0014,
        longitude: center.longitude + 0.001,
      },
      address: 'Radius ±190m Timur Laut dari Posisi Anda',
      reportedAt: nowIso,
      reporterName: 'Simulasi Lapangan',
      upvotes: 12,
    },
    {
      id: 'sim-rep-002',
      title: 'Genangan Air Drainase (Simulasi)',
      description:
        'Titik uji genangan kritis di dalam zona geofence terdekat untuk pengujian peringatan.',
      category: 'flooding',
      severity: 'critical',
      status: 'in_progress',
      coordinate: {
        latitude: center.latitude - 0.0008,
        longitude: center.longitude + 0.0009,
      },
      address: 'Radius ±135m Tenggara dari Posisi Anda',
      reportedAt: nowIso,
      reporterName: 'Simulasi Relawan',
      upvotes: 27,
    },
    {
      id: 'sim-rep-003',
      title: 'Pohon Tumbang Jalur Akses (Simulasi)',
      description:
        'Titik uji penghalang jalan di radius menengah (±480m) dari perangkat.',
      category: 'fallen_tree',
      severity: 'medium',
      status: 'pending',
      coordinate: {
        latitude: center.latitude - 0.0032,
        longitude: center.longitude - 0.0028,
      },
      address: 'Radius ±470m Barat Daya dari Posisi Anda',
      reportedAt: nowIso,
      reporterName: 'Simulasi Warga',
      upvotes: 5,
    },
  ];

  const zones: DisasterZone[] = [
    {
      id: 'sim-zone-01',
      name: 'Geofence Rawan Banjir Lokal (250m)',
      hazardType: 'flood',
      riskLevel: 'warning',
      center: {
        latitude: center.latitude - 0.0006,
        longitude: center.longitude + 0.0007,
      },
      radiusMeters: 250,
      updatedAt: nowIso,
      advisoryMessage:
        'Anda berada dalam radius pemantauan banjir lokal (250m). Pantau rute aman.',
    },
    {
      id: 'sim-zone-02',
      name: 'Zona Siaga Mitigasi Sekitar (600m)',
      hazardType: 'seismic',
      riskLevel: 'watch',
      center: {
        latitude: center.latitude + 0.0035,
        longitude: center.longitude - 0.0025,
      },
      radiusMeters: 600,
      updatedAt: nowIso,
      advisoryMessage:
        'Zona pemantauan komunitas sekitar radius 600m. Siapkan jalur evakuasi.',
    },
  ];

  return { reports, zones };
}
