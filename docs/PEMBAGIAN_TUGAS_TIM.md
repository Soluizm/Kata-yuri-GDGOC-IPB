# Pembagian Tugas Tim — BizOrder AI (Tech League 2026 GDGoC IPB)

**Nama Tim:** `Kata yuri nama tim nya bebas aja`  
**Deadline Resmi Penyisihan:** 6 Januari 2027, 23:59 WIB *(Target Upload Internal H-1: 5 Januari 2027)*

> **Catatan Kickoff (14 Des Pagi):** Pembagian di bawah adalah **usulan awal yang seimbang** agar pekerjaan langsung paralel tanpa saling tunggu. Saat kickoff 15 menit besok pagi, silakan tukar peran jika ada anggota yang lebih nyaman di posisi lain—lalu update nama di file ini dan commit!

---

## 1. Pembagian 4 Peran Utama

### Role 1 — Backend, Database & DevOps Lead
**Usulan PIC:** **Ahmad rifqii Naadhim** *(Kapten)*  
**Branch Git:** `feat/backend-db`  
**File yang Dipegang:** `supabase/*`, `src/lib/supabase.ts`, `src/app/api/batches/*`, `src/app/api/public/*`, `src/app/api/orders/*`, konfigurasi Vercel.

**Checklist Tugas (Sprint 1–4):**
- [ ] Inisialisasi Next.js 15 + Tailwind + TypeScript di repo & hubungkan auto-deploy ke **Vercel**.
- [ ] Setup project **Supabase**, jalankan `schema.sql`, `rpc.sql`, `seed.sql`, & buat Storage bucket `payment-proofs`.
- [ ] Setup **Supabase Auth** untuk: (a) Login/Daftar Toko Penjual + tombol *Instant Demo Mode*, (b) Login Pembeli (*Mode Teridentifikasi*).
- [ ] Buat REST API:
  - `GET /api/batches/[slug]` (katalog & sisa kuota live)
  - `POST /api/public/submit` (terima order/pesan + upload foto DP + validasi file + rate-limit + buat `tracking_code`)
  - `GET /api/track/[code]` (status aman tanpa ekspos foto struk mentah/data orang lain)
  - `POST /api/orders/[id]/approve` (panggil RPC atomik `approve_order_and_deduct_quota`)
  - `POST /api/orders/[id]/clarify` & `POST /api/orders/[id]/reject`
  - `POST /api/demo/reset` (reset data dummy agar juri & video demo selalu bersih)

---

### Role 2 — AI Agent, Vision & Email Engineer
**Usulan PIC:** **Zhafif Farhan putra**  
**Branch Git:** `feat/ai-agent`  
**File yang Dipegang:** `src/lib/agent/*`, `src/lib/pricing.ts`, `src/lib/email.ts`, `src/app/api/agent/*`.

**Checklist Tugas (Sprint 1–4):**
- [ ] Buat API Key **Gemini 2.5 Flash** (+ 1 key cadangan) & akun **Resend API**.
- [ ] Buat `src/lib/agent/schemas.ts` (Zod schema untuk output terstruktur JSON).
- [ ] Bangun **4 Read Tools**:
  1. `classify_and_parse_message()` — Klasifikasi 5 kelas niat + ekstrak item, varian, qty, slot waktu, catatan alergi.
  2. `verify_payment_vision()` — Gemini Vision baca foto bukti transfer (nama, nominal, tgl, bank, no. ref).
  3. `calc_price_and_quota_db()` — **Kalkulator deterministik (`pricing.ts`)** dari DB (LLM dilarang hitung uang!) + cek sisa kuota & deteksi pelanggan langganan (`user_id`).
  4. `check_duplicate_receipt_db()` — Cek duplikasi `receipt_ref_no` / `(nominal+tgl+pengirim)`.
- [ ] Bangun orkestrator `POST /api/agent/triage` yang mencatat setiap langkah tool ke `audit_logs` (untuk ditampilkan di *Live Agent Execution Trace*).
- [ ] Bangun `src/lib/email.ts` (Resend API): kirim email otomatis saat pembeli submit (kirim kode & link `/track/[code]`) dan saat penjual klik `Approve` / `Klarifikasi` / `Tolak`.
- [ ] Pastikan *fallback* aman jika foto buram / API timeout (tidak pernah crash, jatuh rapi ke `NEEDS_CLARIFICATION`).

---

### Role 3 — Frontend UI/UX & PDF/CSV Engineer
**Usulan PIC:** **Mohammad Ferdian Nurrizki**  
**Branch Git:** `feat/frontend-ui`  
**File yang Dipegang:** `src/app/page.tsx`, `src/app/po/[slug]/*`, `src/app/track/[code]/*`, `src/app/my-orders/*`, `src/app/batches/*`, `src/app/orders/*`, `src/app/recap/*`, `src/components/*`, `src/lib/pdf.ts`, `src/lib/csv.ts`.

**Checklist Tugas (Sprint 1–4):**
- [ ] Desain antarmuka bersih, modern, & **responsive HP + Laptop**.
- [ ] Bangun **Portal Pembeli (`/po/[slug]`)**: katalog + sisa kuota live, pilihan **Mode Tamu** & **Mode Login**, kotak pesan bebas + upload DP, banner pesanan aktif dari `localStorage`, & kotak cek kode tracking.
- [ ] Bangun **Halaman Pantauan (`/track/[code]`)** & **Riwayat Akun (`/my-orders`)**: status real-time, balasan penjual, & tombol unduh **Invoice PDF**.
- [ ] Bangun **Smart Triage Inbox (`/`)** + **Split-View HITL Drawer**:
  - Kiri: Pesan asli, zoom foto bukti transfer, & timeline **Live Agent Execution Trace**.
  - Kanan: Badge kelas & risiko, form edit item/qty/DP, kotak draf balasan, & tombol **Approve / Klarifikasi / Tolak**.
