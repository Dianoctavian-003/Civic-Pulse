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
    ├── CivicMapSection.tsx     # Peta interaktif react-native-maps + Circle geofence + Custom Markers (React.memo)
    ├── GeofenceBanner.tsx      # Banner status peringatan dini zona rawan bencana
    ├── CategoryFilterBar.tsx   # Filter kategori & pencarian reaktif (RxJS debounceTime + distinctUntilChanged)
    └── ReportCard.tsx          # Kartu laporan warga teroptimasi React.memo + jarak Haversine
```

### Fitur Utama Pertemuan 9
1. **Konfigurasi LBS & Peta (`expo-location` & `react-native-maps`)**:
   - Konfigurasi izin lokasi foreground/background pada `app.json` dengan pesan izin berbahasa Indonesia.
   - Dukungan *fallback* radar spasial offline apabila dijalankan pada build Android tanpa `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`.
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

> **Catatan API Key Peta:** Jangan pernah melakukan *hardcode* Google Maps API key di dalam repositori. Untuk standalone build Android (Pertemuan 14), gunakan environment variable `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` atau EAS Secrets.
