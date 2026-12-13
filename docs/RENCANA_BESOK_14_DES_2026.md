# Rencana Ngebut Besok — Senin, 14 Desember 2026 (Day 1 Sprint 1)

**Target Besar:** Selesai **24 hari** menuju *Code Freeze* & pengumpulan resmi **6 Januari 2027 (23:59 WIB)** (Target upload internal: **5 Januari 2027**).  
**Tujuan Khusus Besok (14 Des):** Pondasi proyek **Next.js + Supabase + Portal Pembeli `/po/[slug]` + Google Form Survei** langsung JALAN di hari pertama!

---

## Jadwal Blok Kerja Besok (14 Desember 2026)

### Sesi 1 — Kickoff & Setup Bersama (30 Menit Pertama — Pagi)
> **Wajib dilakukan bareng-bareng via Discord/Meet/Grup sebelum mulai ngoding!**

- [ ] **Konfirmasi Pembagian 4 Peran** (lihat [PEMBAGIAN_TUGAS_TIM.md](./PEMBAGIAN_TUGAS_TIM.md) — boleh tukar peran kalau ada yang lebih cocok).
- [ ] **Semua anggota clone repo ini** dan pastikan `node -v` (v20+) & `git --version` jalan di laptop masing-masing:
  ```bash
  git clone https://github.com/Soluizm/Kata-yuri-GDGOC-IPB.git
  ```
- [ ] **Role 1 (Backend/DB)** buat 1 project Supabase tim, jalankan `supabase/schema.sql`, `supabase/rpc.sql`, dan `supabase/seed.sql`, buat Storage Bucket publik bernama `payment-proofs`, lalu bagikan kredensial `.env.local` ke grup pribadi tim *(JANGAN pernah di-push ke GitHub!)*.
- [ ] **Role 2 (AI Agent)** buat API Key gratis di [Google AI Studio](https://aistudio.google.com) (Gemini 2.5 Flash) + 1 akun [Resend](https://resend.com) untuk Email, lalu bagikan key-nya ke `.env.local` tim.

---

### Sesi 2 — Kerja Paralel Blok Pagi–Siang (Target: Pondasi Berdiri!)

| Peran | Target Konkret Blok Pagi–Siang | Branch Git |
| :--- | :--- | :--- |
| **Role 1 — Backend & DB Lead** | 1. Inisialisasi proyek **Next.js 15 (TypeScript + Tailwind + App Router)** di root repo & push ke `main` supaya semua bisa `git pull`.<br>2. Install dependency inti: `@supabase/supabase-js`, `@google/genai`, `zod`, `lucide-react`, `jspdf`, `jspdf-autotable`, `resend`.<br>3. Setup `src/lib/supabase.ts` & uji koneksi DB + upload Storage. | `main` (setup awal) lalu `feat/backend-db` |
| **Role 2 — AI Agent Engineer** | 1. Buat `src/lib/agent/schemas.ts` (Zod schema untuk 5 kelas pesan + hasil ekstraksi item/qty + hasil Vision bukti DP).<br>2. Buat `src/lib/pricing.ts` (**kalkulator harga & DP 50% deterministik** dari DB — LLM dilarang menghitung uang!).<br>3. Tes koneksi Gemini 2.5 Flash membaca 1 teks pesanan acak + 1 gambar bukti transfer dummy. | `feat/ai-agent` |
| **Role 3 — Frontend UI/UX** | 1. Desain layout dasar & navigasi **Seller Command Center** (`src/app/layout.tsx` + sidebar/navbar responsive HP & laptop).<br>2. Bangun UI halaman publik **Portal Order Pembeli (`/po/[slug]`)**: tampil katalog menu + sisa kuota + toggle **Mode Tamu** & **Mode Login** + form pesan bebas + upload foto DP. | `feat/frontend-ui` |
| **Role 4 — Product, QA, Survei & Aset** | 1. Buat **Google Form Survei (8 pertanyaan)** (template sudah siap di `PEMBAGIAN_TUGAS_TIM.md`) dan **LANGSUNG SEBAR** ke UMKM kuliner PO, teman danus, & grup kampus (target `n >= 40` sebelum 19 Des!).<br>2. Buat **6 gambar bukti transfer dummy** (gaya BCA, BRI, QRIS, Dana — pakai nama fiktif, pastikan ada 1 pasang nomor referensi kembar untuk tes anti-duplikat!). | `feat/qa-docs` |

---

### Sesi 3 — Integrasi Blok Sore–Malam (Target: End-to-End Pertama Jalan!)

- [ ] **Role 1:** Selesaikan endpoint `GET /api/batches/[slug]` (ambil katalog & sisa kuota untuk `/po/[slug]`) & `POST /api/public/submit` (simpan pesan + upload foto ke bucket `payment-proofs` + buat `tracking_code` acak + rate-limit ringan + validasi tipe file `JPG/PNG/WebP <= 5MB`).
- [ ] **Role 2:** Selesaikan fungsi `classifyAndParseMessage()` & `verifyPaymentVision()` dan sambungkan ke `POST /api/agent/triage` (minimal 1 kasus `NEW_ORDER` sukses terklasifikasi + masuk ke `audit_logs`!).
- [ ] **Role 3:** Sambungkan form `/po/[slug]` ke `POST /api/public/submit` + buat tampilan awal halaman **Smart Triage Inbox (`/`)** yang menampilkan pesan masuk beserta badge kelasnya (`NEW_ORDER`, `RISK_ALERT`, dll.).
- [ ] **Role 4:** Unggah 6 gambar bukti transfer dummy ke folder `public/demo-receipts/` & pastikan target hari ke-1 survei minimal sudah terkumpul **15–20 responden pertama**.

---

### Sesi 4 — Sync & Merge Malam (20 Menit — Jam 21.00 WIB)

- [ ] Semua anggota push branch masing-masing → buat Pull Request ke `main` → review singkat bareng.
- [ ] Cek **Definition of Done Hari 1 (14 Des Malam)**:
  1. Proyek Next.js berjalan mulus di semua laptop (`npm run dev` 0 error).
  2. Supabase 5 tabel + RPC atomic + seed `Dapur Nadhira Batch #12` aktif.
  3. Halaman `/po/dapur-nadhira` bisa mengirim pesanan + foto bukti DP dan datanya masuk ke Supabase!
  4. Google Form survei sudah menyebar & mulai mengumpulkan data untuk Bab 1 Proposal.
  5. Deploy awal ke **Vercel** sudah tersambung ke GitHub `main` (auto-deploy!).

---

## Aturan Main Git (Wajib Diikuti Biar Tidak Conflict!)

1. **DILARANG push langsung ke `main`** setelah setup awal Next.js selesai — selalu kerja di branch masing-masing:
   - Role 1: `feat/backend-db`
   - Role 2: `feat/ai-agent`
   - Role 3: `feat/frontend-ui`
   - Role 4: `feat/qa-docs`
2. Sebelum mulai coding tiap pagi, selalu jalankan:
   ```bash
   git checkout main
   git pull origin main
   git checkout feat/nama-branch-kamu
   git merge main
   ```
3. **JANGAN PERNAH commit file `.env.local`** (sudah diblokir di `.gitignore`, pastikan tetap cek `git status` sebelum commit!).