- [ ] Bangun halaman **Batch PO (`/batches`)**, **Daftar Order (`/orders`)**, & **Rekap Produksi Dapur + Audit Log (`/recap`)**.
- [ ] Buat generator **Invoice & Label Kemasan PDF** (`jsPDF` — sorot *Custom Note/Alergi*) & **Export Rekap Produksi CSV**.

---

### Role 4 — Product, QA, Survei & Deliverables Lomba Lead
**Usulan PIC:** **Muhammad Yuri Ferdinand Adinata**  
**Branch Git:** `feat/qa-docs`  
**File yang Dipegang:** `public/demo-receipts/*`, `docs/*`, `README.md`, berkas Proposal, Poster, Surat Orisinalitas, & Video Demo.

**Checklist Tugas (Sprint 1–4):**
- [ ] **Hari 1 (14 Des):** Buat Google Form survei (8 pertanyaan di bawah) & sebar ke UMKM kuliner PO, teman danus, & grup kampus (target `n >= 40` sebelum 19 Des).
- [ ] **Hari 1–2:** Buat **6 gambar bukti transfer dummy** (BCA, BRI, QRIS, Dana — nama fiktif + 1 pasang nomor ref kembar untuk uji deteksi duplikat!) dan simpan ke `public/demo-receipts/`.
- [ ] **Minggu 2–3 (QA):** Uji seluruh 6 skenario kerentanan (pembeli tutup browser/email, anti-spam tanpa potong kuota, struk duplikat, foto buram, privasi token, & 2 order *concurrent* anti-minus).
- [ ] **Minggu 4 (1–5 Jan):**
  - Susun **Proposal Teknis** (maks 10 hal isi, TNR 12, spasi 1,5, margin 4-3-3-3, grafik hasil survei, 3–6 screenshot live).
  - Desain **Poster Karya 4:5 (1080×1350 px)** + QR Code menuju Live URL tanpa login.
  - Siapkan **Surat Pernyataan Orisinalitas** (**wajib deklarasi seluruh AI bantu!**).
  - Rekam **Video Demo One-Take 2-Tab (tepat 90–180 detik, target 2 menit 15 detik)** + lengkapi `README.md` 9 bagian.

---

## 2. Draft 8 Pertanyaan Google Form Survei (Langsung Copy-Paste Besok Pagi!)

**Judul Form:** *Survei Pengelolaan Pesanan Pre-Order (PO) Makanan Rumahan & UMKM Kuliner*  
**Target Responden:** `n = 40–60` (seller PO makanan/kue/dimsum/katering, teman yang pernah buka danus/PO, atau pelaku UMKM kuliner mikro).

1. Apakah Anda pernah atau sedang berjualan makanan/kue/minuman dengan sistem **Pre-Order (PO)**?  
   *(Pilihan: Ya, sedang aktif / Pernah sebelumnya / Belum pernah)*
2. Dalam 1 kali buka periode PO, rata-rata berapa pesanan yang masuk?  
   *(Pilihan: < 10 pesanan / 10–30 pesanan / 31–60 pesanan / > 60 pesanan)*
3. Bagaimana cara Anda mencatat pesanan, memeriksa DP, dan membuat rekap saat ini?  
   *(Pilihan: Catatan HP / Buku tulis / Excel atau Google Sheets / Aplikasi Kasir-POS)*
4. Seberapa sering Anda mengalami **kesalahan catat varian, jumlah, atau catatan khusus pembeli** (misal tanpa saus/alergi)?  
   *(Skala 1 = Tidak Pernah s.d. 5 = Sangat Sering)*
5. Pernahkah Anda mengalami **kuota produksi jebol (over-order)** atau lupa mengecek siapa yang baru DP / belum lunas?  
   *(Pilihan: Sering / Pernah beberapa kali / Tidak pernah)*
6. Berapa lama waktu yang Anda habiskan untuk **merekap total masakan & daftar belanja** setiap kali PO ditutup?  
   *(Pilihan: < 30 menit / 30–60 menit / 1–2 jam / > 2 jam)*
7. Seberapa merepotkan proses pindah-pindah aplikasi (chat pesan, catat di Excel, cek transfer, lalu buat nota manual)?  
   *(Skala 1 = Tidak Merepotkan s.d. 5 = Sangat Merepotkan)*
8. Jika tersedia **1 web khusus PO** dengan asisten AI yang otomatis memilah pesanan, memeriksa foto bukti DP, menjaga batas kuota, mencetak nota PDF, dan menyusun rekap dapur (tetap lewat tombol persetujuan Anda), fitur mana yang paling Anda butuhkan? *(Kotak Centang / Multi-pilih)*
   - [ ] Klasifikasi pesan & ekstrak varian otomatis
   - [ ] Pengecekan foto bukti transfer DP & anti-struk duplikat
   - [ ] Peringatan otomatis jika kuota PO hampir/sudah habis
   - [ ] Cetak Nota/Invoice & Label Kemasan PDF otomatis
   - [ ] Rekap total produksi dapur otomatis (export Excel/CSV)

---

## 3. Aturan Wajib Code Ownership (Persiapan Final Q&A — Bobot 25%)

Setiap **Minggu malam (20 Des, 27 Des, 3 Jan)** seluruh 4 anggota wajib melakukan *walkthrough* singkat 20 menit agar **semua anggota** bisa menjelaskan:
1. Cara kerja 5 tabel database & RPC atomik anti-minus.
2. Alur Klasifikasi 3 Lapis + perbedaan Read Tools vs Write Tools.
3. Mengapa harga dihitung deterministik (bukan oleh LLM) dan mengapa HITL wajib sebelum potong kuota.
