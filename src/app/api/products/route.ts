import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveSellerActor } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";

const CreateProductSchema = z.object({
  batch_id: z.string().uuid("Format batch_id harus UUID."),
  name: z.string().trim().min(2, "Nama produk minimal 2 karakter.").max(120),
  variant: z.string().trim().min(1).max(80).default("Original"),
  price: z.number().int().nonnegative("Harga produk tidak boleh negatif."),
  quota_total: z.number().int().nonnegative("Kuota total tidak boleh negatif."),
  quota_remaining: z.number().int().nonnegative().optional(),
});

/**
 * POST /api/products
 * Menambahkan item produk baru ke dalam Batch PO milik seller aktif.
 */
export async function POST(request: Request) {
  try {
    const bodyRaw = await request.json().catch(() => null);
    const parsed = CreateProductSchema.safeParse(bodyRaw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data produk belum valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const quotaRemaining = parsed.data.quota_remaining ?? parsed.data.quota_total;
    if (quotaRemaining > parsed.data.quota_total) {
      return NextResponse.json(
        { error: "quota_remaining tidak boleh lebih besar dari quota_total." },
        { status: 400 }
      );
    }

    const actor = await resolveSellerActor(request);
    const supabase = getSupabaseAdminClient();

    const { data: batch, error: batchErr } = await supabase
      .from("po_batches")
      .select("id, seller_id")
      .eq("id", parsed.data.batch_id)
      .maybeSingle();

    if (batchErr) {
      return NextResponse.json(
        { error: "Gagal memeriksa batch PO.", detail: batchErr.message },
        { status: 500 }
      );
    }
    if (!batch) {
      return NextResponse.json(
        { error: "Batch PO tidak ditemukan." },
        { status: 404 }
      );
    }
    if (batch.seller_id !== actor.userId) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin menambahkan produk ke batch ini." },
        { status: 403 }
      );
    }

    const { data: created, error: insertErr } = await supabase
      .from("products")
      .insert({
        batch_id: parsed.data.batch_id,
        name: parsed.data.name,
        variant: parsed.data.variant,
        price: parsed.data.price,
        quota_total: parsed.data.quota_total,
        quota_remaining: quotaRemaining,
      })
      .select("id, batch_id, name, variant, price, quota_total, quota_remaining, created_at")
      .single();

    if (insertErr || !created) {
      return NextResponse.json(
        { error: "Gagal menambahkan produk.", detail: insertErr?.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        product: created,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
