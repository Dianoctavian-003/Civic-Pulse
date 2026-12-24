# Architect's Audit Checklist — Pertemuan 9 (Civic Pulse)

Dokumen audit teknis dan refleksi nilai **Al-Islam dan Kemuhammadiyahan (AIK)** untuk **Milestone 1: Inisialisasi Modul LBS & Interactive Mapping Engine**.

---

## 1. Architect's Audit Protocol

### Check 1: Explicit Error Handling & Permissions
- [x] **Just-In-Time Permissions**: `useLocationTracking` memeriksa `getForegroundPermissionsAsync()` dan hanya memanggil `requestForegroundPermissionsAsync()` saat pengguna mengaktifkan pelacakan GPS.
- [x] **GPS Service Check**: Memeriksa `hasServicesEnabledAsync()` sebelum memulai watcher agar kegagalan layanan GPS perangkat tertangani dengan pesan eksplisit.
- [x] **Penolakan Permanen (`blocked`) vs Sementara (`denied`)**: Membedakan status `canAskAgain` dan menampilkan pesan error terstruktur pada `location-error-banner` di UI.
- [x] **Error Callback pada `watchPositionAsync`**: Menyertakan `errorHandler` eksplisit serta blok `try/catch` (tanpa silent catch).
- [x] **Validasi Spasial**: `calculateHaversineDistanceMeters` dan `isInsideGeofence` memvalidasi rentang lintang/bujur dan radius positif dengan `RangeError`.

### Check 2: Graceful Fallbacks
- [x] **Posisi Awal Belum Tersedia**: Sebelum GPS aktif, jarak laporan menampilkan `"Jarak belum tersedia"` dan peta berpusat di `DEFAULT_MAP_CENTER` sehingga aplikasi tetap berfungsi penuh untuk eksplorasi.
- [x] **Fallback Peta Android Standalone**: `canRenderNativeAndroidMap()` menampilkan panel **Radar Spasial Komunitas** jika dijalankan pada binary Android standalone tanpa `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` agar tidak terjadi crash native.
- [x] **Simulasi Lokasi Sekitar**: Tombol **Simulasi Sekitar** memungkinkan pengujian Haversine & geofence pada lokasi perangkat mana pun.

### Check 3: Unsubscribe & Cleanup (Zero Memory Leak)
- [x] **`useLocationTracking`**: Memanggil `subscriptionRef.current.remove()` pada cleanup `useEffect`, saat `stopTracking()`, serta menggunakan flag `isActive` untuk mencegah kebocoran langganan akibat race condition async.
- [x] **`CategoryFilterBar`**: Melakukan `subscription.unsubscribe()` pada RxJS `Subject` di cleanup `useEffect`.

---

## 2. Kepatuhan 16-Millisecond Mandate (60 FPS) & Zustand UDF
- **Single Source of Truth & Precision Selectors**: Seluruh komponen membaca state Zustand melalui selector individual (`selectUserLocation`, `selectReports`, `selectTrackingConfig`, dll.) tanpa berlangganan seluruh store.
- **Immutability (Zero Direct State Mutation)**: Seluruh mutasi data (`upvoteReport`, `setUserLocation`, `seedSimulatedDataNearUser`) membuat referensi array/objek baru secara imutabel.
- **Optimasi Render**:
  - `CivicMapSection`, `CivicReportMarker`, `GeofenceBanner`, `CategoryFilterBar`, dan `ReportCard` dibungkus `React.memo`.
  - `CivicReportMarker` menggunakan `tracksViewChanges={isSelected}` untuk mencegah re-rasterisasi bitmap marker setiap frame di Android.
  - Perhitungan Haversine (`sortedReports`), filter pencarian (`filteredReports`), evaluasi geofence (`geofenceAlerts`), dan `listHeader` dibungkus `useMemo`; seluruh handler event dibungkus `useCallback`.

---

## 3. Refleksi Awal Nilai AIK (Ikhlas, Itqan, Amanah)
- **Ikhlas**: Membangun platform *Civic Pulse* (SDG 11) dengan orientasi kemaslahatan warga agar laporan jalan rusak, banjir, dan zona bahaya dapat diakses komunitas secara cepat dan terbuka.
- **Itqan (Profesional & Presisi)**: Menjaga presisi matematis formula Haversine, menulis 34+ automated unit & integration tests, serta menerapkan optimasi 60 FPS dan zero memory leak sejak milestone pertama.
- **Amanah (Menjaga Kepercayaan & Privasi)**: Meminta izin lokasi secara transparan (*Just-In-Time*), tidak menyalakan pelacakan latar belakang tanpa persetujuan pengguna, serta memastikan nol kredensial/API key yang di-*hardcode* di repositori.
