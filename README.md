# Civic Pulse — Platform Mitigasi Bencana & Pelaporan Infrastruktur Warga (SDG 11)

Aplikasi seluler berbasis **React Native (Expo SDK)** untuk pelaporan infrastruktur kota rusak dan peringatan dini bencana berbasis komunitas (*crowdsourced disaster mitigation*).

> **Status Milestone:** Pertemuan 14 — *Automated Testing & Standalone EAS Build Generation*

---

## Arsitektur Sistem

Proyek ini mengikuti prinsip **Separation of Concerns** dan **Unidirectional Data Flow (UDF)** menggunakan Zustand. Target 16 ms/60 FPS menjadi sasaran optimasi; pencapaian frame time belum diverifikasi dengan trace profiling native:

```text
src/
├── types/
│   └── civic.ts                # Kontrak tipe TypeScript domain spasial & laporan
├── data/
│   ├── mockCivicData.ts        # Data awal laporan warga, zona rawan bencana, & generator simulasi lokal
│   └── reportCategories.ts     # Kategori bersama untuk form, filter, ikon, dan label
├── utils/
│   └── spatial.ts              # Formulasi Haversine, evaluasi geofence, profil distanceInterval adaptif
├── store/
│   └── useCivicStore.ts        # Zustand UDF Store (laporan/tema persisten, Precision Selectors)
├── hooks/
│   ├── useLocationTracking.ts  # Custom Hook LBS (izin JIT, adaptive watchPositionAsync, subscription cleanup)
│   └── useCommunityReportFeed.ts # NetInfo, Supabase opsional, retry/backoff, cleanup
├── services/
│   ├── documentVault.ts        # Foto dan PDF/image impor di documentDirectory/vault
│   ├── reporterIdentity.ts     # Nama dan nomor HP di Expo SecureStore
│   └── reportFeed.ts           # Fetch/insert/Realtime komunitas tanpa foto/identitas
└── components/
    ├── BottomTabBar.tsx        # Tab state-based Beranda, Laporan, Dokumen, dan Profil
    ├── CivicMapPreview.tsx     # Pratinjau native ringan, tanpa WebView/gestur peta
    ├── CivicMapModal.tsx       # Modal peta layar penuh dengan SafeArea dan kontrol tutup
    ├── CivicMapSection.tsx     # Leaflet di WebView + marker laporan + lingkaran geofence
    ├── ReportCreationModal.tsx # Kamera JIT, formulir laporan, dan watermark yang diraster ke foto
    ├── ReportDetailModal.tsx  # Detail, edit tervalidasi, dan aksi terbatas pada laporan buatan pengguna
    ├── ProfileTab.tsx         # Identitas SecureStore, tema, aktivitas, notifikasi, dan bantuan
    ├── DocumentVaultTab.tsx    # Vault langsung di tab: impor, preview, dan hapus berkas
    ├── GeofenceBanner.tsx      # Banner status peringatan dini zona rawan bencana
    ├── HomeOverview.tsx        # Beranda: kategori, peta, dan laporan terkini
    ├── AppHeader.tsx           # Header gradien bersama, aksi, brand, dan sapaan opsional
    ├── LocalNotificationModal.tsx # Riwayat peringatan lokal, status dibaca, dan aksi hapus
    ├── CategoryFilterBar.tsx   # Filter kategori & pencarian reaktif (RxJS debounceTime + distinctUntilChanged + switchMap)
    ├── LoadingSkeleton.tsx     # Placeholder shimmer Reanimated dengan cleanup
    └── ReportCard.tsx          # Kartu laporan warga teroptimasi React.memo + jarak Haversine
```

