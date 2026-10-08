# Dokumentasi Integrasi Printer Lokal — QZ Tray

Dokumentasi ini menjelaskan integrasi dan penggunaan **QZ Tray** sebagai jembatan (*printing bridge*) antara aplikasi web Photobooth dan printer fisik yang terhubung ke komputer/station lokal.

---

## 1. Apa itu QZ Tray?
[QZ Tray](https://github.com/qzind/tray) adalah aplikasi desktop cross-platform (Windows, macOS, Linux) yang berjalan di latar belakang (background service/tray) dan menyediakan server WebSocket lokal (`wss://localhost:8182` dan `ws://localhost:8181`).

Melalui WebSocket ini, aplikasi web Photobooth dapat:
- Mendeteksi printer lokal yang terhubung ke sistem operasi.
- Mengirim perintah cetak gambar foto langsung ke printer (dye-sublimation seperti DNP DS620, Fujifilm ASK-300, thermal/inkjet) tanpa memunculkan dialog print browser bawaan (`window.print()`).
- Melakukan cetak otomatis dalam alur sesi photobooth.

---

## 2. Cara Install QZ Tray

1. Kunjungi situs resmi QZ Tray: [https://qz.io/download/](https://qz.io/download/) atau repositori [GitHub QZ Tray](https://github.com/qzind/tray).
2. Download installer yang sesuai dengan sistem operasi komputer operator/station:
   - **Windows**: `qz-tray-x.x.x.exe`
   - **macOS**: `qz-tray-x.x.x.pkg`
   - **Linux**: `qz-tray-x.x.x.deb` / `.rpm`
3. Jalankan installer dan ikuti petunjuk hingga selesai. (QZ Tray membutuhkan Java Runtime, installer modern sudah menyertakan paket Java yang dibutuhkan secara otomatis).

---

## 3. Cara Menjalankan QZ Tray

- **Windows**: Buka Start Menu $\rightarrow$ cari dan klik **QZ Tray**. Icon QZ Tray berwarna hijau akan muncul di system tray (pojok kanan bawah).
- **macOS**: Buka Applications $\rightarrow$ klik **QZ Tray**. Icon QZ Tray akan muncul di menu bar (pojok kanan atas).
- **Autostart**: Secara default, QZ Tray akan otomatis berjalan saat komputer dinyalakan.

---

## 4. Cara Memastikan QZ Tray Aktif

1. Periksa ikon QZ Tray di system tray / menu bar:
   - Ikon hijau: QZ Tray berjalan normal dan siap menerima koneksi WebSocket.
2. Uji port WebSocket lokal:
   - Buka browser dan buka alamat: `http://localhost:8182` atau `http://localhost:8181`. Jika aktif, akan muncul halaman informasi status QZ Tray.
3. Di dashboard Photobooth:
   - Status badge pada kartu **Local Printer (QZ Tray)** akan menampilkan status **Connected** (Hijau).

---

## 5. Cara Melihat dan Memilih Printer

1. Buka halaman **Dashboard** di `/dashboard`.
2. Pada panel kanan, lihat kartu **Local Printer (QZ Tray)**.
3. Klik tombol **Hubungkan ke QZ Tray** jika belum terhubung.
4. Pada dropdown **Pilih Printer Aktif**, pilih printer fisik yang ingin Anda gunakan (misal: `DNP DS620`, `Fujifilm ASK-300`, atau printer default sistem).
5. Jika printer baru saja dicolokkan ke USB, klik tombol icon **Refresh** untuk memperbarui daftar printer tanpa perlu me-reload halaman.
6. Pilihan printer Anda otomatis disimpan ke penyimpanan lokal browser (*localStorage*) sehingga tidak perlu dipilih ulang setiap membuka halaman.

---

## 6. Cara Melakukan Test Print

1. Pastikan QZ Tray berstatus **Connected**.
2. Pastikan printer fisik menyala, kertas/ribbon terpasang, dan terhubung ke komputer.
3. Pilih printer tujuan dari dropdown.
4. Klik tombol **Test Print**.
5. QZ Tray akan mengirimkan slip uji cetak Photobooth yang berisi informasi nama printer, stempel waktu, dan status komunikasi.
6. Pesan notifikasi berhasil/gagal akan muncul di bawah tombol.

---

## 7. Integrasi dengan Alur Photobooth (Booth Station)

Pada halaman station photobooth (`/booth/[stationId]`):
1. **Otomatis**: Setelah 3 foto selesai diambil dan template dikomposisikan:
   - Jika QZ Tray aktif dan printer telah dipilih, foto strip beresolusi tinggi (4×6 inch 300 DPI beserta QR Code galeri) akan langsung dikirim ke printer fisik secara otomatis.
   - Jika QZ Tray tidak aktif, sistem secara aman menjalankan fallback simulasi tanpa membuat aplikasi crash.
2. **Manual Cetak Ulang**: Pada layar akhir ("Photos Printed & Ready!"), tersedia tombol **Cetak Ulang (QZ Tray)** untuk mencetak salinan tambahan kapan saja.

---

## 8. Troubleshooting & Solusi

| Gejala | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| **Status: Disconnected / Warning "QZ Tray tidak terdeteksi"** | Aplikasi QZ Tray belum dibuka di komputer | Jalankan aplikasi QZ Tray dari Start Menu / Applications dan pastikan ikonnya muncul di system tray. |
| **Browser meminta izin / dialog pop-up "Allow/Block"** | Keamanan default QZ Tray untuk koneksi lokal baru | Pilih **Allow** (atau centang "Remember this decision") agar website dapat berkomunikasi dengan printer. |
| **Daftar printer kosong** | Driver printer belum terinstall di Windows/macOS | Buka Printers & Scanners di OS Anda, pastikan driver printer terpasang dan printer berstatus "Idle" / "Ready". |
| **Test print gagal dikirim** | Printer mati, offline, atau paper out | Cek kabel USB, nyalakan printer, pastikan kertas/ribbon foto terpasang dengan benar. |
| **Koneksi terputus saat aplikasi berjalan** | QZ Tray ditutup atau crash | Buka kembali QZ Tray, lalu klik tombol "Hubungkan ke QZ Tray" di dashboard. |

---

## 9. Security Consideration

1. **Komunikasi Lokal**:
   - Komunikasi website ke QZ Tray terjadi secara lokal (`localhost`) melalui WebSocket terenkripsi (`wss://localhost:8182`).
2. **Tanpa Hardcoded Secret**:
   - Tidak ada private key, password, ataupun certificate secret yang disimpan atau di-commit ke source code repository.
3. **Konfigurasi Sertifikat Digital (Production)**:
   - Untuk lingkungan produksi yang memerlukan bypass dialog konfirmasi pop-up QZ Tray secara permanen, gunakan Public Certificate & Private Key signing via backend API aman sesuai panduan [QZ Tray Signing](https://qz.io/docs/signing). Kunci privat TIDAK BOLEH diekspos di frontend.
