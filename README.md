# BMS Mitra Online

## Garis Ketat RHPP
- **Sumber RHPP hanya Logistik dan Marketing.**
- **Logistik menjadi sumber Chick-In dan seluruh sapronak real: pengiriman, retur, tambah sapronak, transfer/alih barang, serta nilai biayanya.**
- **Marketing menjadi sumber panen real: Chick-Out/ekor panen, berat, harga, nilai panen, serta tambah daging bila ada.**
- **Mortalitas/Deplesi RHPP dihitung dari data real Chick-In Logistik dibanding Chick-Out/Panen Marketing.**
- **Recording PPL tidak boleh masuk, mengubah, mengoreksi, atau menjadi pembanding RHPP.**
- **Recording PPL tetap boleh dipakai untuk monitoring produksi dan sebagai acuan kematian/culling pada modul Estimasi saja.**
- **Estimasi tidak boleh membaca atau menulis RHPP. Estimasi memakai Panen aktual Marketing + kematian/culling dari Recording untuk menghitung sisa ayam simulasi.**
- **Liga ABK berdiri sendiri dan tidak boleh menjadi sumber, koreksi, bonus, atau komponen RHPP.**
- Perubahan kode, SQL, view, RPC, laporan, atau rekonsiliasi yang membuat Recording PPL, Estimasi, atau Liga ABK memengaruhi RHPP dianggap melanggar aturan ini dan tidak boleh diterapkan tanpa instruksi eksplisit Administrator.

## Peta Sumber Data Performa — WAJIB DIIKUTI
Aturan rinci dan terkunci: [LOCKED_BUSINESS_RULES.md](./LOCKED_BUSINESS_RULES.md), LOCK-011 s.d. LOCK-017.

| Menu | Sumber perhitungan yang wajib dipakai |
|---|---|
| Recording | Recording kandang dan sampel penimbangan terkait |
| Dashboard Performa Kandang Terbaru | Recording terakhir pada kandang/siklus aktif yang sama |
| Rekap Produksi PROSES | Akumulasi hasil ABK pada kandang/siklus yang dipilih |
| Liga ABK | Hasil masing-masing ABK secara individual |
| RHPP | Sumber operasional RHPP dan snapshot final sesuai aturan RHPP |
| Estimasi | Data proyeksi/simulasi, terpisah dari angka aktual |

**Larangan:** jangan menukar sumber antar-menu, jangan menggunakan IP Liga ABK untuk mengisi IP Recording/Dashboard, dan jangan menggunakan IP Recording untuk menggantikan IP Rekap Produksi. Jika sumber yang semestinya belum tersedia, tampilkan belum tersedia/`-`; jangan mengambil angka dari menu lain.

Perubahan aturan ini hanya boleh dilakukan dengan persetujuan eksplisit Owner dan wajib memperbarui dokumen aturan serta pengujian pengamannya.


## Modul Expedisi BRU (terpisah)
- Menu **Expedisi BRU** adalah modul baru yang berdiri sendiri; tidak memakai atau mengubah tabel `finance_expedition_*` milik Expedisi lama.
- Data operasional, master area/tarif, INV, rincian INV, dan pembayaran BRU memakai tabel `expedisi_bru_*` tersendiri.
- Dasar tarif INV hanya **area terakhir** yang dipilih pada perjalanan. Nama tujuan/kandang tidak menjadi dasar tarif dan tidak disimpan sebagai field tarif.
- Kode area PKS yang disiapkan: 138 Dukupuntang/Rajagaluh, 144 Cingambul, 150 Bantarujeg/Malausma/Lemahsugih, 161 Wado/Ciamis. Nominal Rupiah belum diisi otomatis; Admin harus memasukkan nilai resmi PKS sebelum pengiriman dapat dibuat.
- Nominal tarif disalin sebagai snapshot pada saat pengiriman dicatat; perubahan tarif master tidak mengubah transaksi lama.
- Tonase dicatat untuk validasi. Rumus final INV menunggu verifikasi standar muatan 8 ton dan aturan muatan kurang/lebih dari PKS; nominal tarif dibiarkan kosong agar tidak menerbitkan INV dengan asumsi yang belum terbukti.
- Hak akses: Admin mengelola area/tarif dan seluruh proses; Logistik input pengiriman; Keuangan membuat INV dan mencatat pembayaran; Owner hanya melihat.
- Migration: `supabase/migrations/20261209074100_expedisi_bru_module.sql`; test guard: `tests/expedisi-bru.test.cjs`.
