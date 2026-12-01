# UJIKOM-BISMILLAH
Robot Bluetooth Controller adalah sistem atau aplikasi kendali jarak jauh berbasis web yang menghubungkan perangkat seperti HP atau laptop dengan robot menggunakan sinyal nirkabel Bluetooth (tanpa kabel), sehingga kamu bisa menggerakkan dan mengontrol robot secara langsung lewat tombol di layar.

Penjelasan Project: BBC micro:bit Robot Bluetooth Controller
BBC micro:bit Robot Bluetooth Controller adalah aplikasi kendali robot berbasis web yang memanfaatkan teknologi Web Bluetooth API (UART Service) untuk menggerakkan robot berbasis BBC micro:bit secara nirkabel langsung dari browser tanpa perlu menginstal aplikasi tambahan.

Fungsi Utama
Koneksi Nirkabel BBC micro:bit: Menghubungkan browser (Google Chrome/Edge) secara langsung ke papan BBC micro:bit melalui protokol Bluetooth Low Energy (BLE) UART (6e400001-...) dengan sistem antrean pengiriman data (write queue) agar perintah stabil.

Mode Simulasi & Validasi Koneksi: Menyediakan mode simulasi untuk menguji tampilan dan respons tombol tanpa perangkat fisik, serta menampilkan peringatan otomatis jika tombol ditekan sebelum Bluetooth terhubung.

Indikator Perintah Terakhir: Menampilkan karakter perintah terakhir yang dikirim ke robot secara real-time.

Fitur Navigasi D-Pad & Emergency Stop
Emergency Stop (E-Stop): Tombol darurat penuh di bagian atas panel navigasi (atau pintasan keyboard SPACE / ESC) untuk menghentikan pergerakan robot seketika dengan mengirim perintah S.

Kontrol D-Pad 5 Arah: Mendukung sentuhan layar (touchscreen dengan auto-stop saat jari dilepas), klik mouse, maupun tombol keyboard (W/A/S/D atau Arrow Keys):

Maju (F): Menggerakkan robot ke depan (W / ↑).

Mundur (B): Menggerakkan robot ke belakang (S / ↓).

Kiri (L): Membelokkan robot ke kiri (A / ←).

Kanan (R): Membelokkan robot ke kanan (D / →).

Stop (S): Menghentikan motor robot di bagian tengah D-Pad.

Cara Menjalankan
Siapkan BBC micro:bit: Buka MakeCode, tambahkan ekstensi Bluetooth, aktifkan blok bluetooth start uart service, ubah pengaturan proyek menjadi No Pairing Required, lalu flash program penerima karakter (F, B, L, R, S) ke micro:bit.

Buka Aplikasi Web: Jalankan halaman controller melalui koneksi HTTPS (misalnya lewat Vercel) atau localhost menggunakan browser Google Chrome atau Microsoft Edge.

Hubungkan & Kendalikan: Nyalakan Bluetooth (dan GPS/Lokasi jika menggunakan Android), klik Connect micro:bit, pilih perangkat micro:bit dari daftar, lalu kendalikan robot menggunakan D-Pad atau keyboard.