# Civic Pulse — Platform Mitigasi Bencana & Pelaporan Infrastruktur Warga (SDG 11)

Aplikasi seluler berbasis **React Native (Expo SDK)** untuk pelaporan infrastruktur kota rusak dan peringatan dini bencana berbasis komunitas (*crowdsourced disaster mitigation*).

> **Status Milestone:** Pertemuan 9 — *Milestone 1: Inisialisasi Modul LBS & Interactive Mapping Engine*

---

## Arsitektur Sistem

Proyek ini mengikuti prinsip **Separation of Concerns**, **Unidirectional Data Flow (UDF)** menggunakan Zustand, serta **16-Millisecond Mandate (60 FPS)**:

```text
src/
├── types/
│   └── civic.ts                # Kontrak tipe TypeScript domain spasial & laporan
├── utils/
│   └── spatial.ts              # Formulasi Haversine, evaluasi geofence, profil distanceInterval adaptif
├── data/
│   └── mockCivicData.ts        # Data awal laporan warga, zona rawan bencana, & generator simulasi lokal
├── store/
│   └── useCivicStore.ts        # Zustand UDF Store (Single Source of Truth, tema tersimpan, Precision Selectors)
├── hooks/
│   └── useLocationTracking.ts  # Custom Hook LBS (izin JIT, adaptive watchPositionAsync, Zero Memory Leak cleanup)
└── components/
    ├── CivicMapSection.tsx     # Leaflet di WebView + marker laporan + lingkaran geofence
    ├── GeofenceBanner.tsx      # Banner status peringatan dini zona rawan bencana
    ├── CategoryFilterBar.tsx   # Filter kategori & pencarian reaktif (RxJS debounceTime + distinctUntilChanged)
    └── ReportCard.tsx          # Kartu laporan warga teroptimasi React.memo + jarak Haversine
```

### Fitur Utama Pertemuan 9
1. **Konfigurasi LBS & Peta (Leaflet, WebView, dan OpenStreetMap)**:
   - Leaflet dirender dalam `react-native-webview`; tile raster menggunakan endpoint HTTPS OpenStreetMap tanpa API key.
   - Marker laporan menampilkan kode kategori dan warna tingkat keparahan; laporan terpilih, lingkaran geofence, marker lokasi, tap marker, dan tombol pusatkan dikelola tanpa mengubah hook GPS atau store.
   - Leaflet 1.9.4 (JavaScript dan CSS) dibundel lokal bersama aplikasi, sehingga halaman peta dan interaksi laporan tetap dapat dibuka tanpa koneksi internet.
   - Tile OSM memakai gaya raster standar pada tema terang dan filter CSS khusus tile pada tema gelap. Atribusi `© OpenStreetMap contributors` selalu terlihat.
   - Tile OSM tetap memerlukan koneksi internet; kegagalan tile menampilkan banner offline sementara marker dan zona tetap tersedia. Jika WebView atau aset Leaflet lokal gagal, aplikasi menampilkan radar spasial dengan laporan yang dapat dipilih.
   - Penggunaan `tile.openstreetmap.org` harus mematuhi [kebijakan tile OSM](https://operations.osmfoundation.org/policies/tiles/): jangan prefetch/unduh tile untuk offline, hormati cache server, dan gunakan User-Agent aplikasi yang jelas.
2. **Custom Hook `useLocationTracking` Adaptif**:
   - Memeriksa status layanan GPS (`hasServicesEnabledAsync`) dan meminta izin lokasi secara *Just-In-Time*.
   - Menyesuaikan `distanceInterval` dan `timeInterval` secara dinamis berdasarkan kecepatan perangkat:
     - **Diam / Hemat Daya**: `25 m` / `10.000 ms`
     - **Berjalan**: `10 m` / `4.000 ms`
     - **Berkendara (Transit)**: `5 m` / `2.500 ms`
     - **Mode Darurat**: `3 m` / `2.000 ms` (`Location.Accuracy.BestForNavigation`)
   - Membersihkan `LocationSubscription` secara deterministik saat `unmount` maupun pergantian interval (**Zero Memory Leak**).
3. **Custom Markers & Komputasi Spasial Haversine**:
   - Komponen `CivicReportMarker` terbungkus `React.memo` dengan ikon kategori, warna tingkat keparahan, dan `tracksViewChanges={isSelected}` untuk menjaga frame rate 60 FPS.
   - Kalkulasi jarak lurus menggunakan formula **Haversine** ($R = 6.371.000\text{ m}$) lengkap dengan validasi koordinat dan *clamping* sudut pusat untuk mencegah `NaN`.
   - Evaluasi **Geofencing** radius zona rawan bencana (banjir, longsor, gempa) dengan pengurutan zona aktif terdekat.
4. **Preferensi Tema Persisten**:
   - Pilihan tema terang/gelap disimpan di AsyncStorage; layar utama menunggu hydration agar preferensi tersimpan diterapkan sebelum UI bertema dirender.

---

## Panduan Instalasi & Menjalankan Proyek

### Prasyarat
- Node.js >= 20
- npm
- Aplikasi **Expo Go** di perangkat Android/iOS (atau Android Emulator / iOS Simulator)

### Langkah Menjalankan
```bash
# 1. Instal dependensi
npm install

# 2. Jalankan server pengembangan Expo
npx expo start

# 3. Jalankan typecheck TypeScript
npx tsc --noEmit

# 4. Jalankan seluruh unit test & integration test
npm test
```

> **Catatan Peta:** Peta tidak memakai Google Maps atau API key. Leaflet dibundel lokal; hanya tile OpenStreetMap yang memerlukan koneksi internet. Tile offline/prefetch tidak diaktifkan.
