import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";

/**
 * GET /api/track/[code]
 * Mengembalikan status pesanan publik berdasarkan kode tracking acak (/track/[code]).
 *
 * ATURAN PRIVASI (Kerentanan #5):
 * - TIDAK PERNAH mengembalikan `proof_image_url` (foto struk mentah).
 * - TIDAK PERNAH mengembalikan `risk_reasons` internal / `ai_draft_reply` / data pembeli lain.
 * - Jika sudah APPROVED, mengembalikan ringkasan `order` untuk tampilan status & cetak Invoice PDF.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const normalizedCode = code.trim().toUpperCase();

    if (!normalizedCode || normalizedCode.length < 4 || normalizedCode.length > 32) {
      return NextResponse.json(
        { error: "Format kode tracking tidak valid." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdminClient();

    const { data: message, error: msgError } = await supabase
      .from("incoming_messages")
      .select(
        "id, batch_id, tracking_code, customer_name, raw_message, proof_image_url, intent_class, hitl_status, seller_reply, created_at, updated_at"
      )
      .eq("tracking_code", normalizedCode)
      .maybeSingle();

    if (msgError) {
      return NextResponse.json(
        { error: "Gagal memuat status pesanan.", detail: msgError.message },
        { status: 500 }
      );
    }

    if (!message) {
      return NextResponse.json(
        { error: `Kode tracking '${normalizedCode}' tidak ditemukan.` },
        { status: 404 }
      );
    }

    const { data: batch } = await supabase
      .from("po_batches")
      .select("seller_name, slug, title, close_date")
      .eq("id", message.batch_id)
      .maybeSingle();

    let orderSummary: Record<string, unknown> | null = null;
    if (message.hitl_status === "APPROVED") {
      const { data: order } = await supabase
        .from("orders")
        .select(
          "id, tracking_code, customer_name, items_json, total_amount, dp_paid, payment_status, pickup_slot, custom_notes, order_status, created_at"
        )
        .eq("message_id", message.id)
        .maybeSingle();

      if (order) {
        orderSummary = {
          ...order,
          remaining_balance: Math.max(0, order.total_amount - order.dp_paid),
        };
      }
    }

    return NextResponse.json({
      tracking_code: message.tracking_code,
      store: batch ?? null,
      customer_name: message.customer_name,
      raw_message: message.raw_message,
      has_proof_image: Boolean(message.proof_image_url),
      intent_class: message.intent_class,
      status: message.hitl_status,
      seller_reply: message.seller_reply,
      created_at: message.created_at,
      updated_at: message.updated_at,
      order: orderSummary,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
