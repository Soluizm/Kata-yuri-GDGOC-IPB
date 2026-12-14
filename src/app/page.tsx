import { Bot, CheckCircle2, ClipboardList, ShieldAlert, Store } from "lucide-react";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 p-8 text-white shadow-lg">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide text-emerald-100">
          <Bot className="h-4 w-4" />
          Tech League 2026 &bull; GDGoC IPB University &bull; Sprint 1 Ready
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          BizOrder AI &mdash; Seller Command Center
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-emerald-50 sm:text-base">
          Platform web mandiri untuk UMKM makanan rumahan berbasis Pre-Order:
          Klasifikasi Pesanan 3 Lapis, Verifikasi Bukti DP (Vision), Penjaga
          Kuota Atomik, dan Human-in-the-Loop Approval Gate.
        </p>
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-emerald-700">
            <Store className="h-5 w-5" />
            <h2 className="font-bold">Portal Pembeli</h2>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Route <code className="rounded bg-slate-100 px-1">/po/[slug]</code>{" "}
            &amp; <code className="rounded bg-slate-100 px-1">/track/[code]</code>{" "}
            (Mode Tamu &amp; Mode Login).
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-blue-700">
            <Bot className="h-5 w-5" />
            <h2 className="font-bold">AI Agent Triage</h2>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Klasifikasi 5 kelas pesan, Gemini 2.5 Vision baca bukti DP, &amp;
            kalkulator harga deterministik.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-amber-700">
            <ShieldAlert className="h-5 w-5" />
            <h2 className="font-bold">HITL &amp; Quota Guard</h2>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Split-view review + Live Agent Trace sebelum potong kuota atomik di
            PostgreSQL.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-purple-700">
            <ClipboardList className="h-5 w-5" />
            <h2 className="font-bold">PDF, CSV &amp; Email</h2>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Invoice &amp; Label Kemasan PDF, Rekap Produksi Dapur CSV, &amp;
            notifikasi Resend otomatis.
          </p>
        </div>
      </section>

      <div className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
        <div className="flex items-center gap-2 font-bold">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          Pondasi Proyek Aktif! Langkah Berikutnya untuk Tim:
        </div>
        <ul className="mt-2 list-disc space-y-1 pl-6 text-xs sm:text-sm">
          <li>
            Salin <code className="rounded bg-white px-1">.env.example</code>{" "}
            menjadi <code className="rounded bg-white px-1">.env.local</code>{" "}
            dan isi kredensial Supabase, Gemini, &amp; Resend.
          </li>
          <li>
            Cek status konfigurasi di{" "}
            <a
              href="/api/health"
              className="font-semibold text-emerald-700 underline"
            >
              /api/health
            </a>
            .
          </li>
          <li>
            Ambil issue Sprint 1 masing-masing di GitHub Issues &amp; mulai
            coding di branch masing-masing!
          </li>
        </ul>
      </div>
    </main>
  );
}
