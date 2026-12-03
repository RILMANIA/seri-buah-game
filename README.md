# Seri Buah — Game

Empat permainan mengenal buah untuk dimainkan di **laptop**, memakai
**Excel dan foto yang sama** dengan Seri Buah. Momo hadir sebagai teman
pemberi reward di antara permainan, sesuai Brief Momo.

Aplikasi ini berdiri sendiri: folder sendiri, data sendiri, alamat sendiri
(`http://localhost:3010`). Bisa dijalankan bersamaan dengan Seri Buah
(`localhost:3002`) dan Seri Binatang (`localhost:3003`) tanpa saling mengganggu.

## Memasang (sekali saja)

1. Ekstrak `seri-buah-game.zip`, misalnya ke `D:\seri-buah-game\`.
2. **Salin folder `kosakata`** (file Excel + folder `buah`) ke dalam folder
   `seri-buah-game`, sama seperti di Seri Buah:

   ```
   seri-buah-game\
   ├── start.bat
   ├── server.js
   ├── public\
   └── kosakata\
       ├── Database Kosakata - Cerita Keluargaku.xlsx
       └── buah\
           ├── pisang.jpg
           └── ...
   ```
3. **Salin folder `node_modules`** dari folder Seri Buah (atau Cerita
   Keluargaku) ke dalam `seri-buah-game`.
4. Klik dua kali **`start.bat`**. Chrome terbuka ke `localhost:3010`.

## Alur bermain (dari Brief Momo)

```
Halaman pendamping (nama anak, pilih permainan, jumlah buah)
  → MOMO muncul: "Halo, aku Momo, temanmu. Yuk, kita belajar mengenal buah!"
  → Momo hilang → SESI 1 (fokus, tanpa Momo)
  → sesi selesai → MOMO reward → Momo hilang
  → SESI 2 → … → Selesai (ringkasan untuk pendamping)
```

Reward Momo bergilir dan tetap bergilir antar hari untuk anak yang sama:
"Kamu hebat!" → "Jreeeeng!" (dengan bunyi) → "Yeay! Kamu berhasil!" →
"Wahhh! Hebat!" → "Yuk, kita lanjut!" ("Yuk, kita lanjut!" tidak dipakai
di akhir permainan terakhir).

Momo tidak pernah muncul saat anak bermain dan tidak pernah memberi
penilaian. Momo ada di lapisan terpisah dalam kode, jadi bisa diganti
karakter lain tanpa membangun ulang mesin permainan.

## Empat permainan

| Permainan | Yang dilihat dan didengar anak | Jika respons berbeda dari target |
|---|---|---|
| 👆 **Pilih Buah** | Dua foto. Suara menyebut satu nama buah. | Foto yang dipilih meredup, foto target menyala lembut, nama diulang. |
| 🧺 **Keranjang** | Satu buah dan dua keranjang. "Masukkan pisang ke keranjang kuning." Seret dengan mouse, atau klik keranjangnya. | Buah kembali ke tempatnya, keranjang yang tepat menyala lembut, kalimat diulang. |
| 🃏 **Kartu Pasangan** | 4 atau 6 kartu tertutup. Setiap kartu yang dibuka disebut namanya. | Kartu menutup lagi. Setelah 6 giliran tanpa pasangan, semua kartu dibuka sebentar. |
| 🎤 **Sebut Nama** | Foto besar. "Ini apa?" | Bertahap: "Coba lihat lagi, ya. Ini apa?" → "Pi…?" → "Ini pisang. Coba bilang, pisang." Lalu lanjut ke buah berikutnya. |

Tidak ada tanda silang, kata "salah", atau bunyi gagal. Respons tepat
mendapat bunyi "ting" kecil dan namanya diucapkan.

**Keranjang** memilih sendiri ciri dari Excel (warna, rasa, atau
cara_makan) yang dua nilainya mencakup buah paling banyak, dan kedua
keranjang selalu jelas berbeda (tidak pernah "manis" lawan "asam manis").
Untuk warna, pinggir keranjang ikut berwarna.

**Sebut Nama** menerima kolom `kata` dan `sebutan_lain`, sama seperti
Seri Buah. Di pojok kanan bawah ada tombol samar **✓ Anak menyebut** dan
**Belum** untuk pendamping, kalau mikrofon tidak menangkap.

## Tombol pendamping saat bermain

Di pojok kanan atas, sengaja samar (jelas saat disentuh mouse):
🔊 ulangi suara · ⏭ lewati buah ini · ■ akhiri permainan hari ini.

## Yang dicatat

Setiap target menyimpan kolom dari brief: **sesi, stimulus, target,
respons, jenis interaksi, jeda, bantuan, percobaan, selesai, waktu**.
Tersimpan di `data\sessions.jsonl`, di laptop ini saja.

Halaman **📒 Catatan pendamping** (`localhost:3010/catatan.html`)
menunjukkan per permainan, per buah, dan riwayat sesi. Polanya baru
dibaca setelah minimal 3 sesi per permainan. Kalimatnya menggambarkan
yang terlihat, misalnya "jeda makin pendek", dan bukan nilai kemampuan.

## Keterbatasan prototipe ini

- **Level 3 (usulan penyesuaian) belum dibawa ke sini.** Halaman Pola
  Respons dan tombol Terapkan masih hanya ada di Seri Buah.
- Laporan PDF belum ada. Catatan bisa dicetak dari Chrome (Ctrl+P).
- Pengenal suara memakai Chrome dan butuh internet.
- Kalau setiap nilai warna di Excel hanya dimiliki satu buah, Keranjang
  akan berisi sedikit putaran (hanya buah dengan dua nilai terpilih).
