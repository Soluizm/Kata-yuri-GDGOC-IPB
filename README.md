# BizOrder AI — All-in-One Pre-Order Web App

> **Tech League 2026 — GDGoC IPB University (Software Development)**  
> **Tema:** *"Agentic Era: Human-AI Collaboration in the Digital Economy"*  
> **Tim:** `Kata yuri nama tim nya bebas aja` — Ahmad rifqii Naadhim (Kapten), Zhafif Farhan putra, Mohammad Ferdian Nurrizki, Muhammad Yuri Ferdinand Adinata.

**BizOrder AI** adalah platform web mandiri (*1 Platform Utuh*) bagi **UMKM Makanan Rumahan berbasis Pre-Order (PO)** yang mengintegrasikan **AI Agent Klasifikasi Pesanan 3 Lapis, Audit Bukti Transfer (Vision), Penjaga Kuota Atomik, dan Human-in-the-Loop (HITL)** dalam satu aplikasi web berbasis Next.js + Supabase.

- **Portal Pembeli (`/po/[slug]`):** 2 Mode — **Mode Tamu** (pesan cepat tanpa login, dipantau via `/track/[code]` + Email) dan **Mode Teridentifikasi** (login akun untuk riwayat terpusat `/my-orders` & pengenalan pelanggan langganan oleh AI Agent).
- **Seller Command Center (`/`):** Smart Triage Inbox, Split-View HITL Review + Live Agent Execution Trace, Manajemen Batch PO & Kuota, Cetak Invoice & Label Kemasan PDF, serta Export Rekap Produksi Dapur CSV.

---

## 1. Key Features

1. **Klasifikasi Pesanan 3 Lapis (*Autonomous Order Triage*):**
   - **Lapis 1 (Intent):** `NEW_ORDER`, `PAYMENT_PROOF`, `ORDER_REVISION`, `INQUIRY_ONLY`, `URGENT_COMPLAINT`.
   - **Lapis 2 (Readiness & Risk):** `READY_TO_APPROVE`, `NEEDS_CLARIFICATION`, `RISK_ALERT` (*Over-Quota / DP Kurang / Struk Duplikat*).
   - **Lapis 3 (Fulfillment):** Klaster produksi per varian, slot waktu (*Pagi / Sore / Kurir*), dan sorotan *Custom Note / Alergi*.
2. **Multimodal Vision & Deterministic Pricing:** Gemini 2.5 Flash membaca teks pesanan bebas + foto bukti transfer, sementara perkalian harga & syarat DP 50% dihitung secara deterministik dari database (*zero* halusinasi harga).
3. **Human-in-the-Loop (HITL) Approval Gate + Live Agent Trace:** Penjual melihat bukti asli + jejak pemanggilan tool AI (`audit_logs`) dan memegang keputusan akhir (*Edit & Approve / Kirim Klarifikasi / Tolak*).
4. **Real Tool Calling Pasca-Approve:** Pemotongan kuota atomik di PostgreSQL (anti-minus), penerbitan **Invoice & Label Kemasan PDF**, notifikasi **Email otomatis (Resend API)**, dan **Export Rekap Produksi Dapur CSV**.
5. **Dual Mode Pembeli & Multi-Tenant Ready:** Mendukung Mode Tamu tanpa login (ramah *smoke test* juri & QR Poster) dan Mode Teridentifikasi (Supabase Auth), serta struktur multi-toko berbasis `seller_id`.

---

## 2. Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend & API** | Next.js 15 (App Router), React, TypeScript, Tailwind CSS, Lucide React |
| **Database, Auth & Storage** | Supabase (PostgreSQL, Auth, Storage Bucket `payment-proofs`, SQL RPC) |
| **AI Agent & Vision** | Google Gemini 2.5 Flash API (`@google/genai`) + Zod Structured Validation |
| **Dokumen & Notifikasi** | `jsPDF` + `jspdf-autotable` (PDF), Export CSV Native, Resend API (Email) |
| **Deployment** | Vercel |

---

## 3. System Prerequisites

