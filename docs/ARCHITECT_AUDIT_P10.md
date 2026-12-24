# Architect's Audit Checklist — Pertemuan 10 (Civic Pulse)

Audit implementasi pelaporan foto, Document Vault, dan penyimpanan identitas pelapor.

## Error handling dan izin
- [x] Kamera dan lokasi diperiksa/diminta saat pengguna membuka alur pelaporan; foto tidak dapat disimpan tanpa lokasi untuk watermark.
- [x] Penolakan izin sementara menyediakan aksi coba lagi; penolakan permanen menjelaskan cara membuka Pengaturan.
- [x] Kegagalan kamera, pengambilan lokasi, rasterisasi watermark, penyimpanan file, pemuatan Vault, dan penghapusan foto menghasilkan pesan UI yang dapat ditindaklanjuti.
- [x] SecureStore hanya berisi nama dan nomor HP, divalidasi setelah dibaca, dan tidak dicetak ke log.
- [x] Foto disimpan di folder privat aplikasi melalui API FileSystem SDK 58. Metadata laporan buatan pengguna dipersistenkan melalui Zustand/AsyncStorage tanpa nama atau nomor pelapor. Foto dan metadata bertahan lintas restart, tetapi foto Vault bukan enkripsi.

## Integritas dan privasi data
- [x] Watermark `lat, lon | tanggal jam` diraster ke JPEG melalui `react-native-view-shot`, bukan hanya overlay UI.
- [x] Input koordinat/waktu watermark serta nama file Vault divalidasi; layanan Vault hanya menerima URI file lokal.
- [x] Penghapusan di Vault juga menghapus referensi foto dari laporan yang masih ada dalam store.
- [x] Saat startup, laporan dipulihkan sebelum UI tampil; referensi foto yang tidak ada di Vault dibersihkan tanpa menghapus laporan atau markernya.
- [x] Data foto besar tidak pernah disimpan di SecureStore. Lokasi dalam watermark berpotensi sensitif dan perlu ditinjau sebelum foto dibagikan.

## Performa dan lifecycle
- [x] Komponen dialog dibungkus `React.memo`; kalkulasi turunan dan handler yang stabil memakai `useMemo`/`useCallback`.
- [x] Pembacaan SecureStore dan Vault memakai flag lifecycle untuk mencegah pembaruan state setelah komponen berhenti aktif.
- [x] Hook GPS tetap membersihkan subscription saat unmount/perubahan konfigurasi; listener WebView dan RxJS tetap dibersihkan oleh implementasi Pertemuan 9.
- [x] Test mencakup validasi watermark, operasi file Vault dengan mock, pembuatan laporan melalui alur UI, penolakan kamera/lokasi permanen, dan aksi Zustand.

## Batas validasi
- Test Jest dan TypeScript memvalidasi kontrak aplikasi, tetapi tidak menggantikan verifikasi kamera dan rasterisasi pada perangkat native.
- Native module baru (`expo-camera`, `expo-secure-store`, `react-native-view-shot`) memerlukan build development/preview untuk pengujian perangkat. Build ditahan sampai ada persetujuan terpisah.
