import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";

/**
 * GET /api/my-orders
 * Mengembalikan riwayat pesan & pesanan resmi milik pembeli yang login (Mode Teridentifikasi).
 * Wajib menyertakan header Authorization: Bearer <supabase_access_token>.
 *
 * ATURAN PRIVASI:
 * - Identitas user_id WAJIB diambil dari verifikasi token Supabase Auth (bukan query param).
 * - Tidak pernah mengembalikan field internal (risk_reasons, ai_draft_reply, proof_image_url).
 */
export async function GET(request: Request) {
  try {
    const actor = await getAuthenticatedUser(request);
    if (!actor) {
      return NextResponse.json(
        {
          error:
            "Akses ditolak. Silakan login terlebih dahulu untuk melihat riwayat pesanan Anda.",
        },
        { status: 401 }
      );
    }

    const supabase = getSupabaseAdminClient();

    const [{ data: messages, error: msgError }, { data: orders, error: ordError }] =
      await Promise.all([
        supabase
          .from("incoming_messages")
          .select(
            "id, batch_id, tracking_code, customer_name, raw_message, intent_class, hitl_status, seller_reply, created_at, updated_at"
          )
          .eq("user_id", actor.userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("orders")
          .select(
            "id, message_id, batch_id, tracking_code, customer_name, items_json, total_amount, dp_paid, payment_status, pickup_slot, custom_notes, order_status, created_at"
          )
          .eq("user_id", actor.userId)
          .order("created_at", { ascending: false }),
      ]);

    if (msgError) {
      return NextResponse.json(
        { error: "Gagal mengambil riwayat pengajuan pesanan.", detail: msgError.message },
        { status: 500 }
      );
    }
    if (ordError) {
      return NextResponse.json(
        { error: "Gagal mengambil daftar pesanan resmi.", detail: ordError.message },
        { status: 500 }
      );
    }

    const enrichedOrders = (orders ?? []).map((order) => ({
      ...order,
      remaining_balance: Math.max(0, order.total_amount - order.dp_paid),
    }));

    return NextResponse.json({
      user: {
        id: actor.userId,
        email: actor.email,
      },
      messages: messages ?? [],
      orders: enrichedOrders,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
