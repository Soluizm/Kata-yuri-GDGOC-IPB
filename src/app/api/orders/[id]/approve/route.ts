import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveSellerActor } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";

const UuidSchema = z.string().uuid("Format ID pesan tidak valid.");

const ApproveItemSchema = z.object({
  product_id: z.string().uuid("product_id harus berformat UUID."),
  name: z.string().trim().min(1).max(160).optional(),
  variant: z.string().trim().min(1).max(120).optional(),
  qty: z.number().int().positive("Jumlah (qty) harus bilangan bulat positif."),
  unit_price: z.number().int().nonnegative().optional(),
});

const ApproveBodySchema = z.object({
  items: z
    .array(ApproveItemSchema)
    .min(1, "Minimal harus ada 1 item produk untuk disetujui."),
  dp_paid: z.number().int().nonnegative("Nominal DP tidak boleh negatif.").default(0),
  pickup_slot: z.enum(["PAGI", "SORE", "KURIR"]).default("SORE"),
  custom_notes: z.string().trim().max(500).nullable().optional(),
  receipt_ref_no: z.string().trim().max(120).nullable().optional(),
  seller_reply: z.string().trim().max(1500).nullable().optional(),
});

/**
 * POST /api/orders/[id]/approve
 * Menyetujui pesan masuk ([id] = message_id) secara ATOMIK melalui Supabase RPC
 * `approve_order_and_deduct_quota` (mencegah race condition & kuota minus).
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: messageId } = await context.params;
    const idCheck = UuidSchema.safeParse(messageId);
    if (!idCheck.success) {
      return NextResponse.json(
        { error: idCheck.error.issues[0]?.message ?? "ID pesan tidak valid." },
        { status: 400 }
      );
    }

    const bodyRaw = await request.json().catch(() => null);
    if (!bodyRaw || typeof bodyRaw !== "object") {
      return NextResponse.json(
        { error: "Body request harus berupa JSON yang valid." },
        { status: 400 }
      );
    }

    const parsed = ApproveBodySchema.safeParse(bodyRaw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data persetujuan pesanan belum valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const actor = await resolveSellerActor(request);
    const supabase = getSupabaseAdminClient();

    // Verifikasi kepemilikan batch sebelum memanggil RPC
    const { data: msgRow, error: msgFetchError } = await supabase
      .from("incoming_messages")
      .select("id, batch_id, tracking_code, customer_name, customer_email")
      .eq("id", messageId)
      .maybeSingle();

    if (msgFetchError) {
      return NextResponse.json(
        { error: "Gagal memeriksa data pesan.", detail: msgFetchError.message },
        { status: 500 }
      );
    }
    if (!msgRow) {
      return NextResponse.json(
        { error: "Pesan tidak ditemukan." },
        { status: 404 }
      );
    }

    const { data: batch } = await supabase
      .from("po_batches")
      .select("id, seller_id, title")
      .eq("id", msgRow.batch_id)
      .maybeSingle();

    if (!batch || batch.seller_id !== actor.userId) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk menyetujui pesanan pada batch ini." },
        { status: 403 }
      );
    }

    // Lengkapi nama, varian, dan harga deterministik dari DB agar items_json selalu akurat
    const productIds = parsed.data.items.map((i) => i.product_id);
    const { data: dbProducts, error: prodErr } = await supabase
      .from("products")
      .select("id, name, variant, price")
      .eq("batch_id", msgRow.batch_id)
      .in("id", productIds);

    if (prodErr) {
      return NextResponse.json(
        { error: "Gagal memverifikasi katalog produk.", detail: prodErr.message },
        { status: 500 }
      );
    }

    const productMap = new Map((dbProducts ?? []).map((p) => [p.id, p]));
    const normalizedItems = parsed.data.items.map((item) => {
      const dbProd = productMap.get(item.product_id);
      return {
        product_id: item.product_id,
        name: dbProd?.name ?? item.name ?? "Produk",
        variant: dbProd?.variant ?? item.variant ?? "Original",
        qty: item.qty,
        unit_price: dbProd?.price ?? item.unit_price ?? 0,
      };
    });

    const { data: rpcResult, error: rpcError } = await supabase.rpc(
      "approve_order_and_deduct_quota",
      {
        p_message_id: messageId,
        p_items: normalizedItems,
        p_dp_paid: parsed.data.dp_paid,
        p_pickup_slot: parsed.data.pickup_slot,
        p_custom_notes: parsed.data.custom_notes ?? null,
        p_receipt_ref_no: parsed.data.receipt_ref_no ?? null,
        p_seller_reply:
          parsed.data.seller_reply ??
          "Pesanan Anda telah disetujui dan kuota produksi telah dikunci!",
      }
    );

    if (rpcError) {
      const detail = rpcError.message ?? "Gagal menyetujui pesanan.";

      if (detail.includes("Kuota tidak mencukupi")) {
        return NextResponse.json(
          {
            error: `Kuota baru saja habis atau tidak mencukupi. ${detail}`,
            code: "QUOTA_EXCEEDED",
          },
          { status: 409 }
        );
      }
      if (detail.includes("sudah pernah disetujui")) {
        return NextResponse.json(
          { error: detail, code: "ALREADY_APPROVED" },
          { status: 409 }
        );
      }
      if (detail.includes("tidak ditemukan")) {
        return NextResponse.json(
          { error: detail, code: "NOT_FOUND" },
          { status: 404 }
        );
      }

      return NextResponse.json(
        { error: "Gagal memproses persetujuan pesanan.", detail },
        { status: 500 }
      );
    }

    // TODO (Issue #8 — Role 2): Picu pengiriman Email Resend konfirmasi Approve + link /track/[code]

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
      "http://localhost:3000";

    return NextResponse.json({
      ...(typeof rpcResult === "object" && rpcResult !== null ? rpcResult : { success: true }),
      message_id: messageId,
      tracking_code: msgRow.tracking_code,
      track_url: `${appUrl}/track/${msgRow.tracking_code}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
