[README.md](https://github.com/user-attachments/files/35929896/README.md)
# Galeri Perkahwinan Haiqal & Farhanah

Aplikasi web statik (HTML, CSS dan JavaScript) dengan Firebase Authentication, Cloud Firestore dan Cloud Storage. Reka bentuk editorial elegan dalam warna ivory, champagne dan burgundy. Tiada animasi kartun.

## Fungsi
- Tetamu boleh memilih gambar atau mengambil gambar melalui telefon.
- Tetamu boleh memasukkan nama dan ucapan (maksimum 200 aksara).
- Gambar asal disimpan di Firebase Storage; thumbnail dan teks ucapan disimpan di Firestore.
- Tetamu tidak perlu log masuk.
- Pemilik log masuk dengan kata laluan melalui Firebase Authentication (e-mel pemilik ditetapkan dalam `firebase-config.js`).
- Panel pemilik memaparkan kiriman secara langsung, membolehkan pemilik melihat gambar besar, membaca ucapan, memuat turun satu gambar, memuat turun ZIP semua gambar dan ucapan, serta memadam kiriman.

## 1. Konfigurasi Firebase
1. Cipta projek di https://console.firebase.google.com/.
2. Project settings → Your apps → Add app → Web. Daftar aplikasi dan salin `firebaseConfig`.
3. Buka `firebase-config.js`. Isikan `OWNER_EMAIL` dengan e-mel pemilik dan masukkan enam nilai konfigurasi daripada Firebase Console. `storageBucket` mesti disalin tepat seperti dipaparkan.
4. Authentication → Get started → Sign-in method → aktifkan Email/Password.
5. Authentication → Users → Add user. Gunakan e-mel pemilik yang sama dengan `OWNER_EMAIL`.
6. Tetapkan kata laluan akaun pemilik di Firebase Authentication. Kata laluan **tidak** ditulis di dalam fail JavaScript atau GitHub. Untuk permintaan pemilik projek ini, kata laluan awal yang diminta ialah `As01df34`; masukkan sendiri dalam medan Password ketika mencipta pengguna. Oleh sebab kata laluan telah dikongsi dalam perbualan, tukar kepada kata laluan baharu yang unik selepas ujian pertama.
7. Salin User UID akaun pemilik.
8. Firestore Database → Create database. Pilih lokasi yang sesuai dan Production mode.
9. Storage → Get started. Ikuti arahan Firebase untuk mengaktifkan bucket dan pelan pengebilan yang diperlukan.

## 2. Tetapkan Firebase Security Rules
1. Dalam `firestore.rules`, gantikan `MASUKKAN_UID_PEMILIK` dengan UID akaun pemilik.
2. Firebase Console → Firestore Database → Rules. Tampal kandungan fail `firestore.rules` dan klik Publish.
3. Dalam `storage.rules`, gantikan `MASUKKAN_UID_PEMILIK` dengan UID yang sama.
4. Firebase Console → Storage → Rules. Tampal kandungan fail `storage.rules` dan klik Publish.

Peraturan ini membenarkan pengguna tanpa log masuk membuat kiriman baharu sahaja. Hanya UID pemilik boleh membaca atau memadam dokumen dan fail gambar. Jangan tukar peraturan kepada `allow read, write: if true`.

## 3. Terbitkan di GitHub Pages
1. Cipta repository GitHub baharu.
2. Muat naik semua kandungan folder ini, termasuk folder tersembunyi `.github/workflows/`.
3. Pastikan branch utama bernama `main`.
4. Repository → Settings → Pages → Build and deployment → Source: GitHub Actions.
5. Tunggu workflow selesai. URL laman web dipaparkan di Settings → Pages.
6. Firebase Console → Authentication → Settings → Authorized domains → Add domain. Masukkan domain `username.github.io` sahaja (tanpa `https://` dan tanpa laluan repository).

## 4. Ujian
1. Buka URL laman web dalam telefon sebagai tetamu.
2. Pilih satu gambar, masukkan nama dan ucapan, kemudian tekan Hantar Kenangan.
3. Firebase Console → Firestore Database → Data: pastikan dokumen `photos` diwujudkan.
4. Firebase Console → Storage → Files: pastikan gambar berada dalam folder `photos`.
5. Klik Akses pemilik majlis pada laman web. Masukkan kata laluan akaun pemilik.
6. Pastikan galeri dan ucapan dipaparkan. Uji muat turun satu gambar, ZIP, TXT dan padam.
7. Uji dalam browser/peranti lain untuk memastikan kiriman yang dihantar oleh tetamu turut muncul pada akaun pemilik.

## 5. Keperluan dan nota
- Firebase Web API key dalam `firebase-config.js` ialah konfigurasi frontend, bukan kata laluan. Keselamatan sebenar bergantung pada Authentication dan Security Rules.
- Jangan masukkan kata laluan, service-account JSON atau private key ke GitHub.
- Kata laluan yang diminta pengguna tidak di-hardcode. Firebase Authentication menyimpan pengesahan akaun di pihak Firebase.
- Firebase Storage mungkin memerlukan pelan Blaze dan akaun pengebilan. Semak harga, kuota dan tetapkan amaran bajet sebelum majlis.
- Gambar diproses menjadi JPEG dengan saiz sisi maksimum 1800px. Muat naik dihadkan kepada fail asal 15 MB dan hasil akhir 8 MB.
- Muat turun ZIP menggunakan JSZip daripada CDN dan memerlukan internet.
- Untuk muat turun ZIP merentas domain, tetapkan CORS pada bucket jika browser melaporkan ralat CORS. `cors.json` disertakan sebagai contoh; ganti `USERNAME.github.io` dengan domain GitHub Pages sebenar (hostname sahaja). Jalankan arahan Google Cloud CLI: `gcloud storage buckets update gs://NAMA_BUCKET --cors-file=cors.json`.
- GitHub Pages hanya menghoskan fail statik; Firebase mengurus data, gambar dan log masuk.

## Jalankan secara setempat
Jalankan `python -m http.server 8000` dalam folder projek, kemudian buka `http://localhost:8000`. Jangan buka `index.html` terus menggunakan `file://`.
