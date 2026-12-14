import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveSellerActor } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";

const UuidSchema = z.string().uuid("Format ID pesan tidak valid.");

const RejectBodySchema = z.object({
  seller_reply: z.string().trim().min(3).max(1500).optional(),
  reason: z.string().trim().min(3).max(1500).optional(),
}).refine((data) => Boolean(data.seller_reply || data.reason), {
  message: "Alasan penolakan (seller_reply atau reason) wajib diisi minimal 3 karakter.",
});

/**
 * POST /api/orders/[id]/reject
 * Menolak pesan masuk ([id] = message_id), mengubah hitl_status menjadi REJECTED,
 * menyimpan alasan penolakan di seller_reply, dan mencatat audit_logs.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();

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
    const parsed = RejectBodySchema.safeParse(bodyRaw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data penolakan belum valid.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const rejectionText = (parsed.data.seller_reply ?? parsed.data.reason ?? "").trim();

    const actor = await resolveSellerActor(request);
    const supabase = getSupabaseAdminClient();

    const { data: msg, error: fetchError } = await supabase
      .from("incoming_messages")
      .select("id, batch_id, tracking_code, hitl_status, customer_email")
      .eq("id", messageId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Gagal memuat pesan.", detail: fetchError.message },
        { status: 500 }
      );
    }
    if (!msg) {
      return NextResponse.json({ error: "Pesan tidak ditemukan." }, { status: 404 });
    }

    const { data: batch } = await supabase
      .from("po_batches")
      .select("id, seller_id")
      .eq("id", msg.batch_id)
      .maybeSingle();

    if (!batch || batch.seller_id !== actor.userId) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk menolak pesan pada batch ini." },
        { status: 403 }
      );
    }

    if (msg.hitl_status === "APPROVED") {
      return NextResponse.json(
        { error: "Pesanan yang sudah disetujui (APPROVED) tidak dapat ditolak dari inbox." },
        { status: 409 }
      );
    }

    const { data: updated, error: updateError } = await supabase
      .from("incoming_messages")
      .update({
        hitl_status: "REJECTED",
        seller_reply: rejectionText,
        updated_at: new Date().toISOString(),
      })
      .eq("id", messageId)
      .select("id, tracking_code, hitl_status, seller_reply, updated_at")
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: "Gagal menolak pesanan.", detail: updateError?.message },
        { status: 500 }
      );
    }

    await supabase.from("audit_logs").insert({
      message_id: updated.id,
      actor: "HUMAN_ADMIN",
      tool_name: "reject_order",
      input_summary: {
        seller_id: actor.userId,
        previous_status: msg.hitl_status,
      },
      output_summary: {
        hitl_status: updated.hitl_status,
        reason_preview: rejectionText.slice(0, 120),
      },
      duration_ms: Date.now() - startedAt,
    });

    // TODO (Issue #8 — Role 2): Picu pengiriman Email Resend penolakan ke msg.customer_email

    return NextResponse.json({
      success: true,
      message: updated,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
