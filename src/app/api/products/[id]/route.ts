import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveSellerActor } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";

const UuidSchema = z.string().uuid("Format ID produk tidak valid.");

const UpdateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    variant: z.string().trim().min(1).max(80).optional(),
    price: z.number().int().nonnegative().optional(),
    quota_total: z.number().int().nonnegative().optional(),
    quota_remaining: z.number().int().nonnegative().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Minimal satu field produk harus diisi untuk diubah.",
  });

/**
 * PATCH /api/products/[id]
 * Mengubah detail produk (nama, varian, harga, kuota total, atau sisa kuota).
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: productId } = await context.params;
    const idCheck = UuidSchema.safeParse(productId);
    if (!idCheck.success) {
      return NextResponse.json(
        { error: idCheck.error.issues[0]?.message ?? "ID produk tidak valid." },
        { status: 400 }
      );
    }

    const bodyRaw = await request.json().catch(() => null);
    const parsed = UpdateProductSchema.safeParse(bodyRaw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pembaruan produk belum valid.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const actor = await resolveSellerActor(request);
    const supabase = getSupabaseAdminClient();

    const { data: existing, error: fetchErr } = await supabase
      .from("products")
      .select("id, batch_id, quota_total, quota_remaining")
      .eq("id", productId)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json(
        { error: "Gagal memuat data produk.", detail: fetchErr.message },
        { status: 500 }
      );
    }
    if (!existing) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan." },
        { status: 404 }
      );
    }

    const { data: batch } = await supabase
      .from("po_batches")
      .select("id, seller_id")
      .eq("id", existing.batch_id)
      .maybeSingle();

    if (!batch || batch.seller_id !== actor.userId) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin mengubah produk pada batch ini." },
        { status: 403 }
      );
    }

    const nextTotal = parsed.data.quota_total ?? existing.quota_total;
    const nextRemaining = parsed.data.quota_remaining ?? existing.quota_remaining;
    if (nextRemaining > nextTotal) {
      return NextResponse.json(
        { error: "quota_remaining tidak boleh lebih besar dari quota_total." },
        { status: 400 }
      );
    }

    const { data: updated, error: updateErr } = await supabase
      .from("products")
      .update(parsed.data)
      .eq("id", productId)
      .select("id, batch_id, name, variant, price, quota_total, quota_remaining, created_at")
      .single();

    if (updateErr || !updated) {
      return NextResponse.json(
        { error: "Gagal memperbarui produk.", detail: updateErr?.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      product: updated,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