- **Node.js** v20 LTS atau lebih baru (teruji di Node v26)
- **npm** v10+
- **Git**
- Akun gratis: [Supabase](https://supabase.com), [Google AI Studio](https://aistudio.google.com), [Resend](https://resend.com), dan [Vercel](https://vercel.com)

---

## 4. Environment Variables

Salin `.env.example` menjadi `.env.local` (jangan pernah commit `.env.local` ke GitHub):

```env
GEMINI_API_KEY="your_gemini_api_key"
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your_supabase_anon_key"
SUPABASE_SERVICE_ROLE_KEY="your_supabase_service_role_key"
RESEND_API_KEY="re_your_resend_api_key"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

---

## 5. Getting Started

1. **Clone repositori:**
   ```bash
   git clone https://github.com/Soluizm/Kata-yuri-GDGOC-IPB.git
   cd Kata-yuri-GDGOC-IPB
   ```
2. **Setup Database di Supabase SQL Editor (jalankan berurutan):**
   - `supabase/schema.sql`
   - `supabase/rpc.sql`
   - `supabase/seed.sql`
   - Buat Storage Bucket publik bernama `payment-proofs`.
3. **Install dependencies & jalankan server lokal:** *(setelah inisialisasi Next.js di Sprint 1 — 14 Des 2026)*
   ```bash
   npm install
   cp .env.example .env.local
   npm run dev
   ```
4. Buka `http://localhost:3000` (Seller Command Center) dan `http://localhost:3000/po/dapur-nadhira` (Portal Order Pembeli).

---

## 6. Usage Example

1. **Tab 1 (Pembeli):** Buka `/po/dapur-nadhira`, pilih Mode Tamu atau Login, ketik *"Pesan Matcha Box 4, Dimsum Pedas 2 tanpa saus kacang, ambil sore"*, unggah foto bukti transfer DP Rp100.000, lalu klik **Kirim**.
2. **Tab 2 (Penjual):** Pesanan masuk otomatis ke **Smart Triage Inbox** dengan klasifikasi `NEW_ORDER` + bendera `RISK_ALERT (OVER-QUOTA & DP KURANG)` dan timeline **Live Agent Trace**.
3. **HITL:** Penjual ubah qty Matcha Box dari `4 -> 2` lalu klik **Approve & Kunci Order**.
4. **Eksekusi Nyata:** Kuota Matcha Box turun `2 -> 0 (SOLD OUT)`, **Invoice PDF** muncul di `/track/[code]` + terkirim ke email pembeli, dan **Rekap Produksi Dapur (CSV)** otomatis terupdate.

---

## 7. Demo Credentials

- **Mode Demo Instan Penjual:** Klik tombol **"Masuk Mode Demo (Dapur Nadhira)"** langsung pada halaman login (tanpa perlu ketik password).
- **Portal Order Pembeli (Tanpa Login):** `/po/dapur-nadhira`
- **Akun Demo Pembeli Teridentifikasi:** *(Akan diisi saat deploy Sprint 3 — data sintetis/dummy)*

---

## 8. Dokumen Perencanaan Tim

- 📄 [Blueprint Pengembangan BizOrder AI (PDF — 6 Halaman)](./docs/Blueprint_Pengembangan_BizOrder_AI_Tech_League_2026.pdf)
- 📋 [Rencana Ngebut Besok — 14 Desember 2026](./docs/RENCANA_BESOK_14_DES_2026.md)
- 👥 [Pembagian Tugas 4 Anggota Tim & Draft Survei](./docs/PEMBAGIAN_TUGAS_TIM.md)

---

## 9. License & Acknowledgments

- Lisensi: MIT License (untuk keperluan kompetisi Tech League 2026 GDGoC IPB University).
- Dibangun menggunakan Next.js, Supabase, Tailwind CSS, Google Gemini 2.5 Flash API, Resend, dan jsPDF.
- Seluruh data uji (pelanggan, pesanan, dan bukti transfer) merupakan **data sintetis/dummy**.
- Deklarasi penggunaan alat bantu AI (coding, brainstorming, debugging, dokumentasi) tercantum resmi pada Surat Pernyataan Orisinalitas & Pitch Deck.