### Redesain antarmuka (bertahap)
- Tab bawah state-based menyediakan Beranda, Laporan, Dokumen, dan Profil. Pembuatan laporan di Beranda tersedia melalui delapan kartu kategori; memilih kategori membuka form dengan kategori terisi. Tidak ada tombol laporan mengambang.
- Semua tab memakai satu header gradien biru dengan logo, nama Civic Pulse, tagline, lonceng dengan badge peringatan belum dibaca, dan Mode Darurat. Sapaan “Halo, Warga!” hanya tampil di Beranda; area header mempertahankan tinggi yang sama ketika berpindah tab.
- Tab selain Beranda menampilkan judul halaman tepat sekali di bawah header; Laporan memiliki subjudul “Pantau laporan warga di sekitar”. Beranda menampilkan kontrol GPS, simulasi, reset, status GPS, lalu bagian “Buat Laporan” / “Pilih jenis kejadian”. Banner laporan terpilih hanya tampil di tab Laporan; “Lihat Semua” membuka tab tersebut.
- Pratinjau peta Beranda disertai laporan terbaru beserta jarak. Peta layar penuh memiliki bar filter kategori setinggi chip yang tidak mengambil ruang fleksibel dari peta, memulihkan posisi dan zoom selama sesi, serta tetap menampilkan banner geofence.
- Token tema memakai biru sebagai warna brand/aksen; hijau dipakai untuk status sukses dan aman. Komponen menggunakan token untuk menjaga kontras pada tema terang dan gelap.
- Ikon lonceng membuka pusat peringatan yang disimpan di perangkat melalui Zustand/AsyncStorage dengan batas 50 item. Isinya mencakup laporan tersimpan, perubahan status laporan, transisi masuk/keluar geofence saat GPS aktif, dan perubahan koneksi setelah status awal diketahui. Badge menghitung item belum dibaca; pengguna dapat menandai semua dibaca atau menghapus riwayat setelah konfirmasi.
- Kategori Beranda: Jalan Berlubang, Pohon Tumbang, Banjir, Tanah Longsor, Lampu Jalan Mati, Sampah Menumpuk, Kerusakan Fasilitas Umum, dan Lainnya. Kategori lama (jembatan dan drainase) dipertahankan agar laporan tersimpan dan data contoh tetap terbaca. Warna serta marker peta mengikuti kategori.
- Laporan menampilkan kartu dengan thumbnail foto Vault atau placeholder, kategori, status, urgensi, jarak, waktu, dan upvote; pencarian RxJS, filter kategori, dan status koneksi berada pada layar ini.
- Detail laporan menampilkan foto dan seluruh metadata. Hanya laporan buatan pengguna yang dapat diedit (kategori, deskripsi, status) atau dihapus setelah konfirmasi; perubahan dipersistenkan di Zustand, dan foto Vault ikut dibersihkan. Data contoh dan komunitas hanya-baca.
- Profil mengelola nama/nomor HP melalui SecureStore serta pilihan tema Terang/Gelap/Otomatis yang dipersistenkan. Ringkasan aktivitas menampilkan jumlah laporan per status; preferensi tiap jenis peringatan dan panduan singkat tersedia di Profil. Ringkasan privasi menegaskan foto Vault tidak dienkripsi, identitas disimpan di SecureStore, dan laporan contoh bersifat lokal.
- Peringatan hanya dicatat dan ditampilkan di aplikasi pada perangkat ini. Peringatan lokal tidak memakai server, layanan `expo-notifications`, atau push notification; preferensi dan penanda sudah dibaca juga tersimpan lokal.
- Dokumen masih menunggu tahap implementasi berikutnya. Layar baru mengikuti token tema terang/gelap yang sudah tersedia.

### Fitur Utama Pertemuan 9
1. **Konfigurasi LBS & Peta (Leaflet, WebView, dan OpenStreetMap)**:
   - Layar utama menampilkan pratinjau native ringan yang tidak menangkap gestur peta; tombol **Ketuk untuk memperbesar** membuka modal peta layar penuh.
   - Hanya modal yang memasang `react-native-webview` Leaflet. WebView dilepas beserta listener-nya saat modal ditutup, lalu dibuat ulang saat dibuka berikutnya. Ini menghindari dua WebView aktif; tile dimuat ulang, sedangkan pusat dan zoom dipulihkan dari state sesi (tidak disimpan lintas restart).
   - Peta penuh mendukung geser, pinch zoom, dan double-tap zoom; ukuran modal mengikuti `useWindowDimensions` agar menyesuaikan rotasi layar. Tombol tutup berada dalam SafeArea dan Back Android menutup modal.
   - Tile raster menggunakan endpoint HTTPS OpenStreetMap tanpa API key.
   - Marker laporan menampilkan kode kategori dan warna tingkat keparahan; laporan Teratasi memakai marker hijau. Laporan terpilih, lingkaran geofence, marker lokasi, tap marker, dan tombol pusatkan dikelola tanpa mengubah hook GPS.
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
   - Membersihkan `LocationSubscription` saat `unmount` maupun pergantian interval. Cleanup telah diperiksa di source; ini bukan klaim hasil pengukuran zero memory leak.
