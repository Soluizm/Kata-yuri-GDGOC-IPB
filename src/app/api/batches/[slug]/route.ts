import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";

/**
 * GET /api/batches/[slug]
 * Mengembalikan info publik Batch PO + daftar produk & sisa kuota real-time
 * untuk Portal Order Pembeli (/po/[slug]). Tidak mengekspos data pelanggan atau seller_id.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const normalizedSlug = slug.trim().toLowerCase();

    if (!normalizedSlug || normalizedSlug.length > 100) {
      return NextResponse.json(
        { error: "Slug toko tidak valid." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();

    const { data: batch, error: batchError } = await supabase
      .from("po_batches")
      .select(
        "id, seller_name, slug, title, description, open_date, close_date, min_dp_percent, status"
      )
      .eq("slug", normalizedSlug)
      .maybeSingle();

    if (batchError) {
      return NextResponse.json(
        { error: "Gagal mengambil data batch PO.", detail: batchError.message },
        { status: 500 }
      );
    }

    if (!batch) {
      return NextResponse.json(
        { error: `Toko / Batch PO '${normalizedSlug}' tidak ditemukan.` },
        { status: 404 }
      );
    }

    const { data: products, error: prodError } = await supabase
      .from("products")
      .select("id, name, variant, price, quota_total, quota_remaining")
      .eq("batch_id", batch.id)
      .order("name", { ascending: true })
      .order("variant", { ascending: true });

    if (prodError) {
      return NextResponse.json(
        { error: "Gagal mengambil katalog produk.", detail: prodError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      batch,
      products: products ?? [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