3. **Custom Markers & Komputasi Spasial Haversine**:
   - Marker kategori, tingkat keparahan, dan zona geofence dirender di Leaflet WebView. `CivicMapSection` dan kartu laporan memakai `React.memo`; data layer Leaflet diperbarui saat payload marker/zona berubah. Ini merupakan optimasi kode, bukan hasil pengukuran 60 FPS.
   - Kalkulasi jarak lurus menggunakan formula **Haversine** ($R = 6.371.000\text{ m}$) lengkap dengan validasi koordinat dan *clamping* sudut pusat untuk mencegah `NaN`.
   - Evaluasi **Geofencing** radius zona rawan bencana (banjir, longsor, gempa) dengan pengurutan zona aktif terdekat.
4. **Preferensi Tema Persisten**:
   - Pilihan tema terang/gelap disimpan di AsyncStorage; layar utama menunggu hydration agar preferensi tersimpan diterapkan sebelum UI bertema dirender.
5. **Pelaporan dengan Foto Berwatermark (Pertemuan 10)**:
   - Kartu kategori **Buat Laporan** di Beranda membuka form dengan kategori yang sudah dipilih. Alur meminta izin kamera dan lokasi hanya saat digunakan, lalu menyajikan formulir deskripsi, lokasi GPS, serta identitas pelapor.
   - Saat form laporan dibuka, koordinat GPS dikirim ke [Nominatim OpenStreetMap](https://nominatim.openstreetmap.org/) untuk mencari jalan/desa, kecamatan, kota/kabupaten, dan provinsi. SDK 58 `expo-location` juga menyediakan `reverseGeocodeAsync` native Android/iOS; dokumentasinya mensyaratkan izin lokasi foreground di Android dan tidak mensyaratkan Google Maps API key. Civic Pulse memakai Nominatim agar sumber/atribusi OSM konsisten. Permintaan diberi User-Agent Civic Pulse, dijarangkan minimal 1,1 detik per proses, dan hasil berjarak maksimal 75 m di-cache selama proses berjalan. Ini lookup satu kali yang dipicu pengguna, bukan geocoding massal; penggunaan publik dengan banyak instalasi memerlukan proxy/cache bersama sesuai [kebijakan Nominatim](https://operations.osmfoundation.org/policies/nominatim/).
   - Jika nama lokasi sedang dicari, pratinjau menampilkan **Mencari nama lokasi...** dan tombol foto menunggu hasil atau batas waktu 3 detik. Hasil tampil dengan atribusi **© OpenStreetMap contributors**. Saat perangkat offline, layanan gagal, alamat kosong, atau timeout, UI menjelaskan fallback; foto tetap memuat waktu lokal dan koordinat tanpa nama lokasi.
   - Watermark kanan-bawah memakai latar hitam semitransparan dan bayangan teks, serta memuat tanggal/jam lokal, koordinat, baris alamat yang tersedia, dan atribusi OSM. `react-native-view-shot` menunggu `Image.onLoad`, layout teks watermark, dan dua frame render sebelum capture. Capture memakai JPEG quality 0.92 ke temporary file; hasil di bawah 32 KB (termasuk contoh gambar hitam sekitar 22 KB) ditolak dengan pesan dan aksi ambil ulang. Watermark menjadi piksel gambar, bukan overlay antarmuka atau metadata EXIF; hasil raster dapat beresolusi lebih rendah daripada foto sensor.
   - Nama lokasi laporan disimpan lokal bersama metadata di Zustand/AsyncStorage dan ditampilkan pada kartu serta detail. Nama lokasi, foto, dan identitas tidak dikirim ke Supabase; hanya metadata komunitas yang dipilih secara eksplisit oleh feed yang dapat dikirim.
   - Laporan baru ditambahkan ke Zustand secara imutabel sehingga langsung tersedia sebagai marker peta. Metadata laporan buatan pengguna dipersistenkan di AsyncStorage tanpa nama/nomor pelapor, lalu dipulihkan sebelum marker dan daftar ditampilkan.
   - Detail laporan buatan pengguna mengizinkan pembaruan kategori, deskripsi, dan status **Menunggu**, **Ditangani**, atau **Teratasi**. Perubahan tersimpan bersama metadata; laporan Teratasi memiliki lencana hijau dan marker peta berbeda. Data contoh/komunitas tidak menyediakan aksi edit atau hapus.
   - Penghapusan laporan dari detail meminta konfirmasi; laporan serta foto Vault terkait dihapus. Jika file foto gagal dihapus, laporan tetap dihapus dan aplikasi memberi tahu pengguna bahwa foto perlu dibersihkan manual dari Vault.
   - Tombol **Reset** hanya memulihkan data contoh/zona dan mengakhiri simulasi; laporan buatan pengguna beserta statusnya tetap tersimpan.
6. **Document Vault & Identitas**:
   - JPEG berwatermark dipindahkan ke `Paths.document/vault` memakai API `File`/`Directory` Expo SDK 58. Folder app-private ini bertahan setelah aplikasi ditutup, tetapi tidak terenkripsi dan dapat terhapus saat aplikasi dihapus.
   - Tab Dokumen langsung menampilkan isi Vault, termasuk JPEG laporan dan berkas impor. **Ambil Foto** membuka alur kamera laporan yang sudah ada; **Pilih Berkas** memakai `expo-document-picker` SDK 58 untuk PDF/gambar, menyalin berkas ke folder Vault (tidak menyimpan referensi ke lokasi asli), membatasi ukuran 10 MB, memvalidasi tipe, dan menyanitasi nama agar path traversal tidak digunakan.
   - Kartu berkas menampilkan nama, ukuran, tanggal, tipe, pratinjau gambar, serta hapus dengan konfirmasi. Saat startup, metadata laporan direkonsiliasi dengan foto Vault: foto yang hilang membuat referensi foto dikosongkan, tetapi laporan dan markernya tetap tersedia.
   - Nama dan nomor HP disimpan menggunakan `expo-secure-store`; Profil memungkinkan identitas disunting atau dihapus. Foto dan berkas besar tidak disimpan di sana. Identitas hanya digunakan secara lokal dan tidak pernah dikirim ke feed komunitas.
   - Izin permanen yang ditolak menampilkan petunjuk dan tombol Pengaturan. Tidak ada izin kamera/mikrofon diminta saat instalasi untuk perekaman video; mikrofon dinonaktifkan.
   - `app.json` memakai ikon Civic Pulse dari `assets/icon.png`, foreground adaptive transparan `assets/android-icon-foreground.png` dengan latar biru `#1D4ED8`, dan `assets/splash-icon.png` untuk splash. Ikon launcher tertanam saat build native; perubahan aset tidak mengubah APK yang sudah terpasang, jadi build APK baru dan instal ulang untuk melihat ikon terbaru.
7. **Feed komunitas dan mode offline (Pertemuan 11)**:
   - Pencarian memakai RxJS `debounceTime`, `distinctUntilChanged`, dan `switchMap`; pencarian yang sudah usang tidak dapat memperbarui hasil baru, dan subscription dilepas saat komponen ditutup.
   - NetInfo menampilkan status koneksi. Daftar serta marker laporan komunitas yang pernah dimuat tetap tampil dari cache Zustand/AsyncStorage saat offline.
   - Supabase Realtime bersifat opsional. Tab Laporan menampilkan **Terhubung ke feed komunitas**, **Menggunakan data lokal**, atau **Feed gagal, mencoba lagi**. Initial fetch dan Realtime mencoba ulang dengan exponential backoff yang dibatasi, sementara laporan lokal tetap tersedia tanpa backend atau koneksi.
   - Hanya metadata laporan terpilih yang dikirim: ID, judul, deskripsi, kategori, severity, status, koordinat, dan waktu. Foto, path Vault, nama, nomor HP, dan NIK tidak dikirim. Karena kebijakan contoh hanya mengizinkan SELECT/INSERT, perubahan status dan penghapusan pada perangkat tidak mengubah atau menghapus salinan server.
   - Skema siap tempel di [docs/supabase/schema.sql](./docs/supabase/schema.sql) selaras dengan semua kategori/status feed. RLS aktif, `anon` hanya mendapat grant SELECT/INSERT, dan tabel masuk Realtime. Foto, nama lokasi, dan identitas tidak memiliki kolom server.
   - Feed membaca `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Atur di EAS project **Environment variables** untuk `preview` dengan visibility **Plain text**; `EXPO_PUBLIC_` berarti nilainya akan tertanam di aplikasi dan bersifat publik, bukan rahasia. Jangan simpan nilainya di source, repo, atau chat.
   - Langkah SQL Editor, pemeriksaan RLS, EAS preview, batas privasi, dan risiko anonymous insert dijelaskan di [docs/SUPABASE_REALTIME_SETUP.md](./docs/SUPABASE_REALTIME_SETUP.md). Jika dashboard meminta kartu/pembayaran, hentikan setup; mode lokal tetap berjalan.
8. **Responsivitas dan mikro-interaksi (Pertemuan 12–13)**:
   - Orientasi default tersedia, tetapi aplikasi mengunci portrait di layar biasa dan membuka rotasi hanya saat form laporan atau modal peta aktif. Form memakai `KeyboardAvoidingView`; form, peta, dan layar utama menyesuaikan ukuran melalui dimensi viewport.
   - Reanimated memberi transisi masuk kartu/modal, umpan balik tekan, dan skeleton saat data/aset peta dimuat. Hasil profiling perangkat belum diukur; lihat [docs/ARCHITECT_AUDIT_P13.md](./docs/ARCHITECT_AUDIT_P13.md).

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

> **Privasi & penyimpanan foto:** Foto dan watermark tersimpan lokal dalam folder privat aplikasi; Vault tidak menyediakan enkripsi foto. Saat form laporan dibuka, koordinat dikirim ke Nominatim OpenStreetMap untuk pencarian alamat; penyedia dapat memproses alamat IP dan koordinat sesuai kebijakan privasinya. Watermark berisi lokasi dan waktu yang dapat mengidentifikasi aktivitas, jadi tinjau foto sebelum membagikannya. Nama/nomor HP dilindungi Expo SecureStore. Pastikan pengguna memperoleh persetujuan pelapor sebelum mengambil foto. Jika feed opsional diaktifkan, metadata dan koordinat laporan bersifat publik sesuai kebijakan Supabase; nama alamat hasil geocoding, identitas, dan foto tetap lokal.

## Status Validasi & Distribusi — Pertemuan 14

- Jest: **122/122 unit dan integration test lulus** (`npm.cmd test -- --runInBand`).
- TypeScript: `npx.cmd tsc --noEmit` berhasil; lint: `npx.cmd expo lint` berhasil.
- Expo compatibility: `npx expo install --check` melaporkan seluruh dependency up to date; Expo Doctor lulus **20/20 checks**.
- Pemindaian penanda API key pada file terlacak tidak menemukan kecocokan. Nilai environment key tidak disimpan di repository.
- Profiling 16 ms/60 FPS pada perangkat fisik belum dilakukan. Tidak ada angka FPS atau klaim bebas memory leak yang dilaporkan.
- Profile EAS `preview` dikonfigurasi untuk menghasilkan APK internal. Berkas APK belum tersedia di repository saat laporan ini disusun. Untuk membuatnya, jalankan `npx eas-cli@latest build --platform android --profile preview`.
- Repository: <https://github.com/Dianoctavian-003/Civic-Pulse>
- Data demo dan lokal tetap bekerja tanpa backend. Feed komunitas dapat diaktifkan secara opsional mengikuti panduan setup; feed ini tidak memverifikasi kebenaran laporan dan anonymous insert memiliki risiko spam.
